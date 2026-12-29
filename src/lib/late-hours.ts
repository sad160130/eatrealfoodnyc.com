import { BOROUGH_MAP } from "@/config/boroughs"
import { parsePiece } from "@/lib/breakfast-hours"
import { boroughToSlug } from "@/lib/utils"
import { formatLongDate, latestInspectionDate } from "@/lib/inspection-dates"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { currentInspectionStatus } from "@/lib/current-inspection-status"

/**
 * A published listing is open past 10pm when stored hours on at least one
 * day, Monday through Sunday, are still open after 22:00. "Open 24 hours"
 * counts. A range counts when its parsed close is later than 10:00 PM,
 * including a close after midnight ("11AM-2AM", "11-1AM"). A close at
 * exactly 10:00 PM does not. A missing day, "Closed", or an unparseable
 * range does not count for that day.
 *
 * Parsing is `parsePiece` from the breakfast-hours module: the same
 * Google-style meridiem rule the "open by 8 AM" guide uses.
 */

export const LATE_AFTER_MINUTES = 22 * 60
export const LATE_LIST_LIMIT = 10
export const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const

export const LATE_HOURS_RULE =
  "Open past 10pm means the stored hours on at least one day of the week close after 10:00 PM, stay open past midnight, or say open 24 hours. A close at exactly 10:00 PM does not count."

const BOROUGH_NAMES = Object.values(BOROUGH_MAP)

export interface LateSourceRow {
  name: string
  slug: string
  borough: string | null
  neighborhood: string | null
  rating: number | null
  reviews: number | null
  inspection_grade: string | null
  inspection_date: string | null
  inspection_score?: number | null
  inspection_camis?: string | null
  inspection_attribution?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  address?: string | null
  working_hours: string | null
}

export interface LateClosing {
  label: string
  detail: string
}

export interface LateSpot {
  slug: string
  name: string
  borough: string
  neighborhood: string | null
  rating: number | null
  reviews: number | null
  closeLabel: string
  closeDetail: string
  inspectionDateLabel: string
}

export interface LateBorough {
  borough: string
  href: string
  openLate: number
  gradeA: number
  shown: LateSpot[]
}

export interface LateNightGuideData {
  openLate: number
  gradeA: number
  boroughs: LateBorough[]
  unassignedOpenLate: number
  unassignedGradeA: number
  listed: LateSpot[]
}

type DayClose = { day: (typeof WEEK_DAYS)[number]; close: number | "24h" }

function formatClose(minutes: number): string {
  const normalized = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60)
  const h24 = Math.floor(normalized / 60)
  const min = normalized % 60
  const period = h24 >= 12 ? "PM" : "AM"
  const h12 = h24 % 12 || 12
  return `${h12}:${String(min).padStart(2, "0")} ${period}`
}

function spanOpenPastTen(span: { open: number | "24h"; close: number }): boolean {
  if (span.open === "24h") return true
  return span.close > LATE_AFTER_MINUTES
}

function dayClose(ranges: string[] | undefined): number | "24h" | null {
  if (!ranges || ranges.length === 0) return null
  let latest: number | "24h" | null = null
  for (const range of ranges) {
    for (const piece of range.split(",")) {
      const span = parsePiece(piece)
      if (!span || !spanOpenPastTen(span)) continue
      if (span.open === "24h") {
        latest = "24h"
        continue
      }
      if (latest === "24h") continue
      if (latest === null || span.close > latest) latest = span.close
    }
  }
  return latest
}

/** Null when the listing is not open past 10pm on any stored day. */
export function lateClosing(raw: string | null | undefined): LateClosing | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
  const byDay = new Map<string, string[]>()
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue
    byDay.set(key.toLowerCase(), value.map((item) => String(item)))
  }
  const days: DayClose[] = []
  for (const day of WEEK_DAYS) {
    const close = dayClose(byDay.get(day.toLowerCase()))
    if (close === null) continue
    days.push({ day, close })
  }
  if (days.length === 0) return null
  const detail = days
    .map((day) => `${day.day} ${day.close === "24h" ? "Open 24 hours" : formatClose(day.close)}`)
    .join(", ")
  if (days.some((day) => day.close === "24h")) return { label: "Open 24 hours", detail }
  const latest = Math.max(...days.map((day) => day.close as number))
  return { label: formatClose(latest), detail }
}

function isGradeA(row: LateSourceRow): boolean {
  return isCurrentGradeA(row)
}

function compareSpots(a: LateSourceRow, b: LateSourceRow): number {
  const rating = (b.rating ?? -1) - (a.rating ?? -1)
  if (rating !== 0) return rating
  const reviews = (b.reviews ?? 0) - (a.reviews ?? 0)
  if (reviews !== 0) return reviews
  return a.name.localeCompare(b.name, "en")
}

function toSpot(row: LateSourceRow, closing: LateClosing): LateSpot {
  const current = currentInspectionStatus(row)
  const parsed = current.date ?? (row.inspection_date ? latestInspectionDate([row.inspection_date]) : null)
  return {
    slug: row.slug,
    name: row.name,
    borough: row.borough ?? "",
    neighborhood: row.neighborhood,
    rating: row.rating,
    reviews: row.reviews,
    closeLabel: closing.label,
    closeDetail: closing.detail,
    inspectionDateLabel: parsed ? formatLongDate(parsed) : "Date not on file",
  }
}

/**
 * Rows must already be published and operational. Hours and grades are
 * read from the stored listing. Nothing here is a hardcoded count.
 */
export function buildLateNightGuideData(rows: LateSourceRow[]): LateNightGuideData {
  const late: Array<{ row: LateSourceRow; closing: LateClosing }> = []
  for (const row of rows) {
    const closing = lateClosing(row.working_hours)
    if (closing) late.push({ row, closing })
  }

  const known = new Set<string>(BOROUGH_NAMES)
  const buckets = new Map<string, Array<{ row: LateSourceRow; closing: LateClosing }>>()
  for (const name of BOROUGH_NAMES) buckets.set(name, [])
  let unassignedOpenLate = 0
  let unassignedGradeA = 0

  for (const item of late) {
    const borough = item.row.borough && known.has(item.row.borough) ? item.row.borough : null
    if (!borough) {
      unassignedOpenLate += 1
      if (isGradeA(item.row)) unassignedGradeA += 1
      continue
    }
    buckets.get(borough)!.push(item)
  }

  const boroughs: LateBorough[] = BOROUGH_NAMES.map((borough) => {
    const items = buckets.get(borough) ?? []
    const gradeAItems = items
      .filter((item) => isGradeA(item.row))
      .sort((a, b) => compareSpots(a.row, b.row))
    return {
      borough,
      href: `/nyc/${boroughToSlug(borough)}/healthy-restaurants`,
      openLate: items.length,
      gradeA: gradeAItems.length,
      shown: gradeAItems.slice(0, LATE_LIST_LIMIT).map((item) => toSpot(item.row, item.closing)),
    }
  })

  return {
    openLate: late.length,
    gradeA: late.filter((item) => isGradeA(item.row)).length,
    boroughs,
    unassignedOpenLate,
    unassignedGradeA,
    listed: boroughs.flatMap((borough) => borough.shown),
  }
}
