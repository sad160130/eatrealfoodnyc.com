/**
 * Pull Pakistani restaurants from NYC Open Data 43nn-pn8j and match
 * published operational listings. Writes the JSON the guide imports.
 *
 *   npx tsx src/scripts/pull-pakistani-restaurants.ts
 *
 * Filter is cuisine_description equal to Pakistani. Dataset record_date,
 * the newest inspection_date, and the file row count are file-level
 * maxima from the same pull, not the maxima inside the Pakistani subset.
 */
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import dotenv from "dotenv"
import pg from "pg"
import { normalizeBorough, normalizePlaceName } from "../lib/dohmh-match"
import { pickLatestInspection } from "../lib/latest-scored-inspection"

dotenv.config({ path: resolve(process.cwd(), ".env.local") })
dotenv.config()

const SODA = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"
const DATA = resolve(process.cwd(), "src/data")
const WHERE = "cuisine_description = 'Pakistani'"

interface SodaRow {
  camis?: string
  dba?: string
  boro?: string
  building?: string
  street?: string
  zipcode?: string
  phone?: string
  cuisine_description?: string
  inspection_date?: string
  grade?: string
  score?: string
  nta?: string
  record_date?: string
  rows?: string
}

interface ListingRow {
  slug: string
  name: string
  type: string | null
  borough: string | null
  neighborhood: string | null
  address: string
  phone: string | null
  rating: number | null
  reviews: number | null
  dietary_tags: string | null
}

interface ListingMatch {
  camis: string
  slug: string
  listingName: string
  type: string
  neighborhood: string
  borough: string
  rating: number | null
  reviews: number | null
  tags: string[]
}

async function soda(params: Record<string, string>): Promise<SodaRow[]> {
  const url = new URL(SODA)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  let lastError: unknown
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "eatrealfoodnyc-guide-pull" },
        signal: AbortSignal.timeout(120_000),
      })
      if (!response.ok) {
        const body = await response.text()
        throw new Error(`SODA ${response.status}: ${body.slice(0, 300)}`)
      }
      const json = (await response.json()) as unknown
      if (!Array.isArray(json)) throw new Error("SODA response was not an array")
      return json as SodaRow[]
    } catch (error) {
      lastError = error
      console.error(`request failed (attempt ${attempt}): ${error instanceof Error ? error.message : error}`)
      await new Promise((resolveWait) => setTimeout(resolveWait, 1500 * attempt))
    }
  }
  throw lastError
}

function keepInspection(row: SodaRow): SodaRow {
  return {
    camis: row.camis,
    dba: row.dba,
    boro: row.boro,
    building: row.building,
    street: row.street,
    zipcode: row.zipcode,
    phone: row.phone,
    cuisine_description: row.cuisine_description,
    inspection_date: row.inspection_date,
    grade: row.grade,
    score: row.score,
    nta: row.nta,
  }
}

function buildingKey(value: string | null | undefined): string {
  const match = (value ?? "").trim().toUpperCase().match(/^(\d+(?:-\d+)?[A-Z]?)/)
  return match ? match[1] : ""
}

function tagsOf(value: string | null): string[] {
  if (!value) return []
  return value.split("|").map((tag) => tag.trim()).filter(Boolean)
}

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function rowScore(row: SodaRow): number {
  return (row.building ? 4 : 0) + (row.street ? 2 : 0) + (row.phone ? 1 : 0) + (row.dba ? 1 : 0)
}

function identityRows(rows: SodaRow[]): SodaRow[] {
  const byCamis = new Map<string, SodaRow>()
  for (const row of rows) {
    if (!row.camis || !row.dba) continue
    const current = byCamis.get(row.camis)
    if (!current || rowScore(row) > rowScore(current)) byCamis.set(row.camis, row)
  }
  return [...byCamis.values()]
}

function matchName(dba: string, listing: string): boolean {
  const city = normalizePlaceName(dba.replace(/&/g, " "))
  const ours = normalizePlaceName(listing.replace(/&/g, " "))
  if (!city || !ours) return false
  if (city === ours) return true
  return ours.startsWith(`${city} `)
}

function matchListings(rows: SodaRow[], listings: ListingRow[]): { matches: ListingMatch[]; ambiguous: number } {
  const identities = identityRows(rows)
  const chosen = new Map<string, ListingMatch>()
  let ambiguous = 0

  for (const listing of listings) {
    const borough = normalizeBorough(listing.borough)
    const number = buildingKey(listing.address)
    if (!borough || !listing.neighborhood || !number) continue
    const candidates = identities.filter(
      (row) =>
        normalizeBorough(row.boro) === borough &&
        buildingKey(row.building) === number &&
        matchName(row.dba ?? "", listing.name)
    )
    if (candidates.length !== 1) {
      if (candidates.length > 1) ambiguous += 1
      continue
    }
    const row = candidates[0]
    if (!row.camis) continue
    if (chosen.has(row.camis)) {
      ambiguous += 1
      chosen.delete(row.camis)
      continue
    }
    chosen.set(row.camis, {
      camis: row.camis,
      slug: listing.slug,
      listingName: listing.name,
      type: listing.type?.trim() || "Restaurant",
      neighborhood: listing.neighborhood,
      borough: listing.borough?.trim() || "",
      rating: listing.rating,
      reviews: listing.reviews,
      tags: tagsOf(listing.dietary_tags),
    })
  }

  return { matches: [...chosen.values()].sort((a, b) => a.slug.localeCompare(b.slug)), ambiguous }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error("DATABASE_URL is not set")

  console.log("Pulling dataset meta and Pakistani rows")
  const [metaRows, cuisineRows] = await Promise.all([
    soda({ $select: "max(record_date) as record_date, max(inspection_date) as inspection_date, count(*) as rows" }),
    soda({
      $select: "camis,dba,boro,building,street,zipcode,phone,cuisine_description,inspection_date,grade,score,nta",
      $where: WHERE,
      $order: "camis,inspection_date",
      $limit: "50000",
    }),
  ])

  const meta = metaRows[0] ?? {}
  const recordDate = meta.record_date ?? ""
  const newestInspection = (meta.inspection_date ?? "").slice(0, 10)
  const fileRows = Number(meta.rows ?? "")
  if (!recordDate || !newestInspection || !Number.isFinite(fileRows)) {
    throw new Error(`meta missing: ${JSON.stringify(meta)}`)
  }
  if (cuisineRows.length >= 50_000) throw new Error("Pakistani extract hit the page cap")

  const rows = cuisineRows.map(keepInspection)
  for (const row of rows) {
    if (row.cuisine_description !== "Pakistani") {
      throw new Error(`row ${row.camis} cuisine is ${row.cuisine_description}`)
    }
    if (!row.camis) throw new Error("row missing camis")
  }

  const byCamis = new Map<string, SodaRow[]>()
  for (const row of rows) {
    const list = byCamis.get(row.camis!) ?? []
    list.push(row)
    byCamis.set(row.camis!, list)
  }
  for (const [camis, group] of byCamis) {
    pickLatestInspection(
      group.map((row) => ({
        inspectionDate: row.inspection_date,
        grade: row.grade,
        score: row.score,
      }))
    )
  }

  const pool = new pg.Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false }, max: 1 })
  let listings: ListingRow[]
  try {
    const result = await pool.query<ListingRow>(
      `select slug, name, type, borough, neighborhood, address, phone, rating, reviews, dietary_tags
       from restaurants
       where is_published = true and business_status = 'OPERATIONAL'`
    )
    listings = result.rows.map((row) => ({
      ...row,
      rating: asNumber(row.rating),
      reviews: asNumber(row.reviews),
    }))
  } finally {
    await pool.end()
  }

  const matched = matchListings(rows, listings)
  const matchedSlugs = new Set(matched.matches.map((row) => row.slug))
  const unmatched = listings
    .filter((listing) => !matchedSlugs.has(listing.slug))
    .filter((listing) => /pakistani/i.test(listing.name) || /pakistani/i.test(listing.type ?? ""))
    .map((listing) => ({
      slug: listing.slug,
      name: listing.name,
      type: listing.type,
      neighborhood: listing.neighborhood,
      borough: listing.borough,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const deraAddress = listings.filter((listing) => /72-09\s+broadway/i.test(listing.address))

  const pulledOn = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())

  writeFileSync(resolve(DATA, "pakistani-inspections-43nn-pn8j.json"), JSON.stringify(rows))
  writeFileSync(resolve(DATA, "pakistani-listing-matches.json"), JSON.stringify(matched.matches, null, 2))
  writeFileSync(resolve(DATA, "pakistani-unmatched-listings.json"), JSON.stringify(unmatched, null, 2))

  const summary = {
    recordDate,
    newestInspection,
    fileRows,
    pulledOn,
    where: WHERE,
    rows: rows.length,
    camis: byCamis.size,
    publishedOperational: listings.length,
    matches: matched.matches.length,
    ambiguous: matched.ambiguous,
    matchSlugs: matched.matches.map((row) => `${row.camis} ${row.slug} ${row.listingName} ${row.neighborhood} ${row.borough} ${row.type} ${row.rating} ${row.reviews} [${row.tags.join("|")}]`),
    unmatched,
    deraAddress: deraAddress.map((listing) => ({
      slug: listing.slug,
      name: listing.name,
      type: listing.type,
      neighborhood: listing.neighborhood,
      borough: listing.borough,
      address: listing.address,
    })),
  }
  writeFileSync(resolve("/tmp", "pakistani-pull-summary.json"), JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
