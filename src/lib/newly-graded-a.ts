import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { addCalendarDays, nycCalendarDay } from "@/lib/restaurant-closures"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"

export const NEWLY_GRADED_A_MIN_THIS_WEEK = 5
export const NEWLY_GRADED_A_LIMIT = 8
export const NEWLY_GRADED_A_WINDOW_DAYS = 7

export interface NewlyGradedASource {
  slug: string
  name: string
  neighborhood?: string | null
  borough?: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  is_published?: boolean | null
}

export interface NewlyGradedAListing {
  slug: string
  name: string
  neighborhood: string | null
  borough: string | null
  score: number | null
  inspectionDateIso: string
  inspectionDateLabel: string
}

export interface NewlyGradedASelection {
  mode: "this-week" | "recent"
  heading: string
  note: string
  listings: NewlyGradedAListing[]
}

function listingFromRow(row: NewlyGradedASource): NewlyGradedAListing | null {
  if (row.is_published === false) return null
  if (!isCurrentGradeA(row)) return null
  const parsed = parseInspectionDate(row.inspection_date)
  if (!parsed) return null
  return {
    slug: row.slug,
    name: row.name,
    neighborhood: row.neighborhood ?? null,
    borough: row.borough ?? null,
    score: row.inspection_score ?? null,
    inspectionDateIso: parsed.toISOString().slice(0, 10),
    inspectionDateLabel: formatLongDate(parsed),
  }
}

function byNewestDate(a: NewlyGradedAListing, b: NewlyGradedAListing): number {
  if (a.inspectionDateIso === b.inspectionDateIso) return a.name.localeCompare(b.name, "en")
  return a.inspectionDateIso < b.inspectionDateIso ? 1 : -1
}

/**
 * Published current Grade A rows with the newest stored inspection dates.
 * When fewer than 5 fall inside the last 7 NYC calendar days, the list is
 * the most recent verified Grade A inspections, labeled with exact dates.
 */
export function selectNewlyGradedA(
  rows: NewlyGradedASource[],
  now: Date = new Date(),
  options: { minThisWeek?: number; limit?: number } = {}
): NewlyGradedASelection {
  const minThisWeek = options.minThisWeek ?? NEWLY_GRADED_A_MIN_THIS_WEEK
  const limit = options.limit ?? NEWLY_GRADED_A_LIMIT
  const today = nycCalendarDay(now)
  const windowStart = addCalendarDays(today, -(NEWLY_GRADED_A_WINDOW_DAYS - 1))
  const dated = rows
    .map(listingFromRow)
    .filter((row): row is NewlyGradedAListing => row != null)
    .sort(byNewestDate)
  const thisWeek = dated.filter(
    (row) => row.inspectionDateIso >= windowStart && row.inspectionDateIso <= today
  )

  if (thisWeek.length >= minThisWeek) {
    return {
      mode: "this-week",
      heading: "Newly graded A this week",
      note: `Published listings whose current NYC DOHMH grade is A and whose inspection date falls in the last ${NEWLY_GRADED_A_WINDOW_DAYS} calendar days. Each row shows the exact inspection date.`,
      listings: thisWeek.slice(0, limit),
    }
  }

  return {
    mode: "recent",
    heading: "Most recent Grade A inspections",
    note: `Fewer than ${minThisWeek} published Grade A listings have an inspection date in the last ${NEWLY_GRADED_A_WINDOW_DAYS} calendar days. These are the most recent verified Grade A inspections on file, each with its exact inspection date.`,
    listings: dated.slice(0, limit),
  }
}
