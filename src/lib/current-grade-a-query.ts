import { prisma } from "@/lib/db"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { memoizeSuccess } from "@/lib/success-memo"
import { loadClosedNoReopenIndex } from "@/lib/closure-status-load"

const TTL_MS = 60_000

const GRADE_SELECT = {
  slug: true,
  name: true,
  borough: true,
  address: true,
  inspection_camis: true,
  inspection_attribution: true,
  inspection_grade: true,
  inspection_score: true,
  inspection_date: true,
  latest_inspection_date: true,
  latest_inspection_score: true,
} as const

/**
 * Slugs whose latest city inspection is Grade A. Stored letters are not
 * trusted: a later ungraded visit, a missing CAMIS, or a CAMIS whose address
 * does not match can change the current grade. Closed-no-reopen CAMIS stay out.
 */
export function currentGradeASlugs(): Promise<string[]> {
  return memoizeSuccess("current-grade-a-slugs", TTL_MS, async () => {
    await loadClosedNoReopenIndex()
    const rows = await prisma.restaurant.findMany({
      where: { is_published: true, business_status: "OPERATIONAL" },
      select: GRADE_SELECT,
    })
    return rows.filter((row) => isCurrentGradeA(row)).map((row) => row.slug)
  })
}

/** Prisma filter for listings whose latest inspection is Grade A. */
export async function currentGradeAWhere() {
  const slugs = await currentGradeASlugs()
  return { slug: { in: slugs.length > 0 ? slugs : ["__no-current-grade-a__"] } }
}
