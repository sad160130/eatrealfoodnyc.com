import { closedSlugs } from "@/config/listing-overrides"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { displayListingName } from "@/lib/listing-display-name"
import { isCtrTestPath } from "@/lib/page-freshness"
import { neighborhoodDietPath } from "@/lib/neighborhood-diet"

export const ASTORIA_HALAL_PATH = neighborhoodDietPath("Queens", "Astoria", "halal")
export const ASTORIA_HALAL_ANSWER_LIMIT = 3
export const ASTORIA_HALAL_QUESTION = "Which halal restaurants in Astoria have a NYC Grade A?"

export interface AstoriaHalalListing {
  slug: string
  name: string
  address: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
}

export interface AstoriaHalalNamedListing {
  slug: string
  name: string
  href: string
  inspectionDate: string
  camis: string
}

const CLOSED = new Set(closedSlugs())
const CAMIS = /^\d{1,12}$/

export function isAstoriaHalalAnswerScope(input: {
  boroughName: string
  neighborhoodName: string
  tag: string
  path?: string
}): boolean {
  const path = input.path ?? ASTORIA_HALAL_PATH
  if (isCtrTestPath(path)) return false
  return (
    input.boroughName === "Queens" &&
    input.neighborhoodName === "Astoria" &&
    input.tag === "halal" &&
    path === ASTORIA_HALAL_PATH
  )
}

function matchedCamis(value: string | null | undefined): string | null {
  const camis = value?.trim() ?? ""
  return CAMIS.test(camis) ? camis : null
}

/**
 * Grade A halal listings that can be named in the Astoria answer.
 * A listing needs a current Grade A, a matched CAMIS, and an inspection date.
 * Listings with no CAMIS are omitted. Closed slugs are omitted.
 */
export function astoriaHalalGradeANamedListings(
  listings: AstoriaHalalListing[],
  nameCounts: ReadonlyMap<string, number> = new Map(),
  limit = ASTORIA_HALAL_ANSWER_LIMIT,
): AstoriaHalalNamedListing[] {
  const named: AstoriaHalalNamedListing[] = []
  for (const row of listings) {
    if (!row.slug || CLOSED.has(row.slug)) continue
    if (!isCurrentGradeA(row)) continue
    const camis = matchedCamis(row.inspection_camis)
    if (!camis) continue
    const status = currentInspectionStatus(row)
    if (status.status !== "A" || !status.dateLong) continue
    named.push({
      slug: row.slug,
      name: displayListingName(row.name, row.address, nameCounts),
      href: `/restaurants/${row.slug}`,
      inspectionDate: status.dateLong,
      camis,
    })
    if (named.length === limit) break
  }
  return named
}

export function astoriaHalalGradeACount(listings: AstoriaHalalListing[]): number {
  return listings.filter((row) => row.slug && !CLOSED.has(row.slug) && isCurrentGradeA(row)).length
}
