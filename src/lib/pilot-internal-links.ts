import { cache } from "react"
import batch from "../../data/published-batch-2026-12-22.json"
import unindexed from "../data/pilot-unindexed-2026-12-29.json"
import { DIET_CONFIG } from "@/config/dietary-tags"
import { isCtrTestPath } from "@/lib/page-freshness"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { boroughToSlug, neighborhoodToSlug, parseDietaryTags, spokenBorough } from "@/lib/utils"

export const PILOT_BATCH_DATE = "2026-12-22"
export const PILOT_BATCH_SLUGS: readonly string[] = batch.slugs
export const UNINDEXED_PILOT_SLUGS: readonly string[] = unindexed.slugs
export const UNINDEXED_PILOT_COUNT = unindexed.count
export const UNINDEXED_QUEENS_COUNT = unindexed.queensCount

export const PILOT_LINKS_HEADING_FALLBACK = "Recently added Grade A restaurants"

/** Hubs Google has indexed and crawled since the 22 December 2026 pilot. */
export const CRAWLED_UNINDEXED_SOURCE_PATHS = [
  "/healthy-restaurants",
  "/healthy-restaurants/whole-foods",
  "/healthy-restaurants/halal",
  "/healthy-restaurants/gluten-free",
  "/nyc/queens/healthy-restaurants",
  "/nyc/queens/grade-a-restaurants",
  "/nyc/brooklyn/healthy-restaurants",
  "/nyc/bronx/healthy-restaurants",
  "/nyc/staten-island/healthy-restaurants",
  "/nyc/manhattan/midtown/healthy-restaurants",
] as const

export interface PilotListing {
  slug: string
  name: string
  borough: string | null
  neighborhood: string | null
  type: string | null
  dietary_tags: string | null
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
  inspection_camis: string | null
  inspection_attribution?: string | null
  latest_inspection_date: string | null
  latest_inspection_score: number | null
  address?: string | null
}

export interface PilotHubScope {
  path: string
  borough?: string | null
  neighborhood?: string | null
  dietTag?: string | null
  citywide?: boolean
  /** Crawled power pages list every unindexed Grade A listing, Queens first. */
  powerPage?: boolean
}

const PILOT_SLUG_SET = new Set(PILOT_BATCH_SLUGS)
const UNINDEXED_SLUG_SET = new Set(UNINDEXED_PILOT_SLUGS)
const BOROUGH_ORDER = ["Queens", "Brooklyn", "Manhattan", "Bronx", "Staten Island"]

export function isPilotBatchSlug(slug: string): boolean {
  return PILOT_SLUG_SET.has(slug)
}

export function isUnindexedPilotSlug(slug: string): boolean {
  return UNINDEXED_SLUG_SET.has(slug)
}

/** Frozen CTR paths never render the new block, including the Manhattan borough hub. */
export function pilotLinksAllowedOnPath(path: string): boolean {
  if (!path) return false
  if (isCtrTestPath(path)) return false
  if (path === "/nyc/manhattan/healthy-restaurants") return false
  return true
}

export function listingIsCurrentGradeA(listing: PilotListing): boolean {
  return isCurrentGradeA(listing)
}

export function listingMatchesPilotHub(listing: PilotListing, scope: PilotHubScope): boolean {
  if (!isUnindexedPilotSlug(listing.slug)) return false
  if (!listingIsCurrentGradeA(listing)) return false
  if (scope.powerPage || scope.citywide) {
    if (scope.neighborhood && scope.borough) {
      return listing.borough === scope.borough && listing.neighborhood === scope.neighborhood
    }
    if (scope.borough) return listing.borough === scope.borough
    return true
  }
  if (scope.dietTag) {
    return parseDietaryTags(listing.dietary_tags).includes(scope.dietTag)
  }
  if (scope.neighborhood && scope.borough) {
    return listing.borough === scope.borough && listing.neighborhood === scope.neighborhood
  }
  if (scope.borough) {
    return listing.borough === scope.borough
  }
  return false
}

function boroughRank(borough: string | null): number {
  const index = BOROUGH_ORDER.indexOf(borough ?? "")
  return index === -1 ? BOROUGH_ORDER.length : index
}

export function selectPilotListings(listings: PilotListing[], scope: PilotHubScope): PilotListing[] {
  if (!pilotLinksAllowedOnPath(scope.path)) return []
  return listings
    .filter((listing) => listingMatchesPilotHub(listing, scope))
    .sort((a, b) => {
      const borough = boroughRank(a.borough) - boroughRank(b.borough)
      if (borough !== 0) return borough
      return a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug)
    })
}

export function pilotHubHeading(scope: PilotHubScope): string {
  if (scope.dietTag && !scope.powerPage) {
    const label = DIET_CONFIG[scope.dietTag]?.label ?? scope.dietTag
    return `Recently added ${label.toLowerCase()} Grade A restaurants`
  }
  if (scope.neighborhood) {
    return `Recently added Grade A restaurants in ${scope.neighborhood}`
  }
  if (scope.borough) {
    return `Recently added Grade A restaurants in ${spokenBorough(scope.borough)}`
  }
  return PILOT_LINKS_HEADING_FALLBACK
}

export function latestInspectionLabel(listing: PilotListing): string | null {
  const current = currentInspectionStatus(listing)
  if (current.dateLong) return current.dateLong
  const parsed = parseInspectionDate(listing.inspection_date)
  return parsed ? formatLongDate(parsed) : listing.inspection_date?.trim() || null
}

export function pilotHubIntro(scope: PilotHubScope, listings: PilotListing[]): string {
  const count = listings.length
  const noun = count === 1 ? "listing" : "listings"
  const queens = listings.filter((listing) => listing.borough === "Queens").length
  const dates = listings
    .map((listing) => latestInspectionLabel(listing))
    .filter((label): label is string => Boolean(label))
  const dateBit = dates.length > 0
    ? ` Each row names the restaurant, the neighborhood or cuisine, and the latest NYC DOHMH inspection date on file.`
    : " Each row names the restaurant and the neighborhood or cuisine."
  const place = scope.neighborhood
    ? scope.neighborhood
    : scope.borough
      ? spokenBorough(scope.borough)
      : scope.dietTag && !scope.powerPage
        ? `${(DIET_CONFIG[scope.dietTag]?.label ?? scope.dietTag).toLowerCase()} restaurants`
        : "New York City"
  const queensBit = queens > 0 && !scope.neighborhood && scope.borough !== "Queens"
    ? ` ${queens.toLocaleString("en-US")} of them ${queens === 1 ? "is" : "are"} in Queens.`
    : ""
  return `${count.toLocaleString("en-US")} Grade A ${noun} in ${place} joined the directory on 22 December 2026 and ${count === 1 ? "was" : "were"} still unindexed on 29 December 2026.${queensBit}${dateBit}`
}

export function pilotListingAnchor(listing: PilotListing): string {
  const where = listing.neighborhood || listing.type || listing.borough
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
 * Crawled hubs that should emit a contextual link to this unindexed listing.
 * Manhattan's borough healthy-restaurants hub is frozen, so Manhattan rows
 * use the neighborhood hub, matching diet hubs, and the crawled power pages.
 */
export function plannedPilotSourcePaths(
  listing: PilotListing,
  builtNeighborhoodHubs: Set<string>
): string[] {
  if (!isUnindexedPilotSlug(listing.slug) || !listingIsCurrentGradeA(listing)) return []
  const paths: string[] = []
  if (listing.borough === "Queens") {
    paths.push("/nyc/queens/healthy-restaurants")
    paths.push("/nyc/queens/grade-a-restaurants")
  } else if (listing.borough && listing.borough !== "Manhattan") {
    paths.push(boroughHubPath(listing.borough))
  }
  if (listing.borough && listing.neighborhood) {
    const key = `${boroughToSlug(listing.borough)}/${neighborhoodToSlug(listing.neighborhood)}`
    if (builtNeighborhoodHubs.has(key)) {
      paths.push(neighborhoodHubPath(listing.borough, listing.neighborhood))
    }
  }
  for (const tag of parseDietaryTags(listing.dietary_tags)) {
    if (tag === "halal" || tag === "gluten-free" || tag === "whole-foods") {
      paths.push(dietHubPath(tag))
    }
  }
  if (listing.neighborhood === "Midtown" && listing.borough === "Manhattan") {
    paths.push("/nyc/manhattan/midtown/healthy-restaurants")
  }
  paths.push("/healthy-restaurants/whole-foods")
  paths.push("/healthy-restaurants")
  return [...new Set(paths)].filter((path) => pilotLinksAllowedOnPath(path))
}

export const loadPilotListings = cache(async function loadPilotListings(): Promise<PilotListing[]> {
  const { prisma } = await import("@/lib/db")
  const { loadClosedNoReopenIndex } = await import("@/lib/closure-status-load")
  await loadClosedNoReopenIndex()
  const rows = await prisma.restaurant.findMany({
    where: {
      slug: { in: [...UNINDEXED_PILOT_SLUGS] },
      is_published: true,
      business_status: "OPERATIONAL",
    },
    select: {
      slug: true,
      name: true,
      borough: true,
      neighborhood: true,
      type: true,
      dietary_tags: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      inspection_attribution: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      address: true,
    },
  })
  return rows
    .filter((row) => listingIsCurrentGradeA(row))
    .map((row) => ({
      ...row,
      inspection_grade: "A",
      inspection_score: currentInspectionStatus(row).score,
    }))
})
