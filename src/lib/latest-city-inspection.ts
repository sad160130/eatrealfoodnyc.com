import { currentInspectionStatus } from "./current-inspection-status"
import { inspectionCorrectionFor } from "./inspection-correction"
import { isGradedCode, toStoredDate } from "./dohmh-grade"
import { parseInspectionDate } from "./inspection-dates"
import { isClosedNoReopen } from "./closure-status-load"

/**
 * The letter columns stay the last graded inspection. These fields are the
 * newest city inspection when it is newer and has no letter. Null means we
 * have not stored one. The daily cron sets them for a matched CAMIS. Nothing
 * here backfills older rows.
 */
export const CURRENT_GRADE_A_WHERE = {
  inspection_grade: "A" as const,
  latest_inspection_date: null,
}

export const MATCHED_GRADE_LINK_LABEL = "Official NYC DOHMH inspection grade"
export const UNMATCHED_GRADE_LINK_LABEL = "Search NYC DOHMH records"

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export interface CityInspection {
  camis: string
  grade: string | null
  score: number | null
  inspectionDate: string | null
  inspectionType?: string | null
}

export interface LatestInspectionTarget {
  id: number
  inspection_camis?: string | null
  inspection_date?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  latest_inspection_type?: string | null
}

/** Null date, score, and type clear a pending row after a graded inspection. */
export interface LatestInspectionWrite {
  id: number
  date: string | null
  score: number | null
  inspectionType: string | null
}

export interface PendingReinspection {
  date: string
  score: number
  line: string
}

export function hasPendingReinspection(latestDate: string | null | undefined): boolean {
  return Boolean(latestDate?.trim())
}

/**
 * Grade A counts and best-of lists skip a listing once a newer ungraded
 * visit is known, either in the pending columns or only in the history snapshot.
 */
export function isCurrentGradeA(row: {
  slug?: string | null
  name?: string | null
  borough?: string | null
  address?: string | null
  inspection_grade?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  inspection_attribution?: string | null
}, options?: { production?: boolean }): boolean {
  if (inspectionCorrectionFor(row.slug)?.notYetInspected) return false
  if (isClosedNoReopen(row.inspection_camis)) return false
  const production = Boolean(options?.production)
  if (production && row.inspection_grade !== "A") return false
  const status = currentInspectionStatus(production ? { ...row, productionInspection: true } : row)
  if (status.status !== "A") return false
  // A pending date with no score is still not a current A. The helper cannot
  // build a visit from a date alone, and the column already says the letter is stale.
  if (hasPendingReinspection(row.latest_inspection_date) && row.latest_inspection_score == null && !status.pendingNewer) {
    return false
  }
  return true
}

export function formatInspectionDay(date: Date): string {
  return `${SHORT_MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`
}

function finiteScore(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null
  return Math.trunc(value)
}

function gradedCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() || ""
  return code && isGradedCode(code) ? code : null
}

/**
 * Newest calendar day per CAMIS. A letter on that day wins over a blank
 * grade on the same day. A later day with only a score stays ungraded.
 */
export function reduceCityInspections(rows: CityInspection[]): Map<string, CityInspection> {
  type Acc = {
    day: string
    grade: string | null
    inspectionType: string | null
    scores: Set<number>
  }
  const byCamis = new Map<string, Acc>()
  for (const row of rows) {
    const camis = row.camis.trim()
    const day = row.inspectionDate?.slice(0, 10) ?? ""
    if (!camis || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue
    const grade = gradedCode(row.grade)
    const score = finiteScore(row.score)
    const inspectionType = row.inspectionType?.trim() || null
    const current = byCamis.get(camis)
    if (!current || day > current.day) {
      byCamis.set(camis, {
        day,
        grade,
        inspectionType,
        scores: new Set(score == null ? [] : [score]),
      })
      continue
    }
    if (day < current.day) continue
    if (grade) current.grade = grade
    if (score != null) current.scores.add(score)
    if (!current.inspectionType && inspectionType) current.inspectionType = inspectionType
  }
  const out = new Map<string, CityInspection>()
  for (const [camis, acc] of byCamis) {
    const score = acc.scores.size === 1 ? [...acc.scores][0] : null
    out.set(camis, {
      camis,
      grade: acc.grade,
      score,
      inspectionDate: acc.day,
      inspectionType: acc.inspectionType,
    })
  }
  return out
}

/**
 * Writes for matched CAMIS only. A missing CAMIS in this pull is not absence:
 * the cron window is 14 days. The letter columns are not in this write.
 * A same-day or older ungraded visit does not set the pending fields.
 * A graded newest visit clears them.
 */
export function planLatestInspectionWrites(
  restaurants: LatestInspectionTarget[],
  rows: CityInspection[]
): { writes: LatestInspectionWrite[]; unchanged: number; skippedNoCamis: number } {
  const latest = reduceCityInspections(rows)
  const writes: LatestInspectionWrite[] = []
  let unchanged = 0
  let skippedNoCamis = 0
  for (const restaurant of restaurants) {
    const camis = restaurant.inspection_camis?.trim() || ""
    if (!camis) {
      skippedNoCamis += 1
      continue
    }
    const city = latest.get(camis)
    if (!city) continue
    const incoming = parseInspectionDate(city.inspectionDate)
    const shown = parseInspectionDate(restaurant.inspection_date)
    const pending = !city.grade && Boolean(incoming && shown && incoming.getTime() > shown.getTime())
    const nextDate = pending ? toStoredDate(city.inspectionDate!.slice(0, 10)) : null
    const nextScore = pending ? city.score : null
    const nextType = pending ? city.inspectionType ?? null : null
    const prevDate = restaurant.latest_inspection_date ?? null
    const prevScore = finiteScore(restaurant.latest_inspection_score)
    const prevType = restaurant.latest_inspection_type ?? null
    if (prevDate === nextDate && prevScore === nextScore && prevType === nextType) {
      unchanged += 1
      continue
    }
    writes.push({ id: restaurant.id, date: nextDate, score: nextScore, inspectionType: nextType })
  }
  return { writes, unchanged, skippedNoCamis }
}

/** Strictly newer stored visit with a score. Same-day inspections return null. */
export function pendingReinspection(input: {
  gradeDate: string | null | undefined
  latestDate: string | null | undefined
  latestScore: number | null | undefined
}): PendingReinspection | null {
  if (!hasPendingReinspection(input.latestDate)) return null
  const latest = parseInspectionDate(input.latestDate)
  const shown = parseInspectionDate(input.gradeDate)
  if (!latest || !shown || latest.getTime() <= shown.getTime()) return null
  const score = finiteScore(input.latestScore)
  if (score == null) return null
  const date = formatInspectionDay(latest)
  return {
    date,
    score,
    line: `Latest city inspection: ${date}, ${score} points, grade pending re-inspection`,
  }
}

export function gradeFactLinkLabel(camis: string | null | undefined, pending: boolean): string {
  const id = camis?.trim() || ""
  if (!id) return UNMATCHED_GRADE_LINK_LABEL
  if (pending) return `Source: NYC Open Data record, CAMIS ${id}`
  return MATCHED_GRADE_LINK_LABEL
}

export interface DriftListing {
  slug: string
  name: string
  is_published?: boolean
  inspection_camis: string | null
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
}

export interface DriftRow {
  slug: string
  name: string
  camis: string
  reason: "camis-absent" | "newer-inspection"
  displayed_grade: string
  displayed_score: string
  displayed_date: string
  city_inspection_date: string
  city_grade: string
  city_score: string
  city_inspection_type: string
}

export const INSPECTION_DRIFT_COLUMNS = [
  "slug",
  "name",
  "camis",
  "reason",
  "displayed_grade",
  "displayed_score",
  "displayed_date",
  "city_inspection_date",
  "city_grade",
  "city_score",
  "city_inspection_type",
] as const

/**
 * Published listings whose stored CAMIS is missing from the city rows, or
 * whose newest city inspection is strictly newer than the date on the listing.
 * Same-day inspections are not drift. Listings with no CAMIS are omitted.
 */
export function inspectionDriftRows(listings: DriftListing[], city: CityInspection[]): DriftRow[] {
  const latest = reduceCityInspections(city)
  const present = new Set<string>()
  for (const row of city) {
    const camis = row.camis.trim()
    if (camis) present.add(camis)
  }
  const out: DriftRow[] = []
  for (const listing of listings) {
    if (listing.is_published === false) continue
    const camis = listing.inspection_camis?.trim() || ""
    if (!camis) continue
    const base = {
      slug: listing.slug,
      name: listing.name,
      camis,
      displayed_grade: listing.inspection_grade ?? "",
      displayed_score: listing.inspection_score == null ? "" : String(listing.inspection_score),
      displayed_date: listing.inspection_date ?? "",
      city_inspection_date: "",
      city_grade: "",
      city_score: "",
      city_inspection_type: "",
    }
    if (!present.has(camis)) {
      out.push({ ...base, reason: "camis-absent" })
      continue
    }
    const cityRow = latest.get(camis)
    if (!cityRow) continue
    const cityDate = parseInspectionDate(cityRow.inspectionDate)
    const shown = parseInspectionDate(listing.inspection_date)
    if (!cityDate || !shown || cityDate.getTime() <= shown.getTime()) continue
    out.push({
      ...base,
      reason: "newer-inspection",
      city_inspection_date: cityRow.inspectionDate?.slice(0, 10) ?? "",
      city_grade: cityRow.grade ?? "",
      city_score: cityRow.score == null ? "" : String(cityRow.score),
      city_inspection_type: cityRow.inspectionType ?? "",
    })
  }
  out.sort((a, b) => a.reason.localeCompare(b.reason) || a.slug.localeCompare(b.slug))
  return out
}

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function inspectionDriftCsv(rows: DriftRow[]): string {
  const header = INSPECTION_DRIFT_COLUMNS.join(",")
  const lines = rows.map((row) => INSPECTION_DRIFT_COLUMNS.map((key) => csvCell(row[key])).join(","))
  return `${[header, ...lines].join("\n")}\n`
}
