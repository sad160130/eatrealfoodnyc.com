import { DIET_CONFIG } from "@/config/dietary-tags"
import { outsideFiveBoroughs } from "@/config/nyc-location"
import { ineligibilityReasons, isDirectoryEligible } from "@/config/publishable-types"
import { parseInspectionDate } from "@/lib/inspection-dates"
import { parseDietaryTags } from "@/lib/utils"

/**
 * Prep-phase tiers for unpublished restaurants. Read-only.
 *
 * As-of date is 2026-12-08 (America/New_York), the day the rollout plan
 * was approved. An inspection is stale when the parsed calendar day is
 * before 2025-06-08 (18 months earlier) or the date cannot be parsed.
 * 2025-06-08 itself is recent.
 *
 * Owner decision the same day: Grade C and Grade Pending (Z, P, N, and a
 * blank letter) may be published later. Stale inspections and
 * multi-location names stay out of every tier that can publish.
 */
export const TIER_AS_OF = "2026-12-08"
export const STALE_BEFORE = "2025-06-08"

export const PUBLISH_TIERS = ["A1", "A2", "A3", "A4"] as const
export type PublishTier = (typeof PUBLISH_TIERS)[number]

/** Same named brands publish-batch.ts holds back, including a single location. */
export const HELD_FOR_CONSOLIDATION = /\b(shake shack|chopt|farmers?\s*'?\s*fridge|plantega|sweetgreen|chipotle|panera)\b/i

const CANONICAL_TAGS = new Set(Object.keys(DIET_CONFIG))
const STALE_CUTOFF = parseInspectionDate(STALE_BEFORE)

export interface TierSourceRow {
  id: number
  slug: string
  name: string
  type: string | null
  borough: string | null
  neighborhood: string | null
  city: string | null
  state: string | null
  address: string | null
  description: string | null
  photo: string | null
  dietary_tags: string | null
  inspection_grade: string | null
  inspection_date: string | null
  inspection_score: number | null
  latitude: number | null
  longitude: number | null
  reviews: number | null
  is_published: boolean
  business_status: string | null
}

export interface TierListing {
  slug: string
  name: string
  borough: string
  neighborhood: string | null
  grade: string
  inspectionDate: string | null
  reviews: number
  latitude: number | null
  longitude: number | null
}

export interface TierBucket {
  count: number
  byBorough: Record<string, number>
  rows: TierListing[]
}

export interface TierClassification {
  asOf: string
  staleBefore: string
  staleRule: string
  rows: number
  published: number
  unpublished: number
  /** Count that publish-batch.ts --limit 10000 would call eligible. No stale or geo gate. */
  publishBatchEligible: number
  tiers: Record<PublishTier, TierBucket>
  excluded: {
    byReason: Record<string, number>
    byReasonBorough: Record<string, Record<string, number>>
    ineligibilityCodes: Record<string, number>
  }
  pilot: {
    date: string
    limit: number
    rule: string
    slugs: string[]
  }
}

export function locationNameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\s+[-–—|].*$/, "")
    .replace(/\s+\((?:[^)]*)\)\s*$/, "")
    .replace(
      /\s+(nyc|new york|manhattan|brooklyn|queens|bronx|staten island|midtown|downtown|uptown|soho|tribeca|harlem|williamsburg|bushwick|astoria|flushing|bayside|park slope)$/i,
      ""
    )
    .replace(/\s+/g, " ")
    .trim()
}

export function isStaleInspection(value: string | null | undefined): boolean {
  const parsed = parseInspectionDate(value)
  if (!parsed || !STALE_CUTOFF) return true
  return parsed.getTime() < STALE_CUTOFF.getTime()
}

function filled(value: string | null | undefined): boolean {
  return Boolean(value && value.trim())
}

function hasGeo(row: TierSourceRow): boolean {
  return row.latitude != null && row.longitude != null && Number.isFinite(row.latitude) && Number.isFinite(row.longitude)
}

function canonicalTags(value: string | null): string[] {
  return parseDietaryTags(value).filter((tag) => CANONICAL_TAGS.has(tag))
}

function gradeCode(value: string | null): string {
  return (value ?? "").trim().toUpperCase()
}

function tierForGrade(code: string): PublishTier | "other-grade" {
  if (code === "A") return "A1"
  if (code === "B") return "A2"
  if (code === "C") return "A3"
  if (code === "Z" || code === "P" || code === "N" || code === "") return "A4"
  return "other-grade"
}

function boroughOf(row: TierSourceRow): string {
  return (row.borough ?? "unknown").trim() || "unknown"
}

function bump(map: Record<string, number>, key: string) {
  map[key] = (map[key] ?? 0) + 1
}

function bumpBorough(map: Record<string, Record<string, number>>, reason: string, borough: string) {
  const bucket = map[reason] ?? {}
  bucket[borough] = (bucket[borough] ?? 0) + 1
  map[reason] = bucket
}

function toListing(row: TierSourceRow): TierListing {
  return {
    slug: row.slug,
    name: row.name,
    borough: boroughOf(row),
    neighborhood: row.neighborhood,
    grade: gradeCode(row.inspection_grade) || "blank",
    inspectionDate: row.inspection_date,
    reviews: row.reviews ?? 0,
    latitude: row.latitude,
    longitude: row.longitude,
  }
}

function compareQuality(a: TierSourceRow, b: TierSourceRow, neighborhoodPublished: Map<string, number>): number {
  const reviewDelta = (b.reviews ?? 0) - (a.reviews ?? 0)
  if (reviewDelta !== 0) return reviewDelta
  const scoreDelta = Number(b.inspection_score != null) - Number(a.inspection_score != null)
  if (scoreDelta !== 0) return scoreDelta
  const dateA = parseInspectionDate(a.inspection_date)?.getTime() ?? 0
  const dateB = parseInspectionDate(b.inspection_date)?.getTime() ?? 0
  if (dateB !== dateA) return dateB - dateA
  const hoodA = neighborhoodPublished.get((a.neighborhood ?? "").trim().toLowerCase()) ?? 0
  const hoodB = neighborhoodPublished.get((b.neighborhood ?? "").trim().toLowerCase()) ?? 0
  if (hoodB !== hoodA) return hoodB - hoodA
  return a.slug.localeCompare(b.slug)
}

/**
 * One primary reason per unpublished row, in the same order as
 * publish-batch.ts until the grade split. Multi-location here is stricter:
 * any shared location-name, not only a name that already has a published
 * sibling. Stale and missing coordinates are excluded from the publish tiers.
 */
export function classifyTiers(rows: TierSourceRow[]): TierClassification {
  const nameCounts = new Map<string, { total: number; published: number }>()
  const neighborhoodPublished = new Map<string, number>()
  for (const row of rows) {
    const key = locationNameKey(row.name)
    const bucket = nameCounts.get(key) ?? { total: 0, published: 0 }
    bucket.total += 1
    if (row.is_published) bucket.published += 1
    nameCounts.set(key, bucket)
    if (row.is_published && row.neighborhood) {
      const hood = row.neighborhood.trim().toLowerCase()
      neighborhoodPublished.set(hood, (neighborhoodPublished.get(hood) ?? 0) + 1)
    }
  }

  const byReason: Record<string, number> = {}
  const byReasonBorough: Record<string, Record<string, number>> = {}
  const ineligibilityCodes: Record<string, number> = {}
  const tierRows: Record<PublishTier, TierSourceRow[]> = { A1: [], A2: [], A3: [], A4: [] }
  let published = 0
  let publishBatchEligible = 0

  for (const row of rows) {
    if (row.is_published) {
      published += 1
      continue
    }
    const borough = boroughOf(row)
    const exclude = (reason: string) => {
      bump(byReason, reason)
      bumpBorough(byReasonBorough, reason, borough)
    }
    if (row.business_status !== "OPERATIONAL") {
      exclude("not-operational")
      continue
    }
    if (outsideFiveBoroughs({ state: row.state, borough: row.borough, address: row.address ?? "" })) {
      exclude("outside-five-boroughs")
      continue
    }
    const reasons = ineligibilityReasons(row)
    if (!isDirectoryEligible(row)) {
      exclude("ineligible")
      for (const reason of reasons) bump(ineligibilityCodes, reason.code)
      continue
    }
    if (!filled(row.address)) {
      exclude("missing-address")
      continue
    }
    if (!filled(row.description)) {
      exclude("missing-description")
      continue
    }
    if (!filled(row.photo)) {
      exclude("missing-photo")
      continue
    }
    if (canonicalTags(row.dietary_tags).length === 0) {
      exclude("missing-tag")
      continue
    }
    const key = locationNameKey(row.name)
    const brand = nameCounts.get(key)
    const grade = gradeCode(row.inspection_grade)
    const publishBatchChain = HELD_FOR_CONSOLIDATION.test(row.name) || (brand != null && brand.total > 1 && brand.published > 0)
    if ((grade === "A" || grade === "B") && !publishBatchChain) publishBatchEligible += 1

    if (!hasGeo(row)) {
      exclude("missing-geo")
      continue
    }
    if (HELD_FOR_CONSOLIDATION.test(row.name) || (brand != null && brand.total > 1)) {
      exclude("multi-location")
      continue
    }
    if (isStaleInspection(row.inspection_date)) {
      exclude("stale")
      continue
    }
    const tier = tierForGrade(grade)
    if (tier === "other-grade") {
      exclude("other-grade")
      continue
    }
    tierRows[tier].push(row)
  }

  const tiers = {} as Record<PublishTier, TierBucket>
  for (const tier of PUBLISH_TIERS) {
    const sorted = [...tierRows[tier]].sort((a, b) => compareQuality(a, b, neighborhoodPublished))
    const byBorough: Record<string, number> = {}
    for (const row of sorted) bump(byBorough, boroughOf(row))
    tiers[tier] = { count: sorted.length, byBorough, rows: sorted.map(toListing) }
  }

  const pilotSlugs: string[] = []
  for (const tier of PUBLISH_TIERS) {
    for (const row of tiers[tier].rows) {
      if (pilotSlugs.length >= 150) break
      pilotSlugs.push(row.slug)
    }
    if (pilotSlugs.length >= 150) break
  }

  const unpublished = rows.length - published
  const tierTotal = PUBLISH_TIERS.reduce((sum, tier) => sum + tiers[tier].count, 0)
  const excludedTotal = Object.values(byReason).reduce((sum, count) => sum + count, 0)
  if (tierTotal + excludedTotal !== unpublished) {
    throw new Error(`tier counts do not add up: ${tierTotal} + ${excludedTotal} !== ${unpublished}`)
  }

  return {
    asOf: TIER_AS_OF,
    staleBefore: STALE_BEFORE,
    staleRule:
      "inspection_date parsed as M/D/YYYY or YYYY-MM-DD. Stale means the calendar day is before 2025-06-08, eighteen months before 2026-12-08, or the date is missing or unparseable. 2025-06-08 is recent.",
    rows: rows.length,
    published,
    unpublished,
    publishBatchEligible,
    tiers,
    excluded: { byReason, byReasonBorough, ineligibilityCodes },
    pilot: {
      date: "2026-12-22",
      limit: 150,
      rule: "First 150 slugs in tier order A1, A2, A3, A4. Inside a tier, higher review count, then a stored score, then a newer inspection date. Not published by this file.",
      slugs: pilotSlugs,
    },
  }
}
