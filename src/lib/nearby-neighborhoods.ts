import { getDistanceMiles, boroughToSlug, neighborhoodToSlug } from "@/lib/utils"
import { hubKey } from "@/lib/neighborhood-hubs"

/** How many nearby hub links a neighborhood page should show. */
export const NEARBY_NEIGHBORHOOD_MIN = 4
export const NEARBY_NEIGHBORHOOD_MAX = 6

/**
 * Boroughs that share a land or short-water boundary. Used only when the
 * same borough does not have enough published hubs to fill the block.
 */
const ADJACENT_BOROUGHS: Record<string, readonly string[]> = {
  Manhattan: ["Brooklyn", "Queens", "Bronx"],
  Brooklyn: ["Manhattan", "Queens", "Staten Island"],
  Queens: ["Manhattan", "Brooklyn", "Bronx"],
  Bronx: ["Manhattan", "Queens"],
  "Staten Island": ["Brooklyn"],
}

export interface NeighborhoodCentroid {
  borough: string
  neighborhood: string
  latitude: number
  longitude: number
}

export interface NearbyNeighborhoodLink {
  borough: string
  neighborhood: string
  href: string
  label: string
}

function toLink(row: { borough: string; neighborhood: string }): NearbyNeighborhoodLink {
  const boroughSlug = boroughToSlug(row.borough)
  const neighborhoodSlug = neighborhoodToSlug(row.neighborhood)
  return {
    borough: row.borough,
    neighborhood: row.neighborhood,
    href: `/nyc/${boroughSlug}/${neighborhoodSlug}/healthy-restaurants`,
    label: `Healthy restaurants in ${row.neighborhood}`,
  }
}

/**
 * 4 to 6 other published neighborhood hubs, nearest centroid first.
 * Same-borough hubs come before adjacent boroughs. A hub is eligible only
 * when `publishedHubKeys` contains its hub key (those pages return 200).
 * Returns fewer than 4 only when fewer published hubs exist in range.
 * Returns [] when the current neighborhood has no centroid.
 */
export function pickNearbyNeighborhoods(
  current: { borough: string; neighborhood: string },
  centroids: readonly NeighborhoodCentroid[],
  publishedHubKeys: ReadonlySet<string>
): NearbyNeighborhoodLink[] {
  const origin = centroids.find(
    (row) => row.borough === current.borough && row.neighborhood === current.neighborhood
  )
  if (!origin || !Number.isFinite(origin.latitude) || !Number.isFinite(origin.longitude)) return []

  const adjacent = new Set(ADJACENT_BOROUGHS[current.borough] ?? [])
  const ranked = centroids
    .filter((row) => {
      if (row.borough === current.borough && row.neighborhood === current.neighborhood) return false
      if (!publishedHubKeys.has(hubKey(row.borough, row.neighborhood))) return false
      if (row.borough !== current.borough && !adjacent.has(row.borough)) return false
      return Number.isFinite(row.latitude) && Number.isFinite(row.longitude)
    })
    .map((row) => ({
      ...row,
      miles: getDistanceMiles(origin.latitude, origin.longitude, row.latitude, row.longitude),
    }))
    .sort((a, b) => {
      const aSame = a.borough === current.borough ? 0 : 1
      const bSame = b.borough === current.borough ? 0 : 1
      if (aSame !== bSame) return aSame - bSame
      if (a.miles !== b.miles) return a.miles - b.miles
      const byName = a.neighborhood.localeCompare(b.neighborhood, "en")
      if (byName !== 0) return byName
      return a.borough.localeCompare(b.borough, "en")
    })

  const same = ranked.filter((row) => row.borough === current.borough)
  const picked = same.slice(0, NEARBY_NEIGHBORHOOD_MAX)
  if (picked.length < NEARBY_NEIGHBORHOOD_MIN) {
    for (const row of ranked) {
      if (row.borough === current.borough) continue
      if (picked.length >= NEARBY_NEIGHBORHOOD_MAX) break
      picked.push(row)
    }
  }
  return picked.map(toLink)
}

let centroidsPromise: Promise<NeighborhoodCentroid[]> | null = null

async function fetchCentroids(): Promise<NeighborhoodCentroid[]> {
  const { prisma } = await import("./db")
  const rows = await prisma.restaurant.groupBy({
    by: ["borough", "neighborhood"],
    where: {
      is_published: true,
      business_status: "OPERATIONAL",
      borough: { not: null },
      neighborhood: { not: null },
      latitude: { not: null },
      longitude: { not: null },
    },
    _avg: { latitude: true, longitude: true },
  })
  return rows.flatMap((row) => {
    if (!row.borough || !row.neighborhood) return []
    if (row._avg.latitude == null || row._avg.longitude == null) return []
    return [{
      borough: row.borough,
      neighborhood: row.neighborhood,
      latitude: row._avg.latitude,
      longitude: row._avg.longitude,
    }]
  })
}

function loadCentroids(): Promise<NeighborhoodCentroid[]> {
  if (!centroidsPromise) {
    centroidsPromise = fetchCentroids().then(
      (value) => value,
      (error: unknown) => {
        centroidsPromise = null
        throw error
      }
    )
  }
  return centroidsPromise
}

/** Published neighborhood hubs nearest to this one. Empty when geography is missing. */
export async function getNearbyNeighborhoodLinks(
  borough: string,
  neighborhood: string
): Promise<NearbyNeighborhoodLink[]> {
  const { getBuiltNeighborhoodHubs } = await import("./neighborhood-hubs")
  const [centroids, hubs] = await Promise.all([loadCentroids(), getBuiltNeighborhoodHubs()])
  return pickNearbyNeighborhoods({ borough, neighborhood }, centroids, hubs)
}
