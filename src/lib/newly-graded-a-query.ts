import { cache } from "react"
import { prisma } from "@/lib/db"
import { currentGradeAWhere } from "@/lib/current-grade-a-query"
import { PUBLISHED_LISTING_WHERE } from "@/lib/site-stats"
import { memoizeSuccess } from "@/lib/success-memo"
import { loadClosedNoReopenIndex } from "@/lib/closure-status-load"
import {
  selectNewlyGradedA,
  type NewlyGradedASelection,
  type NewlyGradedASource,
} from "@/lib/newly-graded-a"

const TTL_MS = 60_000

async function queryNewlyGradedARows(): Promise<NewlyGradedASource[]> {
  return prisma.restaurant.findMany({
    where: {
      ...PUBLISHED_LISTING_WHERE,
      ...(await currentGradeAWhere()),
    },
    select: {
      slug: true,
      name: true,
      neighborhood: true,
      borough: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      is_published: true,
    },
  })
}

export const loadNewlyGradedA = cache(async (): Promise<NewlyGradedASelection> => {
  await loadClosedNoReopenIndex()
  const rows = await memoizeSuccess("newly-graded-a-rows", TTL_MS, queryNewlyGradedARows)
  return selectNewlyGradedA(rows)
})
