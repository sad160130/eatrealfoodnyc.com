/**
 * Four CTR test pages whose displayed grade or count would change under
 * latest-inspection-wins. They keep production behavior through 10 January
 * 2027 in America/New_York, then switch on FROZEN_UNTIL.
 */
export const FROZEN_UNTIL = "2027-01-11"

export const FROZEN_OUTPUT_PATHS = [
  "/restaurants/charcoal-grill-modern-buffet",
  "/guides/nyc-health-grades-explained",
  "/guides/healthy-breakfast-nyc",
  "/nyc/manhattan/healthy-restaurants",
] as const

export const FROZEN_CHARCOAL_SLUG = "charcoal-grill-modern-buffet"
export const FROZEN_CHARCOAL_CAMIS = "50179428"

/** Production figures on 29 December 2026, used by the freeze test. */
export const FROZEN_PRODUCTION_TODAY = {
  charcoalTitle: "Charcoal Grill & Modern Buffet Reviews & Health Grade C",
  charcoalGrade: "C",
  charcoalScore: 41,
  charcoalInspectedOn: "Aug 17, 2026",
  healthGradesGradeA: 1527,
  healthGradesPublished: 2362,
  breakfastGradeA: 321,
  manhattanGradeA: 762,
  manhattanListed: 1170,
} as const

export function americaNewYorkDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

/** True through 10 January 2027 in America/New_York. False from 11 January. */
export function frozenCtrOutputsActive(now: Date = new Date()): boolean {
  return americaNewYorkDay(now) < FROZEN_UNTIL
}

function normalizePath(path: string): string {
  const trimmed = path.trim()
  if (!trimmed) return ""
  return trimmed.endsWith("/") && trimmed !== "/" ? trimmed.slice(0, -1) : trimmed
}

export function frozenCtrOutputPath(path: string, now: Date = new Date()): boolean {
  if (!frozenCtrOutputsActive(now)) return false
  return (FROZEN_OUTPUT_PATHS as readonly string[]).includes(normalizePath(path))
}

export function frozenCtrListingSlug(slug: string | null | undefined, now: Date = new Date()): boolean {
  const id = slug?.trim() ?? ""
  if (!id) return false
  return frozenCtrOutputPath(`/restaurants/${id}`, now)
}

export function frozenCtrCamis(camis: string | null | undefined, now: Date = new Date()): boolean {
  if (!frozenCtrOutputsActive(now)) return false
  return (camis?.trim() ?? "") === FROZEN_CHARCOAL_CAMIS
}
