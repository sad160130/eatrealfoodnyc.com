import { pinnedCamisForSlug } from "../config/dohmh-camis-pins"
import { correctionRejectsCamis } from "./inspection-correction"
import { parseInspectionDate } from "./inspection-dates"

/**
 * NYC DOHMH dataset 43nn-pn8j stores every inspection, not one current grade.
 * Our `inspection_grade` column is a copy of whichever row was joined when the
 * CSV was ingested. It goes stale when a later inspection is graded.
 *
 * The latest inspection row is often ungraded: a first visit scoring 14 or
 * more does not receive a letter yet, so `grade` is blank while `score` is
 * set. The grade, score, and date to display come from that newest visit.
 * An older letter is not kept after a later ungraded inspection.
 */

export const GRADED_CODES = ["A", "B", "C", "Z", "P", "N"] as const
export type GradedCode = (typeof GRADED_CODES)[number]

export interface DohmhInspection {
  camis: string
  name: string
  borough: string | null
  grade: string | null
  score: number | null
  inspectionDate: string | null
  inspectionType?: string | null
  building: string | null
  street: string | null
  zip: string | null
}

export interface GradeSnapshot {
  camis: string
  name: string
  borough: string | null
  /** Letter, Z, P, N, or null when the newest visit has a blank grade. */
  grade: GradedCode | null
  score: number | null
  inspectionDate: string
  addressKey: string | null
}

export interface RestaurantGradeTarget {
  id: number
  slug?: string | null
  name: string
  borough: string | null
  address: string | null
  /**
   * CAMIS the grade was copied from. When set, it is the only write key.
   * A missing CAMIS in this pull does not fall through to another permit.
   */
  inspection_camis?: string | null
  inspection_attribution?: string | null
}

export interface GradeChange {
  id: number
  fromGrade: string | null
  toGrade: string | null
  score: number | null
  inspectionDate: string
  camis: string
  matchedBy: "address" | "name" | "camis"
}

export interface InspectionTarget extends RestaurantGradeTarget {
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  latest_inspection_type?: string | null
}

/** Address-matched write. Name-only matches are never included. */
export interface InspectionWrite {
  id: number
  fromGrade: string | null
  toGrade: string | null
  fromScore: number | null
  toScore: number | null
  fromDate: string | null
  toDate: string
  inspectionIso: string
  camis: string
  matchedBy: "address" | "camis"
}

export interface InspectionPlan {
  writes: InspectionWrite[]
  matched: number
  unmatched: number
  skippedNameOnly: number
  skippedOlder: number
  unchanged: number
  nameOnlySample: Array<{
    id: number
    name: string
    fromGrade: string | null
    toGrade: string | null
    camis: string
  }>
}

const BOROUGHS: Record<string, string> = {
  "1": "manhattan",
  manhattan: "manhattan",
  "2": "bronx",
  bronx: "bronx",
  "the bronx": "bronx",
  "3": "brooklyn",
  brooklyn: "brooklyn",
  "4": "queens",
  queens: "queens",
  "5": "staten island",
  "staten island": "staten island",
}

export function normalizeBorough(value: string | null | undefined): string | null {
  if (!value) return null
  return BOROUGHS[value.trim().toLowerCase()] ?? null
}

export function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(inc|llc|ltd|corp|co|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * USPS split 11249 out of 11211. The same Williamsburg building is filed
 * under either ZIP. Other adjacent ZIPs are different blocks and stay distinct.
 */
const ZIP_SPLIT_11211 = ["11211", "11249"] as const
/** Brookfield Place: city file uses 10280, some listing ZIPs use 10281. */
const ZIP_SPLIT_10280 = ["10280", "10281"] as const

const SPELLED_ORDINALS: Record<string, string> = {
  first: "1",
  second: "2",
  third: "3",
  fourth: "4",
  fifth: "5",
  sixth: "6",
  seventh: "7",
  eighth: "8",
  ninth: "9",
  tenth: "10",
  eleventh: "11",
  twelfth: "12",
}

function canonicalZip(zip: string): string {
  if (zip === "11249") return "11211"
  if (zip === "10281") return "10280"
  return zip
}

/**
 * One street token for a listing line and a DOHMH street.
 * "W 48th St" and "WEST 48 STREET" both become "w 48 st".
 * Floor and unit words are dropped so "Main St 2nd floor" matches "MAIN STREET".
 */
function streetToken(value: string): string {
  let text = value.toLowerCase().replace(/\./g, "")
  text = text
    .replace(/\b(?:\d+(?:st|nd|rd|th)?\s+)?floors?\b/g, " ")
    .replace(/#\s*[a-z0-9]+/g, " ")
    .replace(/\b(?:store|apt|unit|suite|ste)\b(?:\s*#?\s*[a-z0-9]+)?/g, " ")
    .replace(/\b(boulevard|blvd)\b/g, "blvd")
    .replace(/\b(avenue|ave)\b/g, "ave")
    .replace(/\b(street|st)\b/g, "st")
    .replace(/\b(road|rd)\b/g, "rd")
    .replace(/\b(place|pl)\b/g, "pl")
    .replace(/\b(drive|dr)\b/g, "dr")
    .replace(/\b(lane|ln)\b/g, "ln")
    .replace(/\b(terrace|ter)\b/g, "ter")
    .replace(/\b(parkway|pkwy|pky)\b/g, "pkwy")
    .replace(/\b(highway|hwy)\b/g, "hwy")
    .replace(/\b(plaza|plz)\b/g, "plz")
    .replace(/\b(court|ct)\b/g, "ct")
    .replace(/\b(square|sq)\b/g, "sq")
    .replace(/\beast\b/g, "e")
    .replace(/\bwest\b/g, "w")
    .replace(/\bnorth\b/g, "n")
    .replace(/\bsouth\b/g, "s")
    .replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\b/g, (word) => SPELLED_ORDINALS[word] ?? word)
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g, "$1")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  return text
}

/** "33-07 Ditmars Blvd, Queens, NY 11105" → "33-07|ditmars blvd|11105" */
export function addressKeyFromListing(address: string | null | undefined): string | null {
  if (!address) return null
  const zip = address.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1]
  const building = address.trim().match(/^(\d+[\w-]*)/)?.[1]?.toLowerCase()
  const street = address.split(",")[0]?.replace(/^(\d+[\w-]*)\s*/, "")
  if (!building || !street || !zip) return null
  const normalized = streetToken(street)
  if (!normalized) return null
  return `${building}|${normalized}|${canonicalZip(zip)}`
}

export function addressKeyFromDohmh(row: Pick<DohmhInspection, "building" | "street" | "zip">): string | null {
  if (!row.building || !row.street || !row.zip) return null
  const building = row.building.trim().toLowerCase().replace(/\s+/g, "")
  const street = streetToken(row.street)
  const zip = row.zip.match(/\d{5}/)?.[0]
  if (!building || !street || !zip) return null
  return `${building}|${street}|${canonicalZip(zip)}`
}

/**
 * Listing ZIP replaced by the city ZIP when they are the two halves of a
 * known split. A different ZIP is left alone.
 */
export function addressWithCityZip(address: string, cityZip: string): string | null {
  const city = cityZip.match(/\d{5}/)?.[0]
  const current = address.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1]
  if (!city || !current || current === city) return null
  const split =
    ((ZIP_SPLIT_11211 as readonly string[]).includes(current) && (ZIP_SPLIT_11211 as readonly string[]).includes(city))
    || ((ZIP_SPLIT_10280 as readonly string[]).includes(current) && (ZIP_SPLIT_10280 as readonly string[]).includes(city))
  if (!split) return null
  return address.replace(new RegExp(`\\b${current}\\b`), city)
}

export function isGradedCode(value: string | null | undefined): value is GradedCode {
  return !!value && (GRADED_CODES as readonly string[]).includes(value)
}

/**
 * Newest inspection that has a grade code. Kept for callers that still need
 * the last letter on file. Display and sync use latestInspection instead.
 */
export function latestGradedInspection(rows: DohmhInspection[]): GradeSnapshot | null {
  const graded = rows
    .filter((row) => isGradedCode(row.grade) && row.inspectionDate)
    .sort((a, b) => (a.inspectionDate! < b.inspectionDate! ? 1 : a.inspectionDate! > b.inspectionDate! ? -1 : 0))
  const row = graded[0]
  if (!row || !isGradedCode(row.grade) || !row.inspectionDate) return null
  return {
    camis: row.camis,
    name: row.name,
    borough: normalizeBorough(row.borough),
    grade: row.grade,
    score: row.score,
    inspectionDate: row.inspectionDate.slice(0, 10),
    addressKey: addressKeyFromDohmh(row),
  }
}

/**
 * Newest inspection date for a CAMIS. A letter on that day wins over a blank
 * grade on the same day. A later day with no letter is the current status.
 */
export function latestInspection(rows: DohmhInspection[]): GradeSnapshot | null {
  const dated = rows
    .filter((row) => row.inspectionDate && row.inspectionDate.slice(0, 10) !== "1900-01-01")
    .sort((a, b) => (a.inspectionDate! < b.inspectionDate! ? 1 : a.inspectionDate! > b.inspectionDate! ? -1 : 0))
  const newestDay = dated[0]?.inspectionDate?.slice(0, 10)
  if (!newestDay) return null
  const sameDay = dated.filter((row) => row.inspectionDate!.slice(0, 10) === newestDay)
  const graded = sameDay.find((row) => isGradedCode(row.grade))
  const row = graded ?? sameDay[0]
  if (!row?.inspectionDate) return null
  const grade = isGradedCode(row.grade) ? row.grade : null
  return {
    camis: row.camis,
    name: row.name,
    borough: normalizeBorough(row.borough),
    grade,
    score: row.score,
    inspectionDate: newestDay,
    addressKey: addressKeyFromDohmh(row),
  }
}

export function toStoredGrade(grade: GradedCode | string | null | undefined): string | null {
  // N and a blank grade mean not yet graded. Storing N as a letter would paint a fake badge.
  if (!grade || grade === "N") return null
  return grade
}

export function toStoredDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-")
  if (!year || !month || !day) return isoDate
  return `${Number(month)}/${Number(day)}/${year}`
}

function storedScore(score: number | null): number | null {
  if (score == null || !Number.isFinite(score)) return null
  return Math.trunc(score)
}

interface GradeIndexes {
  byAddress: Map<string, GradeSnapshot[]>
  byName: Map<string, GradeSnapshot[]>
  byCamis: Map<string, GradeSnapshot>
}

function indexGradeSnapshots(snapshots: GradeSnapshot[]): GradeIndexes {
  const byAddress = new Map<string, GradeSnapshot[]>()
  const byName = new Map<string, GradeSnapshot[]>()
  const byCamis = new Map<string, GradeSnapshot>()
  for (const snapshot of snapshots) {
    if (snapshot.addressKey) {
      const list = byAddress.get(snapshot.addressKey) ?? []
      list.push(snapshot)
      byAddress.set(snapshot.addressKey, list)
    }
    const borough = snapshot.borough
    if (borough) {
      const key = `${normalizePlaceName(snapshot.name)}|${borough}`
      const list = byName.get(key) ?? []
      list.push(snapshot)
      byName.set(key, list)
    }
    const camis = snapshot.camis.trim()
    const current = byCamis.get(camis)
    if (!current || current.inspectionDate < snapshot.inspectionDate) byCamis.set(camis, snapshot)
  }
  return { byAddress, byName, byCamis }
}

function namesMatch(listingName: string, dba: string): boolean {
  const left = normalizePlaceName(listingName)
  const right = normalizePlaceName(dba)
  return left.length > 0 && left === right
}

function addressHitsFor(
  restaurant: RestaurantGradeTarget,
  indexes: GradeIndexes
): GradeSnapshot[] {
  const addressKey = addressKeyFromListing(restaurant.address)
  const borough = normalizeBorough(restaurant.borough)
  return (addressKey ? indexes.byAddress.get(addressKey) ?? [] : []).filter((snapshot) => {
    if (!snapshot.borough || !borough) return true
    return snapshot.borough === borough
  })
}

/**
 * The inspection a listing is allowed to show.
 *
 * A reviewed CAMIS pin is the write key for that slug. It does not fall
 * through to a name match when the pinned CAMIS is missing from this pull.
 * A stored CAMIS is the only write key otherwise. That covers a host kitchen
 * whose DBA is not the brand name. A missing CAMIS in this pull does not fall
 * through to a different permit. A listing with no CAMIS uses a unique DBA
 * match at its own address. A single address hit is not that CAMIS: the
 * 14-day refresh often contains only one of the establishments there.
 * `loneAddress` is only for a pull that already contains every graded CAMIS.
 * The daily cron leaves it off. A name match at a different address stays
 * `name` and is not written.
 */
function chooseSnapshot(
  restaurant: RestaurantGradeTarget,
  indexes: GradeIndexes,
  options?: { loneAddress?: boolean }
): { snapshot: GradeSnapshot; matchedBy: "address" | "name" | "camis" } | null {
  const pinned = pinnedCamisForSlug(restaurant.slug)
  if (pinned) {
    const snapshot = indexes.byCamis.get(pinned)
    if (!snapshot) return null
    return { snapshot, matchedBy: "camis" }
  }
  const storedCamis = restaurant.inspection_camis?.trim() || ""
  if (storedCamis) {
    const snapshot = indexes.byCamis.get(storedCamis)
    if (!snapshot) return null
    const listingKey = addressKeyFromListing(restaurant.address)
    const addressMismatch = Boolean(listingKey && snapshot.addressKey && listingKey !== snapshot.addressKey)
    if (!addressMismatch) return { snapshot, matchedBy: "camis" }
    // A stored CAMIS whose address does not match is not this listing's permit.
  }

  const addressHits = addressHitsFor(restaurant, indexes)
  const namedAtAddress = addressHits.filter((snapshot) => namesMatch(restaurant.name, snapshot.name))
  if (namedAtAddress.length === 1) return { snapshot: namedAtAddress[0], matchedBy: "camis" }

  const borough = normalizeBorough(restaurant.borough)
  const nameHits = borough
    ? indexes.byName.get(`${normalizePlaceName(restaurant.name)}|${borough}`) ?? []
    : []
  if (nameHits.length === 1) {
    const hit = nameHits[0]
    const addressKey = addressKeyFromListing(restaurant.address)
    if (addressKey && hit.addressKey && addressKey === hit.addressKey) {
      return { snapshot: hit, matchedBy: "camis" }
    }
    return { snapshot: hit, matchedBy: "name" }
  }

  if (options?.loneAddress && addressHits.length === 1) {
    return { snapshot: addressHits[0], matchedBy: "address" }
  }
  return null
}

export function matchLatestGrades(
  restaurants: Array<RestaurantGradeTarget & { inspection_grade: string | null }>,
  snapshots: GradeSnapshot[],
  options?: { loneAddress?: boolean }
): { changes: GradeChange[]; matched: number; unmatched: number } {
  const indexes = indexGradeSnapshots(snapshots)
  const changes: GradeChange[] = []
  let matched = 0
  let unmatched = 0

  for (const restaurant of restaurants) {
    const chosen = chooseSnapshot(restaurant, indexes, options)
    if (!chosen) {
      unmatched += 1
      continue
    }
    matched += 1
    const toGrade = toStoredGrade(chosen.snapshot.grade)
    if ((restaurant.inspection_grade ?? null) === toGrade) continue
    changes.push({
      id: restaurant.id,
      fromGrade: restaurant.inspection_grade,
      toGrade,
      score: chosen.snapshot.score,
      inspectionDate: toStoredDate(chosen.snapshot.inspectionDate),
      camis: chosen.snapshot.camis,
      matchedBy: chosen.matchedBy,
    })
  }

  return { changes, matched, unmatched }
}

function canonicalStoredDate(isoDate: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null
  const parsed = parseInspectionDate(isoDate)
  if (!parsed || parsed.toISOString().slice(0, 10) !== isoDate) return null
  return toStoredDate(isoDate)
}

/**
 * Rows to write onto existing restaurants.
 *
 * The write key is the listing's own CAMIS. That is a unique DBA match at
 * the listing's address, or a CAMIS already stored on the row. A host kitchen
 * keeps its stored permit. A name match at a different address is skipped.
 * A lone address hit is used only when `loneAddress` is set, which the manual
 * full lookback may do and the 14-day cron must not: a short window makes a
 * shared address look like one establishment.
 * A fetched inspection older than the stored calendar day is skipped unless
 * `replaceOlder` is set (the manual full lookback trusts the fetched latest,
 * including when a neighbor's newer inspection was stored by mistake).
 * Same values write nothing, so a second run is a no-op. Dates are compared
 * as calendar days, not as M/D/YYYY text.
 */
export function planInspectionUpdates(
  restaurants: InspectionTarget[],
  snapshots: GradeSnapshot[],
  options?: { replaceOlder?: boolean; loneAddress?: boolean }
): InspectionPlan {
  const indexes = indexGradeSnapshots(snapshots)
  const replaceOlder = options?.replaceOlder === true
  const writes: InspectionWrite[] = []
  const nameOnlySample: InspectionPlan["nameOnlySample"] = []
  let matched = 0
  let unmatched = 0
  let skippedNameOnly = 0
  let skippedOlder = 0
  let unchanged = 0

  for (const restaurant of restaurants) {
    const chosen = chooseSnapshot(restaurant, indexes, options)
    if (!chosen || correctionRejectsCamis(restaurant.slug, chosen.snapshot.camis)) {
      unmatched += 1
      continue
    }
    matched += 1
    const toGrade = toStoredGrade(chosen.snapshot.grade)
    if (chosen.matchedBy === "name") {
      skippedNameOnly += 1
      if (nameOnlySample.length < 10) {
        nameOnlySample.push({
          id: restaurant.id,
          name: restaurant.name,
          fromGrade: restaurant.inspection_grade,
          toGrade,
          camis: chosen.snapshot.camis,
        })
      }
      continue
    }

    const inspectionIso = chosen.snapshot.inspectionDate.slice(0, 10)
    const toDate = canonicalStoredDate(inspectionIso)
    const incoming = parseInspectionDate(inspectionIso)
    if (!toDate || !incoming) {
      unchanged += 1
      continue
    }
    const stored = parseInspectionDate(restaurant.inspection_date)
    if (!replaceOlder && stored && incoming.getTime() < stored.getTime()) {
      skippedOlder += 1
      continue
    }

    const toScore = storedScore(chosen.snapshot.score)
    const fromScore = storedScore(restaurant.inspection_score)
    const fromGrade = restaurant.inspection_grade ?? null
    const fromDate = restaurant.inspection_date ?? null
    const fromCamis = restaurant.inspection_camis?.trim() || null
    if (fromGrade === toGrade && fromScore === toScore && fromDate === toDate && fromCamis === chosen.snapshot.camis) {
      unchanged += 1
      continue
    }
    writes.push({
      id: restaurant.id,
      fromGrade,
      toGrade,
      fromScore,
      toScore,
      fromDate,
      toDate,
      inspectionIso,
      camis: chosen.snapshot.camis,
      matchedBy: chosen.matchedBy === "camis" ? "camis" : "address",
    })
  }

  return { writes, matched, unmatched, skippedNameOnly, skippedOlder, unchanged, nameOnlySample }
}

export interface CamisMismatch {
  slug: string
  listingCamis: string
  displayedCamis: string
}

function sameCalendarInspection(listing: InspectionTarget, snapshot: GradeSnapshot): boolean {
  const incoming = parseInspectionDate(snapshot.inspectionDate)
  const stored = parseInspectionDate(listing.inspection_date)
  if (!incoming || !stored || incoming.getTime() !== stored.getTime()) return false
  return (listing.inspection_grade ?? null) === toStoredGrade(snapshot.grade)
    && storedScore(listing.inspection_score) === storedScore(snapshot.score)
}

/**
 * Listings whose stored grade, score, and date are another establishment's
 * latest inspection. The listing CAMIS is its own name match or stored CAMIS.
 * A neighbor that only shares the address is not the listing's CAMIS.
 */
export function inspectionCamisMismatches(
  listings: Array<InspectionTarget & { slug: string }>,
  snapshots: GradeSnapshot[]
): { count: number; examples: CamisMismatch[] } {
  const indexes = indexGradeSnapshots(snapshots)
  const found: CamisMismatch[] = []
  for (const listing of listings) {
    const chosen = chooseSnapshot(listing, indexes)
    if (!chosen || chosen.matchedBy !== "camis") continue
    if (sameCalendarInspection(listing, chosen.snapshot)) continue
    const displayed = addressHitsFor(listing, indexes)
      .filter((snapshot) => snapshot.camis !== chosen.snapshot.camis && sameCalendarInspection(listing, snapshot))
      .sort((a, b) => a.camis.localeCompare(b.camis))
    if (displayed.length === 0) continue
    found.push({
      slug: listing.slug,
      listingCamis: chosen.snapshot.camis,
      displayedCamis: displayed[0].camis,
    })
  }
  found.sort((a, b) => a.slug.localeCompare(b.slug))
  return { count: found.length, examples: found }
}
