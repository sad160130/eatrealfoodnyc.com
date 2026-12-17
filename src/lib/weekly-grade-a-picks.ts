/**
 * "Weekly NYC Grade A Picks" on search landing pages.
 * The confirm flow is unchanged. Placement is stored on source_path because
 * newsletter_subscribers has that column and no separate source or ref column.
 * CTR test pages stay without this block until the 27 December 2026 read.
 */

export const WEEKLY_PICKS_HEADLINE = "Weekly NYC Grade A Picks"

export const WEEKLY_PICKS_LINE =
  "Every week: new Grade A inspections, new listings, and one neighborhood guide. Free. Unsubscribe anytime."

export const WEEKLY_PICKS_BUTTON = "Get the picks"

export const WEEKLY_PICKS_PLACEMENTS = ["home", "restaurant", "neighborhood"] as const

export type WeeklyPicksPlacement = (typeof WEEKLY_PICKS_PLACEMENTS)[number]

/**
 * Slugs from docs/ctr-change-log-2026-12-13.md and docs/ctr-change-log-2026-12-15.md.
 * Restaurant rows use the listing slug. Guide rows use the guide slug.
 */
export const WEEKLY_PICKS_EXCLUDED_SLUGS = [
  "annapurna-bhavan",
  "charcoal-grill-modern-buffet",
  "tonys-di-napoli",
  "bonys-fidi-deli",
  "boon-dee-moo-ka-ta-thai-bbq",
  "overthrow-hospitality",
  "akino",
  "nomad",
  "astro",
  "nyc-health-grades-explained",
  "healthy-breakfast-nyc",
] as const

const EXCLUDED = new Set<string>(WEEKLY_PICKS_EXCLUDED_SLUGS)

export function weeklyPicksExcluded(slug: string | null | undefined): boolean {
  if (!slug) return false
  return EXCLUDED.has(slug)
}

const SOURCE_ORIGIN = "https://www.eatrealfoodnyc.com"

/**
 * newsletter_subscribers.source_path is the source column. A query param
 * records the block that submitted the form without a new column.
 */
export function withWeeklyPicksSource(sourcePath: string, placement: WeeklyPicksPlacement): string {
  if (!sourcePath.startsWith("/") || sourcePath.startsWith("//") || sourcePath.includes("://") || /\s/.test(sourcePath)) {
    return sourcePath
  }
  let url: URL
  try {
    url = new URL(sourcePath, SOURCE_ORIGIN)
  } catch {
    return sourcePath
  }
  if (url.origin !== SOURCE_ORIGIN) return sourcePath
  url.searchParams.set("source", placement)
  const recorded = `${url.pathname}${url.search}`
  if (recorded.length > 200) return url.pathname
  return recorded
}
