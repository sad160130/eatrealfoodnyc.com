/**
 * Published /restaurants/* listings with no CAMIS, or whose inspection date
 * is older than the latest 43nn-pn8j row for a unique name-and-address match.
 *
 * The improved matcher (street suffixes, directionals, ordinals, and the
 * Williamsburg 11211/11249 split) is what decides a match. Two CAMIS at the
 * same normalized address with the same name stay unmatched. A name match
 * at a different address is not written.
 *
 * Dry-run by default. --apply writes the grade, score, date, and CAMIS from
 * the latest graded city row, stores a newer ungraded visit on the pending
 * columns, and replaces a split ZIP with the city ZIP.
 *
 *   npx tsx src/scripts/report-camis-gaps.ts
 *   npx tsx src/scripts/report-camis-gaps.ts --apply
 */
import * as fs from "fs"
import * as path from "path"
import dotenv from "dotenv"
import { Prisma } from "@prisma/client"
import {
  addressKeyFromDohmh,
  addressKeyFromListing,
  addressWithCityZip,
  latestGradedInspection,
  normalizeBorough,
  normalizePlaceName,
  planInspectionUpdates,
  type DohmhInspection,
  type GradeSnapshot,
  type InspectionTarget,
} from "../lib/dohmh-grade"
import { planLatestInspectionWrites, type CityInspection } from "../lib/latest-city-inspection"
import { parseDohmhRow } from "../lib/dohmh-refresh"
import { parseInspectionDate } from "../lib/inspection-dates"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { prisma } = require("../lib/db") as { prisma: import("@prisma/client").PrismaClient }
const { applyInspectionWrites, applyLatestInspectionWrites } = require("../lib/dohmh-refresh-db") as {
  applyInspectionWrites: typeof import("../lib/dohmh-refresh-db").applyInspectionWrites
  applyLatestInspectionWrites: typeof import("../lib/dohmh-refresh-db").applyLatestInspectionWrites
}

const SODA = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"

type Place = {
  camis: string
  dba: string
  boro: string | null
  building: string | null
  street: string | null
  zipcode: string | null
  latest: string | null
}

type Listing = InspectionTarget & {
  slug: string
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
  latest_inspection_date: string | null
  latest_inspection_score: number | null
  latest_inspection_type: string | null
}

type Kind = "stored" | "stored-absent" | "confident" | "ambiguous" | "name-only" | "ambiguous-name" | "none"

function legacyStreetToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\b(boulevard|blvd)\b/g, "blvd")
    .replace(/\b(avenue|ave)\b/g, "ave")
    .replace(/\b(street|st)\b/g, "st")
    .replace(/\b(road|rd)\b/g, "rd")
    .replace(/\b(place|pl)\b/g, "pl")
    .replace(/\b(drive|dr)\b/g, "dr")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function legacyKeyFromListing(address: string | null | undefined): string | null {
  if (!address) return null
  const zip = address.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1]
  const building = address.trim().match(/^(\d+[\w-]*)/)?.[1]?.toLowerCase()
  const street = address.split(",")[0]?.replace(/^(\d+[\w-]*)\s*/, "")
  if (!building || !street || !zip) return null
  const normalized = legacyStreetToken(street)
  if (!normalized) return null
  return `${building}|${normalized}|${zip}`
}

function legacyKeyFromDohmh(row: Pick<Place, "building" | "street" | "zipcode">): string | null {
  if (!row.building || !row.street || !row.zipcode) return null
  const building = row.building.trim().toLowerCase().replace(/\s+/g, "")
  const street = legacyStreetToken(row.street)
  const zip = row.zipcode.match(/\d{5}/)?.[0]
  if (!building || !street || !zip) return null
  return `${building}|${street}|${zip}`
}

function dohmhKey(row: Pick<Place, "building" | "street" | "zipcode">): string | null {
  return addressKeyFromDohmh({ building: row.building, street: row.street, zip: row.zipcode })
}

async function soda(params: Record<string, string>): Promise<unknown[]> {
  const url = new URL(SODA)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const headers: Record<string, string> = {}
  const token = process.env.DOHMH_APP_TOKEN
  if (token) headers["X-App-Token"] = token
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error(`DOHMH request failed (${response.status})`)
  const body: unknown = await response.json()
  if (!Array.isArray(body)) throw new Error("DOHMH response was not a list")
  return body
}

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

async function fetchPlaces(): Promise<Place[]> {
  const page = await soda({
    $select: "camis,dba,boro,building,street,zipcode,max(inspection_date) as inspection_date",
    $group: "camis,dba,boro,building,street,zipcode",
    $order: "camis",
    $limit: "50000",
  })
  const places: Place[] = []
  for (const row of page) {
    if (!row || typeof row !== "object") continue
    const record = row as Record<string, unknown>
    const camis = text(record.camis)
    const dba = text(record.dba)
    if (!camis || !dba) continue
    places.push({
      camis,
      dba,
      boro: text(record.boro),
      building: text(record.building),
      street: text(record.street),
      zipcode: text(record.zipcode),
      latest: text(record.inspection_date)?.slice(0, 10) ?? null,
    })
  }
  if (page.length >= 50000) throw new Error("DOHMH place page was full; refetches would drop CAMIS")
  return places
}

function indexPlaces(
  places: Place[],
  keyOf: (place: Place) => string | null
): Map<string, Place[]> {
  const byAddress = new Map<string, Place[]>()
  for (const place of places) {
    const key = keyOf(place)
    if (!key) continue
    const list = byAddress.get(key) ?? []
    list.push(place)
    byAddress.set(key, list)
  }
  return byAddress
}

function sameBorough(listingBorough: string | null, placeBorough: string | null): boolean {
  const left = normalizeBorough(listingBorough)
  const right = normalizeBorough(placeBorough)
  if (!left || !right) return true
  return left === right
}

function classify(
  listing: Listing,
  byCamis: Map<string, Place>,
  byAddress: Map<string, Place[]>,
  byName: Map<string, Place[]>,
  listingKey: string | null
): { kind: Kind; place: Place | null } {
  const stored = listing.inspection_camis?.trim() || ""
  if (stored) {
    const place = byCamis.get(stored) ?? null
    return place ? { kind: "stored", place } : { kind: "stored-absent", place: null }
  }
  const name = normalizePlaceName(listing.name)
  const hits = (listingKey ? byAddress.get(listingKey) ?? [] : []).filter((place) => {
    if (!sameBorough(listing.borough, place.boro)) return false
    return normalizePlaceName(place.dba) === name && name.length > 0
  })
  if (hits.length === 1) return { kind: "confident", place: hits[0] }
  if (hits.length > 1) return { kind: "ambiguous", place: null }
  const borough = normalizeBorough(listing.borough)
  if (!borough || !name) return { kind: "none", place: null }
  const named = byName.get(`${name}|${borough}`) ?? []
  if (named.length === 1) return { kind: "name-only", place: named[0] }
  if (named.length > 1) return { kind: "ambiguous-name", place: null }
  return { kind: "none", place: null }
}

function day(value: string | null | undefined): string | null {
  const parsed = parseInspectionDate(value ?? null)
  return parsed ? parsed.toISOString().slice(0, 10) : null
}

function isStale(listing: Listing, place: Place | null): boolean {
  if (!place?.latest) return false
  const shown = day(listing.inspection_date)
  if (!shown) return true
  return place.latest > shown
}

function countKinds(rows: Array<{ kind: Kind }>): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const row of rows) counts[row.kind] = (counts[row.kind] ?? 0) + 1
  return counts
}

async function fetchDetails(camises: string[]): Promise<Map<string, DohmhInspection[]>> {
  const byCamis = new Map<string, DohmhInspection[]>()
  const chunkSize = 40
  for (let offset = 0; offset < camises.length; offset += chunkSize) {
    const chunk = camises.slice(offset, offset + chunkSize).filter((camis) => /^\d+$/.test(camis))
    if (chunk.length === 0) continue
    const where = `camis in('${chunk.join("','")}')`
    for (let pageOffset = 0; pageOffset < 200_000; pageOffset += 50_000) {
      const page = await soda({
        $select: "camis,dba,boro,grade,score,inspection_date,inspection_type,building,street,zipcode",
        $group: "camis,dba,boro,grade,score,inspection_date,inspection_type,building,street,zipcode",
        $where: where,
        $order: "inspection_date DESC",
        $limit: "50000",
        $offset: String(pageOffset),
      })
      for (const row of page) {
        const parsed = parseDohmhRow(row)
        if (!parsed) continue
        const list = byCamis.get(parsed.camis) ?? []
        list.push(parsed)
        byCamis.set(parsed.camis, list)
      }
      if (page.length < 50_000) break
    }
    console.log(`Fetched inspection detail ${Math.min(offset + chunkSize, camises.length)}/${camises.length}`)
  }
  return byCamis
}

function snapshotFrom(place: Place, rows: DohmhInspection[]): GradeSnapshot | null {
  const graded = latestGradedInspection(rows)
  if (!graded) return null
  graded.name = place.dba
  graded.borough = normalizeBorough(place.boro)
  graded.addressKey = dohmhKey(place)
  return graded
}

async function main() {
  const apply = process.argv.includes("--apply")
  console.log(apply ? "Mode: APPLY" : "Mode: dry run — no rows will be changed")

  const [restaurants, places] = await Promise.all([
    prisma.restaurant.findMany({
      where: { is_published: true },
      select: {
        id: true,
        slug: true,
        name: true,
        borough: true,
        address: true,
        inspection_grade: true,
        inspection_score: true,
        inspection_date: true,
        inspection_camis: true,
        inspection_attribution: true,
        latest_inspection_date: true,
        latest_inspection_score: true,
        latest_inspection_type: true,
      },
    }),
    fetchPlaces(),
  ])
  const listings = restaurants as Listing[]
  const byCamis = new Map<string, Place>()
  for (const place of places) {
    const current = byCamis.get(place.camis)
    if (!current || (place.latest ?? "") > (current.latest ?? "")) byCamis.set(place.camis, place)
  }
  const legacyIndex = indexPlaces(places, legacyKeyFromDohmh)
  const nextIndex = indexPlaces(places, dohmhKey)
  const byName = new Map<string, Place[]>()
  for (const place of byCamis.values()) {
    const borough = normalizeBorough(place.boro)
    const name = normalizePlaceName(place.dba)
    if (!borough || !name) continue
    const id = `${name}|${borough}`
    const list = byName.get(id) ?? []
    list.push(place)
    byName.set(id, list)
  }

  const before = listings.map((listing) => ({
    listing,
    ...classify(listing, byCamis, legacyIndex, byName, legacyKeyFromListing(listing.address)),
  }))
  const after = listings.map((listing) => ({
    listing,
    ...classify(listing, byCamis, nextIndex, byName, addressKeyFromListing(listing.address)),
  }))

  const beforeStale = before.filter((row) => (row.kind === "stored" || row.kind === "confident") && isStale(row.listing, row.place))
  const afterStale = after.filter((row) => (row.kind === "stored" || row.kind === "confident") && isStale(row.listing, row.place))
  const beforeNoCamis = before.filter((row) => !row.listing.inspection_camis?.trim())
  const legacyConfident = new Set(before.filter((row) => row.kind === "confident").map((row) => row.listing.id))
  const newlyConfident = after.filter((row) => row.kind === "confident" && !legacyConfident.has(row.listing.id))

  console.log(`published ${listings.length}`)
  console.log(`city_camis ${byCamis.size}`)
  console.log("before_kinds " + JSON.stringify(countKinds(before)))
  console.log(`before_no_camis ${beforeNoCamis.length}`)
  console.log(`before_stale ${beforeStale.length}`)
  console.log(`before_confident ${legacyConfident.size}`)
  console.log("after_kinds " + JSON.stringify(countKinds(after)))
  console.log(`after_stale ${afterStale.length}`)
  console.log(`newly_confident ${newlyConfident.length}`)

  const detailIds = new Set<string>()
  for (const row of after) {
    if ((row.kind === "confident" || row.kind === "stored") && row.place) detailIds.add(row.place.camis)
  }
  const details = await fetchDetails([...detailIds])

  const snapshots: GradeSnapshot[] = []
  const rowsByCamis = details
  for (const place of byCamis.values()) {
    if (!detailIds.has(place.camis)) continue
    const rows = rowsByCamis.get(place.camis) ?? []
    const snapshot = snapshotFrom(place, rows)
    if (snapshot) snapshots.push(snapshot)
  }

  const candidates = after
    .filter((row) => row.kind === "confident" || row.kind === "stored")
    .map((row) => row.listing)
  const plan = planInspectionUpdates(candidates, snapshots, { replaceOlder: false })
  const writes = plan.writes.filter((write) => write.matchedBy === "camis")
  const expectedCamis = new Map<number, string>()
  for (const row of after) {
    if ((row.kind === "confident" || row.kind === "stored") && row.place) expectedCamis.set(row.listing.id, row.place.camis)
  }
  const safeWrites = writes.filter((write) => expectedCamis.get(write.id) === write.camis)
  if (safeWrites.length !== writes.length) {
    throw new Error(`refusing ${writes.length - safeWrites.length} writes whose CAMIS was not the unique match`)
  }
  for (const write of safeWrites) {
    const listing = listings.find((row) => row.id === write.id)
    const place = byCamis.get(write.camis)
    const building = listing?.address.trim().match(/^(\d+[\w-]*)/)?.[1]?.toLowerCase()
    const cityBuilding = place?.building?.trim().toLowerCase().replace(/\s+/g, "")
    if (!listing || !building || !cityBuilding || building !== cityBuilding) {
      throw new Error(`refusing ${listing?.slug ?? write.id}: building ${building} vs ${cityBuilding}`)
    }
    const listingZip = listing.address.match(/\b(\d{5})\b/)?.[1]
    const cityZip = place?.zipcode?.match(/\d{5}/)?.[0]
    const zipSplit = (listingZip === "11211" && cityZip === "11249") || (listingZip === "11249" && cityZip === "11211")
    if (listingZip && cityZip && listingZip !== cityZip && !zipSplit) {
      throw new Error(`refusing ${listing.slug}: zip ${listingZip} vs ${cityZip}`)
    }
  }

  const byId = new Map(listings.map((listing) => [listing.id, listing]))
  const gradeByCamis = new Map(snapshots.map((snapshot) => [snapshot.camis, snapshot]))
  const pendingTargets = candidates.map((listing) => {
    const write = safeWrites.find((row) => row.id === listing.id)
    return write ? { ...listing, inspection_date: write.toDate } : listing
  })
  const cityRows: CityInspection[] = []
  for (const [camis, rows] of rowsByCamis) {
    for (const row of rows) {
      cityRows.push({
        camis,
        grade: row.grade,
        score: row.score,
        inspectionDate: row.inspectionDate,
        inspectionType: row.inspectionType,
      })
    }
  }
  const pending = planLatestInspectionWrites(pendingTargets, cityRows)

  const zipWrites: Array<{ id: number; slug: string; from: string; to: string }> = []
  for (const row of after) {
    if (row.kind !== "confident" && row.kind !== "stored") continue
    if (!row.place?.zipcode) continue
    const next = addressWithCityZip(row.listing.address, row.place.zipcode)
    if (!next) continue
    zipWrites.push({ id: row.listing.id, slug: row.listing.slug, from: row.listing.address, to: next })
  }

  const oreganoWrite = safeWrites.find((write) => byId.get(write.id)?.slug === "oregano")
  const oreganoZip = zipWrites.find((write) => write.slug === "oregano")
  console.log(
    "oregano " +
      JSON.stringify({
        grade: oreganoWrite
          ? { camis: oreganoWrite.camis, grade: oreganoWrite.toGrade, score: oreganoWrite.toScore, date: oreganoWrite.toDate }
          : null,
        zip: oreganoZip?.to ?? null,
        graded: gradeByCamis.get("41686481")
          ? {
              grade: gradeByCamis.get("41686481")?.grade,
              score: gradeByCamis.get("41686481")?.score,
              date: gradeByCamis.get("41686481")?.inspectionDate,
            }
          : null,
      })
  )
  console.log(`grade_writes ${safeWrites.length}`)
  console.log(`new_camis_writes ${safeWrites.filter((write) => !byId.get(write.id)?.inspection_camis?.trim()).length}`)
  console.log(`pending_writes ${pending.writes.length}`)
  console.log(`zip_writes ${zipWrites.length}`)
  console.log(`name_only_skipped ${plan.skippedNameOnly}`)
  for (const sample of plan.nameOnlySample) {
    const listing = byId.get(sample.id)
    console.log(`name_only_sample ${listing?.slug} camis=${sample.camis} ${sample.fromGrade} -> ${sample.toGrade}`)
  }
  const writtenIds = new Set(safeWrites.map((write) => write.id))
  const confidentNoWrite = after.filter((row) => row.kind === "confident" && !writtenIds.has(row.listing.id))
  console.log(`confident_not_written ${confidentNoWrite.length}`)
  for (const row of confidentNoWrite) {
    console.log(
      `confident_not_written_row ${row.listing.slug} camis=${row.place?.camis ?? ""} stored=${row.listing.inspection_date ?? ""} city=${row.place?.latest ?? ""}`
    )
  }
  console.log("write_sample")
  for (const write of safeWrites.slice(0, 12)) {
    const listing = byId.get(write.id)
    const place = listing ? byCamis.get(write.camis) : undefined
    console.log(
      `${listing?.slug}\t${listing?.address}\t${place?.building ?? ""} ${place?.street ?? ""} ${place?.zipcode ?? ""}\t${write.fromGrade ?? "—"} ${write.fromDate ?? "—"} -> ${write.toGrade ?? "—"} ${write.toDate} camis=${write.camis}`
    )
  }

  const unwrittenConfident = new Set(
    after.filter((row) => row.kind === "confident" && !safeWrites.some((write) => write.id === row.listing.id)).map((row) => row.listing.id)
  )
  const remaining = after.filter((row) => row.kind !== "stored" && (row.kind !== "confident" || unwrittenConfident.has(row.listing.id)))
  console.log(`remaining ${remaining.length}`)
  const remainingLines = remaining
    .map((row) => {
      const kind = unwrittenConfident.has(row.listing.id) ? "confident-not-written" : row.kind
      return `${kind}\t${row.listing.slug}\t${row.listing.name}`
    })
    .sort()
  console.log("remaining_list")
  for (const line of remainingLines) console.log(line)

  if (!apply) {
    console.log("Dry run only. Re-run with --apply to write unique matches.")
    await prisma.$disconnect()
    return
  }

  const backup = {
    generatedAt: new Date().toISOString(),
    gradeWrites: safeWrites.map((write) => ({
      id: write.id,
      slug: byId.get(write.id)?.slug ?? null,
      camis: write.camis,
      previous: {
        inspection_grade: write.fromGrade,
        inspection_score: write.fromScore,
        inspection_date: write.fromDate,
        inspection_camis: byId.get(write.id)?.inspection_camis ?? null,
      },
      next: {
        inspection_grade: write.toGrade,
        inspection_score: write.toScore,
        inspection_date: write.toDate,
        inspection_camis: write.camis,
      },
    })),
    pendingWrites: pending.writes,
    zipWrites,
  }
  const backupPath = path.join("/tmp", "camis-gap-backup.json")
  fs.writeFileSync(backupPath, JSON.stringify(backup))
  console.log(`Wrote backup ${backupPath}`)

  const graded = await applyInspectionWrites(safeWrites)
  const pendingWritten = await applyLatestInspectionWrites(pending.writes)
  let zips = 0
  for (let offset = 0; offset < zipWrites.length; offset += 50) {
    const batch = zipWrites.slice(offset, offset + 50)
    const values = Prisma.join(batch.map((write) => Prisma.sql`(${write.id}::int, ${write.to}::text)`))
    zips += await prisma.$executeRaw`
      UPDATE restaurants AS r
      SET address = v.address
      FROM (VALUES ${values}) AS v(id, address)
      WHERE r.id = v.id
        AND r.address IS DISTINCT FROM v.address
    `
  }
  console.log(`applied_grade_rows ${graded}`)
  console.log(`applied_pending_rows ${pendingWritten}`)
  console.log(`applied_zip_rows ${zips}`)
  await prisma.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await prisma.$disconnect().catch(() => undefined)
  process.exit(1)
})
