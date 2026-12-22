import { cache } from "react"
import batch from "../../data/published-batch-2026-12-22.json"
import { DIET_CONFIG } from "@/config/dietary-tags"
import { isCtrTestPath } from "@/lib/page-freshness"
import { boroughToSlug, neighborhoodToSlug, parseDietaryTags, spokenBorough } from "@/lib/utils"

export const PILOT_BATCH_DATE = "2026-12-22"
export const PILOT_BATCH_SLUGS: readonly string[] = batch.slugs

export const PILOT_LINKS_HEADING_FALLBACK = "Newly added Grade A restaurants"

export interface PilotListing {
  slug: string
  name: string
  borough: string | null
  neighborhood: string | null
  dietary_tags: string | null
  inspection_grade: string | null
  inspection_score: number | null
}

export interface PilotHubScope {
  path: string
  borough?: string | null
  neighborhood?: string | null
  dietTag?: string | null
  citywide?: boolean
}

const PILOT_SLUG_SET = new Set(PILOT_BATCH_SLUGS)

export function isPilotBatchSlug(slug: string): boolean {
  return PILOT_SLUG_SET.has(slug)
}

/** Frozen CTR paths never render the new block, including the Manhattan borough hub. */
export function pilotLinksAllowedOnPath(path: string): boolean {
  if (!path) return false
  if (isCtrTestPath(path)) return false
  if (path === "/nyc/manhattan/healthy-restaurants") return false
  return true
}

export function listingMatchesPilotHub(listing: PilotListing, scope: PilotHubScope): boolean {
  if (!isPilotBatchSlug(listing.slug)) return false
  if (scope.dietTag) {
    return parseDietaryTags(listing.dietary_tags).includes(scope.dietTag)
  }
  if (scope.neighborhood && scope.borough) {
    return listing.borough === scope.borough && listing.neighborhood === scope.neighborhood
  }
  if (scope.borough) {
    return listing.borough === scope.borough
  }
  return Boolean(scope.citywide)
}

export function selectPilotListings(listings: PilotListing[], scope: PilotHubScope): PilotListing[] {
  if (!pilotLinksAllowedOnPath(scope.path)) return []
  return listings
    .filter((listing) => listingMatchesPilotHub(listing, scope))
    .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug))
}

export function pilotHubHeading(scope: PilotHubScope): string {
  if (scope.dietTag) {
    const label = DIET_CONFIG[scope.dietTag]?.label ?? scope.dietTag
    return `Newly added ${label.toLowerCase()} Grade A restaurants`
  }
  if (scope.neighborhood) {
    return `Newly added Grade A restaurants in ${scope.neighborhood}`
  }
  if (scope.borough) {
    return `Newly added Grade A restaurants in ${spokenBorough(scope.borough)}`
  }
  return PILOT_LINKS_HEADING_FALLBACK
}

export function pilotHubIntro(scope: PilotHubScope, count: number): string {
  const noun = count === 1 ? "listing" : "listings"
  const place = scope.neighborhood
    ? scope.neighborhood
    : scope.borough
      ? spokenBorough(scope.borough)
      : scope.dietTag
        ? `${(DIET_CONFIG[scope.dietTag]?.label ?? scope.dietTag).toLowerCase()} restaurants`
        : "New York City"
  return `${count.toLocaleString("en-US")} Grade A ${noun} in ${place} joined the directory on 22 December 2026. Each listing holds a matched NYC DOHMH Grade A.`
}

export function pilotListingAnchor(listing: PilotListing): string {
  const where = listing.neighborhood || listing.borough
  return where ? `${listing.name} in ${where}` : listing.name
}

export function neighborhoodHubPath(borough: string, neighborhood: string): string {
  return `/nyc/${boroughToSlug(borough)}/${neighborhoodToSlug(neighborhood)}/healthy-restaurants`
}

export function boroughHubPath(borough: string): string {
  return `/nyc/${boroughToSlug(borough)}/healthy-restaurants`
}

export function dietHubPath(tag: string): string {
  return `/healthy-restaurants/${tag}`
}

/**
 * Non-frozen hubs that should emit a contextual link to this pilot listing.
 * Manhattan's borough healthy-restaurants hub is frozen, so Manhattan rows
 * use the neighborhood hub, matching diet hubs, and the citywide Grade A list.
 */
export function plannedPilotSourcePaths(
  listing: PilotListing,
  builtNeighborhoodHubs: Set<string>
): string[] {
  const paths: string[] = []
  if (listing.borough && listing.borough !== "Manhattan") {
    paths.push(boroughHubPath(listing.borough))
  }
  if (listing.borough && listing.neighborhood) {
    const key = `${boroughToSlug(listing.borough)}/${neighborhoodToSlug(listing.neighborhood)}`
    if (builtNeighborhoodHubs.has(key)) {
      paths.push(neighborhoodHubPath(listing.borough, listing.neighborhood))
    }
  }
  for (const tag of parseDietaryTags(listing.dietary_tags)) {
    if (DIET_CONFIG[tag]) paths.push(dietHubPath(tag))
  }
  paths.push("/healthy-restaurants/grade-a")
  if (listing.borough === "Manhattan") {
    paths.push("/nyc/manhattan/grade-a-restaurants")
  }
  return [...new Set(paths)].filter((path) => pilotLinksAllowedOnPath(path))
}

export const loadPilotListings = cache(async function loadPilotListings(): Promise<PilotListing[]> {
  const { prisma } = await import("@/lib/db")
  const rows = await prisma.restaurant.findMany({
    where: {
      slug: { in: [...PILOT_BATCH_SLUGS] },
      is_published: true,
      business_status: "OPERATIONAL",
    },
    select: {
      slug: true,
      name: true,
      borough: true,
      neighborhood: true,
      dietary_tags: true,
      inspection_grade: true,
      inspection_score: true,
    },
  })
  return rows
})
