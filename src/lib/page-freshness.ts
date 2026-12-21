import { calendarDay, freshnessAgrees, laterDay } from "@/lib/content-date"
import { parseInspectionDate } from "@/lib/inspection-dates"
import { hubStamp } from "@/lib/hub-record"

/**
 * CTR tests still running. Do not change copy, dates, canonicals, or robots
 * on these paths before 2026-12-27.
 */
export const CTR_TEST_DEFERRED_UNTIL = "2026-12-27"

export const CTR_TEST_PATHS = [
  "/restaurants/annapurna-bhavan",
  "/restaurants/charcoal-grill-modern-buffet",
  "/restaurants/tonys-di-napoli",
  "/restaurants/bonys-fidi-deli",
  "/restaurants/boon-dee-moo-ka-ta-thai-bbq",
  "/restaurants/overthrow-hospitality",
  "/restaurants/akino",
  "/restaurants/nomad",
  "/restaurants/astro",
  "/guides/nyc-health-grades-explained",
  "/guides/healthy-breakfast-nyc",
  "/nyc/manhattan/healthy-restaurants",
] as const

/**
 * Editorial revision days for pages whose visible copy changed on that day.
 * A later listing inspection still wins. CTR test pages stay out of this map
 * until 2026-12-27. These are not build-clock dates.
 */
export const PAGE_CONTENT_UPDATED: Record<string, string> = {
  "/nyc/brooklyn/williamsburg/healthy-restaurants": "2026-12-21",
  "/nyc/manhattan/soho/restaurants": "2026-12-21",
  "/nyc/manhattan/hells-kitchen/restaurants": "2026-12-21",
  "/nyc/manhattan/gramercy-park/restaurants": "2026-12-21",
  "/nyc/manhattan/midtown/restaurants": "2026-12-21",
}

export const ENRICHED_NEIGHBORHOOD_RESTAURANT_PATHS = [
  "/nyc/manhattan/soho/restaurants",
  "/nyc/manhattan/hells-kitchen/restaurants",
  "/nyc/manhattan/gramercy-park/restaurants",
  "/nyc/manhattan/midtown/restaurants",
] as const

export function isEnrichedNeighborhoodRestaurantPath(path: string): boolean {
  return (ENRICHED_NEIGHBORHOOD_RESTAURANT_PATHS as readonly string[]).includes(path)
}

export function isCtrTestPath(path: string): boolean {
  return (CTR_TEST_PATHS as readonly string[]).includes(path)
}

/**
 * Sitemap lastmod and JSON-LD dateModified for one path.
 * The day is the later of the listing stamp and any editorial revision.
 * A missing editorial day returns the listing stamp unchanged.
 */
export function pageFreshnessDate(
  path: string,
  listingDate: Date | string | null | undefined
): Date | undefined {
  const editorial = PAGE_CONTENT_UPDATED[path]
  const day = laterDay(editorial ?? null, listingDate ?? null)
  if (!day) return undefined
  return parseInspectionDate(day) ?? undefined
}

/**
 * Diet+borough combo stamp. The page counts every published listing in the
 * combo, so the date is the newest listing stamp in that full set, not the
 * curated Top 48 cards.
 */
export function comboPageStamp(
  rows: Array<{ inspection_date?: string | null; updated_at?: Date | string | null }>
): Date | null {
  return hubStamp(rows)
}

/** Paths whose sitemap lastmod and JSON-LD dateModified disagree. */
export function freshnessMismatches(
  sitemapLastmod: Record<string, string | Date | null | undefined>,
  pageDateModified: Record<string, string | Date | null | undefined>
): Array<{ path: string; lastmod: string | null; dateModified: string | null }> {
  const paths = new Set([...Object.keys(sitemapLastmod), ...Object.keys(pageDateModified)])
  const mismatches: Array<{ path: string; lastmod: string | null; dateModified: string | null }> = []
  for (const path of [...paths].sort()) {
    const lastmod = sitemapLastmod[path]
    const dateModified = pageDateModified[path]
    if (lastmod == null && dateModified == null) continue
    if (!freshnessAgrees(lastmod, dateModified)) {
      mismatches.push({
        path,
        lastmod: calendarDay(lastmod),
        dateModified: calendarDay(dateModified),
      })
    }
  }
  return mismatches
}
