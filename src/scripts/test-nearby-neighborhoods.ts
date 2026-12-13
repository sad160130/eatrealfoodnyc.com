import assert from "node:assert/strict"
import { hubKey } from "../lib/neighborhood-hubs"
import {
  NEARBY_NEIGHBORHOOD_MAX,
  NEARBY_NEIGHBORHOOD_MIN,
  pickNearbyNeighborhoods,
  type NeighborhoodCentroid,
} from "../lib/nearby-neighborhoods"

function point(borough: string, neighborhood: string, latitude: number, longitude: number): NeighborhoodCentroid {
  return { borough, neighborhood, latitude, longitude }
}

function keys(rows: Array<{ borough: string; neighborhood: string }>): Set<string> {
  return new Set(rows.map((row) => hubKey(row.borough, row.neighborhood)))
}

const hellsKitchen = point("Manhattan", "Hell's Kitchen", 40.763, -73.992)
const chelsea = point("Manhattan", "Chelsea", 40.76, -73.993)
const midtown = point("Manhattan", "Midtown", 40.75, -73.98)
const upperWest = point("Manhattan", "Upper West Side", 40.787, -73.975)
const upperEast = point("Manhattan", "Upper East Side", 40.773, -73.956)
const eastVillage = point("Manhattan", "East Village", 40.726, -73.981)
const harlem = point("Manhattan", "Harlem", 40.811, -73.946)
const financial = point("Manhattan", "Financial District", 40.707, -74.011)
const tiny = point("Manhattan", "Tiny", 40.764, -73.991)
const williamsburg = point("Brooklyn", "Williamsburg", 40.708, -73.957)
const greenpoint = point("Brooklyn", "Greenpoint", 40.73, -73.951)
const bushwick = point("Brooklyn", "Bushwick", 40.694, -73.921)
const parkSlope = point("Brooklyn", "Park Slope", 40.671, -73.977)
const brooklynHeights = point("Brooklyn", "Brooklyn Heights", 40.696, -73.994)
const bayRidge = point("Brooklyn", "Bay Ridge", 40.626, -74.032)
const astoria = point("Queens", "Astoria", 40.764, -73.923)
const stapleton = point("Staten Island", "Stapleton", 40.627, -74.075)
const stGeorge = point("Staten Island", "St. George", 40.644, -74.077)

const manhattanHubs = [chelsea, midtown, upperWest, upperEast, eastVillage, harlem, financial]
const publishedManhattan = keys([hellsKitchen, ...manhattanHubs, williamsburg])

const fromHells = pickNearbyNeighborhoods(
  { borough: "Manhattan", neighborhood: "Hell's Kitchen" },
  [hellsKitchen, ...manhattanHubs, williamsburg, tiny],
  publishedManhattan
)

assert.ok(fromHells.length >= NEARBY_NEIGHBORHOOD_MIN && fromHells.length <= NEARBY_NEIGHBORHOOD_MAX)
assert.equal(fromHells.length, NEARBY_NEIGHBORHOOD_MAX)
assert.ok(fromHells.every((link) => publishedManhattan.has(hubKey(link.borough, link.neighborhood))))
assert.ok(fromHells.every((link) => link.borough === "Manhattan"))
assert.ok(!fromHells.some((link) => link.neighborhood === "Hell's Kitchen"))
assert.ok(!fromHells.some((link) => link.neighborhood === "Tiny"))
assert.equal(fromHells[0].label, "Healthy restaurants in Chelsea")
assert.equal(fromHells[0].href, "/nyc/manhattan/chelsea/healthy-restaurants")
assert.ok(fromHells.every((link) => link.href.startsWith("/nyc/") && link.href.endsWith("/healthy-restaurants")))

const brooklynHubs = [greenpoint, bushwick, parkSlope, brooklynHeights, bayRidge, astoria]
const publishedBrooklyn = keys([williamsburg, ...brooklynHubs])
const fromWilliamsburg = pickNearbyNeighborhoods(
  { borough: "Brooklyn", neighborhood: "Williamsburg" },
  [williamsburg, ...brooklynHubs, hellsKitchen],
  publishedBrooklyn
)
assert.ok(fromWilliamsburg.length >= NEARBY_NEIGHBORHOOD_MIN && fromWilliamsburg.length <= NEARBY_NEIGHBORHOOD_MAX)
assert.ok(fromWilliamsburg.every((link) => publishedBrooklyn.has(hubKey(link.borough, link.neighborhood))))
assert.ok(fromWilliamsburg.every((link) => link.borough === "Brooklyn"))
assert.ok(!fromWilliamsburg.some((link) => link.neighborhood === "Williamsburg"))
assert.equal(fromWilliamsburg[0].neighborhood, "Greenpoint")

const islandPublished = keys([stapleton, stGeorge, brooklynHeights, parkSlope, bayRidge, greenpoint, astoria])
const fromStapleton = pickNearbyNeighborhoods(
  { borough: "Staten Island", neighborhood: "Stapleton" },
  [stapleton, stGeorge, brooklynHeights, parkSlope, bayRidge, greenpoint, astoria],
  islandPublished
)
assert.ok(fromStapleton.length >= NEARBY_NEIGHBORHOOD_MIN && fromStapleton.length <= NEARBY_NEIGHBORHOOD_MAX)
assert.equal(fromStapleton[0].neighborhood, "St. George")
assert.ok(fromStapleton.slice(1).every((link) => link.borough === "Brooklyn"))
assert.ok(!fromStapleton.some((link) => link.neighborhood === "Astoria"))
assert.ok(fromStapleton.every((link) => islandPublished.has(hubKey(link.borough, link.neighborhood))))

const noCentroid = pickNearbyNeighborhoods(
  { borough: "Manhattan", neighborhood: "Missing" },
  manhattanHubs,
  publishedManhattan
)
assert.deepEqual(noCentroid, [])

console.log("nearby neighborhood tests passed")
