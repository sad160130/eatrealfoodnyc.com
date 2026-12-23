import { parseInspectionDate } from "@/lib/inspection-dates"
import { latestStamp, listingStamp } from "@/lib/listing-stamp"

/**
 * Explicit editorial dates for neighborhood Grade A pages.
 * Add a date only when that neighborhood has custom copy a reader can see.
 * A later data pull that does not change the rendered listings or this copy
 * leaves the page date where it is. These are not build-clock dates.
 *
 * Williamsburg: the city-file section on
 * /nyc/brooklyn/williamsburg/grade-a-restaurants, clarified December 4, 2026
 * so the published-listing count, the November 27 BK72+BK73 extract, and the
 * November 30 graphic (which adds East Williamsburg) stay separate.
 *
 * Upper East Side: the answer-first Grade A block and comparison table on
 * /nyc/manhattan/upper-east-side/grade-a-restaurants, added December 23, 2026.
 */
const NEIGHBORHOOD_GRADE_A_CONTENT_UPDATED: Record<string, string> = {
  "Brooklyn|Williamsburg": "2026-12-04",
  "Manhattan|Upper East Side": "2026-12-23",
}

function contentKey(borough: string, neighborhood: string): string {
  return `${borough}|${neighborhood}`
}

/** Calendar day of custom copy on this neighborhood Grade A page, or null. */
export function neighborhoodGradeAContentUpdatedIso(borough: string, neighborhood: string): string | null {
  return NEIGHBORHOOD_GRADE_A_CONTENT_UPDATED[contentKey(borough, neighborhood)] ?? null
}

function contentUpdated(borough: string, neighborhood: string): Date | undefined {
  const iso = neighborhoodGradeAContentUpdatedIso(borough, neighborhood)
  return iso ? parseInspectionDate(iso) ?? undefined : undefined
}

/**
 * Sitemap and JSON-LD stamp for one neighborhood Grade A page.
 * The day is the later of the rendered listings' record dates and any
 * explicit editorial date for that neighborhood.
 */
export function neighborhoodGradeALastMod(
  borough: string,
  neighborhood: string,
  listingDates: Array<Date | undefined>
): Date | undefined {
  return latestStamp([...listingDates, contentUpdated(borough, neighborhood)])
}

/** Same day as `neighborhoodGradeALastMod`, from the rows the page renders. */
export function neighborhoodGradeAPageUpdated(
  rows: Array<{ inspection_date?: string | null; updated_at?: Date | string | null }>,
  borough: string,
  neighborhood: string
): Date | null {
  return neighborhoodGradeALastMod(borough, neighborhood, rows.map((row) => listingStamp(row))) ?? null
}
