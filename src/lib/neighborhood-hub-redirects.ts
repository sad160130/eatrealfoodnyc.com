import { impression404Redirects } from "./impression-404-redirects"
import { boroughToSlug, neighborhoodToSlug } from "./utils"

/**
 * Neighborhood hub URLs that 301 to another live page. Sitemap generation,
 * borough-hub link lists, and the HTML site index all skip these paths so a
 * redirecting hub is never submitted or linked as if it returned 200.
 *
 * Fordham has no built hub. The Bronx hub is the live parent page.
 */
export const CONFIG_NEIGHBORHOOD_HUB_REDIRECTS = [
  {
    source: "/nyc/bronx/fordham/healthy-restaurants",
    destination: "/nyc/bronx/healthy-restaurants",
    statusCode: 301 as const,
  },
] as const

const HUB_PATH = /^\/nyc\/[^/]+\/[^/]+\/healthy-restaurants$/

export function neighborhoodHubPath(borough: string, neighborhood: string): string {
  return `/nyc/${boroughToSlug(borough)}/${neighborhoodToSlug(neighborhood)}/healthy-restaurants`
}

export function redirectedNeighborhoodHubPaths(): Set<string> {
  const paths = new Set<string>(CONFIG_NEIGHBORHOOD_HUB_REDIRECTS.map((row) => row.source))
  for (const row of impression404Redirects()) {
    if (HUB_PATH.test(row.source)) paths.add(row.source)
  }
  return paths
}

export function isRedirectedNeighborhoodHubPath(path: string): boolean {
  return redirectedNeighborhoodHubPaths().has(path)
}

export function isRedirectedNeighborhoodHub(borough: string, neighborhood: string): boolean {
  return isRedirectedNeighborhoodHubPath(neighborhoodHubPath(borough, neighborhood))
}
