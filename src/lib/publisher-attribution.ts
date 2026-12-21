import { isCtrTestPath } from "@/lib/page-freshness"

/**
 * Hubs that currently lack visible publisher attribution.
 * Shared templates must keep Manhattan and every CTR test path unchanged.
 */
export const PUBLISHER_ATTRIBUTION_PATHS = [
  "/",
  "/healthy-restaurants/low-calorie",
  "/healthy-restaurants/halal",
  "/nyc/staten-island/healthy-restaurants",
  "/nyc/queens/healthy-restaurants",
  "/nyc/brooklyn/healthy-restaurants",
  "/nyc/manhattan/soho/restaurants",
] as const

const ALLOWED = new Set<string>(PUBLISHER_ATTRIBUTION_PATHS)

export function showsPublisherAttribution(path: string): boolean {
  if (isCtrTestPath(path)) return false
  return ALLOWED.has(path)
}
