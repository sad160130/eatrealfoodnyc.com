import { isRedirectedNeighborhoodHubPath } from "./neighborhood-hub-redirects"
import { boroughToSlug, neighborhoodToSlug } from "./utils"

// NOTE: `./db` is deliberately NOT imported at module scope. internal-links.ts
// imports hasBuiltHub() from here, and several scripts ES-import
// internal-links.ts — ES imports hoist above their dotenv.config() calls, so a
// top-level `import { prisma } from "./db"` would instantiate the Prisma client
// (which reads DATABASE_URL at module-evaluation time) before the env files are
// loaded, breaking every such script with ECONNREFUSED. The client is pulled in
// lazily inside loadHubList() instead, keeping this module import-side-effect-free.

/**
 * The minimum number of published, operational restaurants a neighbourhood
 * must have before its hub page is built.
 *
 * SINGLE SOURCE OF TRUTH. Consumed by:
 *   - generateStaticParams  (nyc/[borough]/[neighborhood]/healthy-restaurants)
 *   - the runtime notFound() guard on that same route
 *   - sitemap.ts
 *   - api/neighborhood-stats/route.ts
 *   - scripts/pull-best-rated-restaurants.ts
 *   - every internal-link emitter, via getBuiltNeighborhoodHubs()
 *
 * A hub that 301s elsewhere is also excluded, even if it clears the count.
 * See neighborhood-hub-redirects.ts.
 *
 * NOTE: pull-health-grade-report.ts uses a separate >= 10 threshold for
 * statistical significance. That is deliberately independent of this value.
 */
export const NEIGHBORHOOD_HUB_MIN_RESTAURANTS = 3

/** Key format shared by producer and consumers: "borough-slug/neighborhood-slug". */
export function hubKey(borough: string, neighborhood: string): string {
  return `${boroughToSlug(borough)}/${neighborhoodToSlug(neighborhood)}`
}

export interface BuiltNeighborhoodHub {
  borough: string
  neighborhood: string
  key: string
  path: string
}

async function loadHubList(): Promise<BuiltNeighborhoodHub[]> {
  // Lazy, see the note at the top of this file.
  const { prisma } = await import("./db")

  const rows = await prisma.restaurant.groupBy({
    by: ["borough", "neighborhood"],
    where: {
      business_status: "OPERATIONAL",
      is_published: true,
      borough: { not: null },
      neighborhood: { not: null },
    },
    // `_count: { id: true }` is intentionally NOT selected. Prisma does not
    // require an aggregation to be selected in order to filter on it in
    // `having`. sitemap.ts runs this exact filter without the selection
    // and returns the same rows that generateStaticParams builds pages for.
    having: { id: { _count: { gte: NEIGHBORHOOD_HUB_MIN_RESTAURANTS } } },
  })

  return rows
    .filter((r) => r.borough && r.neighborhood)
    .map((r) => {
      const key = hubKey(r.borough!, r.neighborhood!)
      return { borough: r.borough!, neighborhood: r.neighborhood!, key, path: `/nyc/${key}/healthy-restaurants` }
    })
    .filter((hub) => !isRedirectedNeighborhoodHubPath(hub.path))
    .sort((a, b) => a.borough.localeCompare(b.borough) || a.neighborhood.localeCompare(b.neighborhood))
}

/**
 * Module-level promise singleton. The build prerenders ~2,001 restaurant pages
 * and 103 hubs; without memoisation each would fire an identical groupBy.
 * Caching the PROMISE (not the resolved value) also collapses concurrent
 * callers during parallel prerendering into one in-flight query. A rejection
 * clears the slot so a connection error is not sticky for the process life.
 *
 * Scope is the Node process, so a `next build` using N workers issues N
 * queries total (last build reported 3 workers => 3 queries).
 *
 * Staleness: the Set is frozen for the process lifetime. Hub membership only
 * changes on the weekly publish, which triggers a full rebuild, so the window
 * is immaterial. Chosen over unstable_cache (deprecated in Next 16) and React
 * cache() (per-render scope, would not dedupe across prerenders).
 */
let hubListPromise: Promise<BuiltNeighborhoodHub[]> | null = null
let hubSetPromise: Promise<Set<string>> | null = null

/** Every built hub with its display names and path, sorted by borough then name. */
export function getBuiltNeighborhoodHubList(): Promise<BuiltNeighborhoodHub[]> {
  if (!hubListPromise) {
    hubListPromise = loadHubList().then(
      (value) => value,
      (error: unknown) => {
        hubListPromise = null
        throw error
      }
    )
  }
  return hubListPromise
}

export function getBuiltNeighborhoodHubs(): Promise<Set<string>> {
  if (!hubSetPromise) {
    hubSetPromise = getBuiltNeighborhoodHubList().then(
      (list) => new Set(list.map((hub) => hub.key)),
      (error: unknown) => {
        hubSetPromise = null
        throw error
      }
    )
  }
  return hubSetPromise
}

/** Convenience predicate for call sites holding a resolved Set. */
export function hasBuiltHub(
  validHubs: Set<string>,
  borough: string | null,
  neighborhood: string | null
): boolean {
  if (!borough || !neighborhood) return false
  return validHubs.has(hubKey(borough, neighborhood))
}
