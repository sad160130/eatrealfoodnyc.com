import { prisma } from "@/lib/db"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { currentGradeAWhere } from "@/lib/current-grade-a-query"
import { GRADE_A_MIN } from "@/lib/grade-a"
import { boroughToSlug, neighborhoodToSlug } from "@/lib/utils"

export const GRADE_A_CUISINE_MIN = GRADE_A_MIN

export interface GradeACuisineStarter {
  borough: string
  neighborhood: string
  cuisine: string
  cuisineLabel: string
}

/**
 * Five high-inventory Grade A cuisine and neighborhood pairs.
 * Counts were checked against published current Grade A listings.
 * None of these paths is a frozen CTR test URL.
 */
export const GRADE_A_CUISINE_STARTERS: readonly GradeACuisineStarter[] = [
  { borough: "Queens", neighborhood: "Astoria", cuisine: "greek", cuisineLabel: "Greek" },
  { borough: "Brooklyn", neighborhood: "Kensington", cuisine: "kosher", cuisineLabel: "Kosher" },
  { borough: "Manhattan", neighborhood: "Hell's Kitchen", cuisine: "italian", cuisineLabel: "Italian" },
  { borough: "Manhattan", neighborhood: "East Village", cuisine: "indian", cuisineLabel: "Indian" },
  { borough: "Queens", neighborhood: "Richmond Hill", cuisine: "indian", cuisineLabel: "Indian" },
]

export function gradeACuisinePath(starter: Pick<GradeACuisineStarter, "neighborhood" | "cuisine">): string {
  return `/grade-a/${neighborhoodToSlug(starter.neighborhood)}/${starter.cuisine}`
}

export function gradeACuisineTypeName(cuisineLabel: string): string {
  return `${cuisineLabel} restaurant`
}

export function resolveGradeACuisineStarter(
  neighborhoodSlug: string,
  cuisineSlug: string
): GradeACuisineStarter | null {
  const neighborhood = neighborhoodSlug.trim().toLowerCase()
  const cuisine = cuisineSlug.trim().toLowerCase()
  return (
    GRADE_A_CUISINE_STARTERS.find(
      (starter) =>
        neighborhoodToSlug(starter.neighborhood) === neighborhood && starter.cuisine === cuisine
    ) ?? null
  )
}

export function gradeACuisineStartersForScope(input: {
  borough?: string | null
  neighborhood?: string | null
  citywide?: boolean
}): GradeACuisineStarter[] {
  if (input.citywide) return [...GRADE_A_CUISINE_STARTERS]
  return GRADE_A_CUISINE_STARTERS.filter((starter) => {
    if (input.neighborhood && starter.neighborhood !== input.neighborhood) return false
    if (input.borough && starter.borough !== input.borough) return false
    return Boolean(input.neighborhood || input.borough)
  })
}

export function gradeACuisineStaticParams(): Array<{ neighborhood: string; cuisine: string }> {
  return GRADE_A_CUISINE_STARTERS.map((starter) => ({
    neighborhood: neighborhoodToSlug(starter.neighborhood),
    cuisine: starter.cuisine,
  }))
}

export async function gradeACuisineWhere(starter: GradeACuisineStarter) {
  return {
    ...PUBLISHED_LISTING_WHERE,
    ...(await currentGradeAWhere()),
    borough: starter.borough,
    neighborhood: starter.neighborhood,
    type: { equals: gradeACuisineTypeName(starter.cuisineLabel), mode: "insensitive" as const },
  }
}

export async function countGradeACuisine(starter: GradeACuisineStarter): Promise<number> {
  return prisma.restaurant.count({
    where: await gradeACuisineWhere(starter),
  })
}

export async function listGradeACuisineListings(starter: GradeACuisineStarter) {
  return prisma.restaurant.findMany({
    where: await gradeACuisineWhere(starter),
    orderBy: [{ rating: "desc" }, { reviews: "desc" }, { name: "asc" }],
  })
}

export function gradeACuisineNeighborhoodHubPath(starter: GradeACuisineStarter): string {
  return `/nyc/${boroughToSlug(starter.borough)}/${neighborhoodToSlug(starter.neighborhood)}/healthy-restaurants`
}

export function gradeACuisineNeighborhoodGradeAPath(starter: GradeACuisineStarter): string {
  return `/nyc/${boroughToSlug(starter.borough)}/${neighborhoodToSlug(starter.neighborhood)}/grade-a-restaurants`
}

export function gradeACuisineHeading(starter: GradeACuisineStarter): string {
  return `Grade A ${starter.cuisineLabel} restaurants in ${starter.neighborhood}`
}
