import { closedSlugs } from "@/config/listing-overrides"
import { COMBO_MIN_RESTAURANTS } from "@/config/dietary-tags"
import { GRADE_A_MIN, gradeANeighborhoodPath } from "@/lib/grade-a"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import {
  dietLabel,
  isNeighborhoodDietTag,
  neighborhoodDietPath,
  NEIGHBORHOOD_DIET_TAGS,
  type NeighborhoodDietTag,
} from "@/lib/neighborhood-diet"
import { UNASSIGNED_NEIGHBORHOOD } from "@/lib/neighborhood-scorecard"
import { isCtrTestPath } from "@/lib/page-freshness"
import { effectiveDietaryTags } from "@/lib/kosher-tag"

export const QUEENS_HUB_PATH = "/nyc/queens/healthy-restaurants"

export interface QueensHubListing {
  slug: string
  neighborhood: string | null
  dietary_tags: string | null
  inspection_grade?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
}

export interface QueensDietLink {
  tag: NeighborhoodDietTag
  label: string
  href: string
  count: number
}

export interface QueensNeighborhoodPageRow {
  neighborhood: string
  gradeACount: number
  gradeAHref: string | null
  dietLinks: QueensDietLink[]
}

const CLOSED = new Set(closedSlugs())

export function queensHubLinksAllowed(path: string = QUEENS_HUB_PATH): boolean {
  return path === QUEENS_HUB_PATH && !isCtrTestPath(path)
}

function usableListing(row: QueensHubListing): boolean {
  if (!row.slug || CLOSED.has(row.slug)) return false
  const neighborhood = row.neighborhood?.trim() ?? ""
  if (!neighborhood || neighborhood === UNASSIGNED_NEIGHBORHOOD) return false
  return true
}

/**
 * Neighborhood Grade A and diet pages that already exist for Queens.
 * Grade A pages need GRADE_A_MIN current Grade A listings. Diet pages need
 * COMBO_MIN_RESTAURANTS published listings with that tag. Counts come from
 * the same published rows the borough hub already loaded.
 */
export function queensNeighborhoodPageRows(listings: QueensHubListing[]): QueensNeighborhoodPageRow[] {
  const byNeighborhood = new Map<string, QueensHubListing[]>()
  for (const row of listings) {
    if (!usableListing(row)) continue
    const neighborhood = row.neighborhood!.trim()
    const bucket = byNeighborhood.get(neighborhood)
    if (bucket) bucket.push(row)
    else byNeighborhood.set(neighborhood, [row])
  }

  const rows: QueensNeighborhoodPageRow[] = []
  for (const [neighborhood, hoodRows] of byNeighborhood) {
    const gradeACount = hoodRows.filter((row) => isCurrentGradeA(row)).length
    const gradeAHref = gradeACount >= GRADE_A_MIN ? gradeANeighborhoodPath("Queens", neighborhood) : null
    const dietLinks: QueensDietLink[] = []
    for (const tag of NEIGHBORHOOD_DIET_TAGS) {
      const count = hoodRows.filter((row) => effectiveDietaryTags(row.slug, row.dietary_tags).includes(tag)).length
      if (count < COMBO_MIN_RESTAURANTS) continue
      if (!isNeighborhoodDietTag(tag)) continue
      dietLinks.push({
        tag,
        label: dietLabel(tag),
        href: neighborhoodDietPath("Queens", neighborhood, tag),
        count,
      })
    }
    if (!gradeAHref && dietLinks.length === 0) continue
    rows.push({ neighborhood, gradeACount, gradeAHref, dietLinks })
  }

  return rows.sort((a, b) => b.gradeACount - a.gradeACount || a.neighborhood.localeCompare(b.neighborhood))
}

export function queensGradeAHrefCount(rows: QueensNeighborhoodPageRow[]): number {
  return rows.filter((row) => row.gradeAHref).length
}

export function queensDietHrefCount(rows: QueensNeighborhoodPageRow[]): number {
  return rows.reduce((sum, row) => sum + row.dietLinks.length, 0)
}
