import { cache } from "react"
import { prisma } from "@/lib/db"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { currentGradeAWhere } from "@/lib/current-grade-a-query"
import { loadClosedNoReopenIndex } from "@/lib/closure-status-load"
import { isDirectoryEligible } from "@/config/publishable-types"
import {
  buildOfficeCateringData,
  buildProteinGuideData,
  OFFICE_DISTRICTS,
  type ClusterGuideRow,
  type OfficeCateringData,
  type ProteinGuideData,
} from "@/lib/cluster-guides"

const SELECT = {
  name: true,
  slug: true,
  type: true,
  borough: true,
  neighborhood: true,
  rating: true,
  reviews: true,
  dietary_tags: true,
  inspection_grade: true,
  inspection_date: true,
  inspection_score: true,
  inspection_camis: true,
  latest_inspection_date: true,
  latest_inspection_score: true,
} as const

/**
 * Published, operational, current Grade A rows. Read-only.
 * `cache()` dedupes the query within one render. The guide routes export
 * `revalidate = 86400`, so the HTML refreshes daily.
 */
const loadGradeARows = cache(async (where: Record<string, unknown> = {}): Promise<ClusterGuideRow[]> => {
  await loadClosedNoReopenIndex()
  const rows = await prisma.restaurant.findMany({
    where: { ...PUBLISHED_LISTING_WHERE, ...(await currentGradeAWhere()), ...where },
    select: SELECT,
  })
  return rows.filter((row) => isDirectoryEligible(row))
})

export const getProteinGuideData = cache(async (): Promise<ProteinGuideData> => {
  return buildProteinGuideData(await loadGradeARows())
})

export const getOfficeCateringData = cache(async (): Promise<OfficeCateringData> => {
  const rows = await loadGradeARows({
    neighborhood: { in: [...new Set(OFFICE_DISTRICTS.map((district) => district.neighborhood))] },
  })
  return buildOfficeCateringData(rows)
})
