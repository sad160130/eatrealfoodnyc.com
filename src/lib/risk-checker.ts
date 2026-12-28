import { parseHoursPiece, parseWorkingHoursMap, WEEK_DAYS, WEEKDAYS } from "@/lib/hours-parse"
import { BOROUGH_MAP } from "@/config/boroughs"

export const RISK_CHECKER_PATH = "/api/grade-lookup-risk"
export const RISK_CHECKER_PAGE_SIZE = 25
export const RISK_CHECKER_MAX_PAGE_SIZE = 50
export const COMPARE_MAX_RESTAURANTS = 3
export const COMPARE_QUERY_PARAM = "restaurants"
export const CRITICAL_WINDOW_MONTHS = 24

export const HOURS_FILTERS = ["any", "open_by_8", "open_by_9", "open_late"] as const
export type HoursFilter = (typeof HOURS_FILTERS)[number]

export const RISK_FILTERS = ["all", "grade_a", "zero_critical_24m", "flagged_critical_24m"] as const
export type RiskFilter = (typeof RISK_FILTERS)[number]

export const HOURS_FILTER_LABELS: Record<HoursFilter, string> = {
  any: "Any time",
  open_by_8: "Open by 8 AM",
  open_by_9: "Open by 9 AM",
  open_late: "Open late / 10 PM+",
}

export const RISK_FILTER_LABELS: Record<RiskFilter, string> = {
  all: "All grades",
  grade_a: "Grade A only",
  zero_critical_24m: "Zero critical violations in the last 24 months",
  flagged_critical_24m: "Flagged critical violations in the last 24 months",
}

export type CriticalBucket = "zero" | "flagged" | "no_inspection" | "not_on_file"

export interface CriticalIndex {
  windowStartIso: string
  fetchedAtIso: string
  inspectedCamis: Set<string>
  criticalCounts: Map<string, number>
}

export interface RiskCheckerQuery {
  borough: string
  neighborhood: string
  cuisine: string
  hours: HoursFilter
  risk: RiskFilter
  page: number
  limit: number
}

export interface RiskCheckerSourceRow {
  slug: string
  name: string
  neighborhood: string | null
  borough: string | null
  type: string | null
  working_hours: string | null
  inspection_grade: string | null
  inspection_camis: string | null
  officialGrade: string | null
  gradeLabel: string
  inspectionDateLabel: string | null
}

export interface RiskCheckerResultRow {
  slug: string
  name: string
  listingPath: string
  neighborhood: string | null
  borough: string | null
  cuisine: string | null
  gradeLabel: string
  officialGrade: string | null
  inspectionDateLabel: string | null
  criticalCount24m: number | null
  criticalBucket: CriticalBucket
  hoursLabel: string
}

const BOROUGH_NAMES = new Set(Object.values(BOROUGH_MAP))
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isHoursFilter(value: string | null | undefined): value is HoursFilter {
  return HOURS_FILTERS.includes((value ?? "") as HoursFilter)
}

export function isRiskFilter(value: string | null | undefined): value is RiskFilter {
  return RISK_FILTERS.includes((value ?? "") as RiskFilter)
}

export function parseRiskCheckerQuery(input: {
  borough?: string | null
  neighborhood?: string | null
  cuisine?: string | null
  hours?: string | null
  risk?: string | null
  page?: string | null
  limit?: string | null
}): RiskCheckerQuery {
  const boroughRaw = (input.borough ?? "").trim()
  const borough = BOROUGH_NAMES.has(boroughRaw) ? boroughRaw : ""
  const neighborhood = (input.neighborhood ?? "").trim().slice(0, 80)
  const cuisine = (input.cuisine ?? "").trim().slice(0, 80)
  const hours = isHoursFilter(input.hours) ? input.hours : "any"
  const risk = isRiskFilter(input.risk) ? input.risk : "all"
  const page = Math.max(1, Number.parseInt(input.page ?? "1", 10) || 1)
  const requested = Number.parseInt(input.limit ?? String(RISK_CHECKER_PAGE_SIZE), 10) || RISK_CHECKER_PAGE_SIZE
  const limit = Math.min(RISK_CHECKER_MAX_PAGE_SIZE, Math.max(1, requested))
  return { borough, neighborhood, cuisine, hours, risk, page, limit }
}

export function windowStartIso(now: Date = new Date()): string {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - CRITICAL_WINDOW_MONTHS, now.getUTCDate()))
  return start.toISOString().slice(0, 10)
}

function formatClock(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24
  const min = minutes % 60
  const period = h24 >= 12 ? "PM" : "AM"
  const h12 = h24 % 12 || 12
  return `${h12}:${String(min).padStart(2, "0")} ${period}`
}

function dayOpenAtCutoff(ranges: string[] | undefined, cutoffMinutes: number): number | "24h" | null {
  if (!ranges || ranges.length === 0) return null
  let earliest: number | null = null
  let allDay = false
  let parsed = false
  for (const range of ranges) {
    for (const piece of range.split(",")) {
      const span = parseHoursPiece(piece)
      if (!span) continue
      parsed = true
      if (span.open === "24h") {
        allDay = true
        continue
      }
      if (span.open <= cutoffMinutes && span.close > cutoffMinutes) {
        if (earliest === null || span.open < earliest) earliest = span.open
      }
    }
  }
  if (allDay) return "24h"
  if (!parsed || earliest === null) return null
  return earliest
}

/** True when stored hours show the listing open at cutoff on every weekday. */
export function openByCutoff(raw: string | null | undefined, cutoffMinutes: number): boolean {
  const byDay = parseWorkingHoursMap(raw)
  if (!byDay) return false
  for (const day of WEEKDAYS) {
    if (dayOpenAtCutoff(byDay.get(day.toLowerCase()), cutoffMinutes) === null) return false
  }
  return true
}

export function matchesHoursFilter(raw: string | null | undefined, hours: HoursFilter): boolean {
  if (hours === "any") return true
  if (hours === "open_by_8") return openByCutoff(raw, 8 * 60)
  if (hours === "open_by_9") return openByCutoff(raw, 9 * 60)
  return lateCloseLabel(raw) != null
}

function lateCloseLabel(raw: string | null | undefined): string | null {
  const byDay = parseWorkingHoursMap(raw)
  if (!byDay) return null
  let latest: number | null = null
  for (const day of WEEK_DAYS) {
    const ranges = byDay.get(day.toLowerCase())
    if (!ranges) continue
    for (const range of ranges) {
      for (const piece of range.split(",")) {
        const span = parseHoursPiece(piece)
        if (!span) continue
        if (span.open === "24h") return "Open 24 hours"
        if (span.close > 22 * 60 && (latest === null || span.close > latest)) {
          latest = span.close
        }
      }
    }
  }
  if (latest === null) return null
  return formatClock(latest)
}

export function hoursLabel(raw: string | null | undefined): string {
  if (!raw) return "Hours not on file"
  const byDay = parseWorkingHoursMap(raw)
  if (!byDay) return "Hours not on file"
  const openings: Array<number | "24h"> = []
  for (const day of WEEKDAYS) {
    const open = dayOpenAtCutoff(byDay.get(day.toLowerCase()), 9 * 60)
    if (open !== null) openings.push(open)
  }
  const late = lateCloseLabel(raw)
  const parts: string[] = []
  if (openings.length === WEEKDAYS.length) {
    if (openings.every((open) => open === "24h")) parts.push("Open 24 hours")
    else {
      const clocks = openings.flatMap((open) => (open === "24h" ? [] : [open]))
      const earliest = Math.min(...clocks)
      parts.push(`Weekdays open by ${formatClock(earliest)}`)
    }
  }
  if (late) parts.push(late === "Open 24 hours" ? "Open 24 hours" : `Open past 10:00 PM, last close ${late}`)
  if (parts.length === 0) return "Hours on file"
  return [...new Set(parts)].join(". ")
}

export function cuisineLabel(type: string | null | undefined): string | null {
  const trimmed = type?.trim() ?? ""
  return trimmed ? trimmed : null
}

export function criticalBucketForCamis(
  camis: string | null | undefined,
  index: Pick<CriticalIndex, "inspectedCamis" | "criticalCounts"> | null
): { bucket: CriticalBucket; count: number | null } {
  const id = camis?.trim() ?? ""
  if (!index || !/^\d{1,12}$/.test(id)) return { bucket: "not_on_file", count: null }
  if (!index.inspectedCamis.has(id)) return { bucket: "no_inspection", count: null }
  const count = index.criticalCounts.get(id) ?? 0
  if (count <= 0) return { bucket: "zero", count: 0 }
  return { bucket: "flagged", count }
}

export function matchesRiskFilter(
  row: Pick<RiskCheckerSourceRow, "officialGrade" | "inspection_camis">,
  risk: RiskFilter,
  index: Pick<CriticalIndex, "inspectedCamis" | "criticalCounts"> | null
): boolean {
  if (risk === "all") return true
  if (risk === "grade_a") return row.officialGrade === "A"
  const { bucket } = criticalBucketForCamis(row.inspection_camis, index)
  if (risk === "zero_critical_24m") return bucket === "zero"
  return bucket === "flagged"
}

export function matchesPlaceAndCuisine(
  row: Pick<RiskCheckerSourceRow, "borough" | "neighborhood" | "type">,
  query: Pick<RiskCheckerQuery, "borough" | "neighborhood" | "cuisine">
): boolean {
  if (query.borough && (row.borough ?? "") !== query.borough) return false
  if (query.neighborhood && (row.neighborhood ?? "") !== query.neighborhood) return false
  if (query.cuisine && (row.type ?? "").toLowerCase() !== query.cuisine.toLowerCase()) return false
  return true
}

export function presentRiskCheckerRow(
  row: RiskCheckerSourceRow,
  index: Pick<CriticalIndex, "inspectedCamis" | "criticalCounts"> | null
): RiskCheckerResultRow {
  const critical = criticalBucketForCamis(row.inspection_camis, index)
  return {
    slug: row.slug,
    name: row.name,
    listingPath: `/restaurants/${row.slug}`,
    neighborhood: row.neighborhood,
    borough: row.borough,
    cuisine: cuisineLabel(row.type),
    gradeLabel: row.gradeLabel,
    officialGrade: row.officialGrade,
    inspectionDateLabel: row.inspectionDateLabel,
    criticalCount24m: critical.count,
    criticalBucket: critical.bucket,
    hoursLabel: hoursLabel(row.working_hours),
  }
}

export function filterRiskCheckerRows(
  rows: RiskCheckerSourceRow[],
  query: RiskCheckerQuery,
  index: Pick<CriticalIndex, "inspectedCamis" | "criticalCounts"> | null
): RiskCheckerResultRow[] {
  return rows
    .filter((row) => matchesPlaceAndCuisine(row, query))
    .filter((row) => matchesHoursFilter(row.working_hours, query.hours))
    .filter((row) => matchesRiskFilter(row, query.risk, index))
    .map((row) => presentRiskCheckerRow(row, index))
    .sort((a, b) => a.name.localeCompare(b.name, "en") || a.slug.localeCompare(b.slug, "en"))
}

export function paginateRiskCheckerRows<T>(rows: T[], page: number, limit: number): {
  rows: T[]
  total: number
  page: number
  limit: number
  hasMore: boolean
} {
  const safeLimit = Math.min(RISK_CHECKER_MAX_PAGE_SIZE, Math.max(1, limit))
  const safePage = Math.max(1, page)
  const start = (safePage - 1) * safeLimit
  return {
    rows: rows.slice(start, start + safeLimit),
    total: rows.length,
    page: safePage,
    limit: safeLimit,
    hasMore: start + safeLimit < rows.length,
  }
}

export function sanitizeCompareSlugs(slugs: string[]): string[] {
  const seen = new Set<string>()
  const clean: string[] = []
  for (const raw of slugs) {
    const slug = raw.trim().toLowerCase()
    if (!SLUG_RE.test(slug) || seen.has(slug)) continue
    seen.add(slug)
    clean.push(slug)
    if (clean.length >= COMPARE_MAX_RESTAURANTS) break
  }
  return clean
}

/** Same query shape `/compare` already reads: `?restaurants=slug,slug`. */
export function compareHref(slugs: string[]): string | null {
  const clean = sanitizeCompareSlugs(slugs)
  if (clean.length < 2) return null
  return `/compare?${COMPARE_QUERY_PARAM}=${clean.join(",")}`
}

export function criticalCountLabel(bucket: CriticalBucket, count: number | null): string {
  if (bucket === "not_on_file") return "Not on file"
  if (bucket === "no_inspection") return "No inspection in the last 24 months"
  if (count == null) return "Not on file"
  return String(count)
}
