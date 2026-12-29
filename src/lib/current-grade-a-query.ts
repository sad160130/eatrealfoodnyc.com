import { prisma } from "@/lib/db"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { correctionSlugs } from "@/lib/inspection-correction"
import { CURRENT_GRADE_A_WHERE } from "@/lib/latest-city-inspection"
import { memoizeSuccess } from "@/lib/success-memo"
import { closedNoReopenCamisIds, loadClosedNoReopenIndex } from "@/lib/closure-status-load"

const TTL_MS = 60_000

/**
 * CAMIS ids whose stored letter is A and whose pending columns are empty,
 * but the history snapshot shows a newer visit that is not Grade A.
 * Read at request time. Nothing is written back to the database.
 */
export function camisExcludedFromCurrentGradeA(): Promise<string[]> {
  return memoizeSuccess("camis-excluded-from-current-grade-a", TTL_MS, async () => {
    const rows = await prisma.restaurant.findMany({
      where: {
        ...CURRENT_GRADE_A_WHERE,
        inspection_camis: { not: null },
      },
      select: {
        inspection_camis: true,
        inspection_grade: true,
        inspection_score: true,
        inspection_date: true,
        latest_inspection_date: true,
        latest_inspection_score: true,
      },
    })
    const excluded: string[] = []
    for (const row of rows) {
      if (currentInspectionStatus(row).status === "A") continue
      const camis = row.inspection_camis?.trim()
      if (camis) excluded.push(camis)
    }
    return excluded
  })
}

/** Column Grade A filter, plus snapshot CAMIS that are no longer current Grade A. */
export async function currentGradeAWhere() {
  await loadClosedNoReopenIndex()
  const excluded = [...new Set([...(await camisExcludedFromCurrentGradeA()), ...closedNoReopenCamisIds()])]
  const slugs = correctionSlugs()
  const slugClause = slugs.length > 0 ? { slug: { notIn: slugs } } : {}
  if (excluded.length === 0) return { ...CURRENT_GRADE_A_WHERE, ...slugClause }
  // NOT IN drops NULL camis. Listings with no CAMIS keep the stored letter.
  return {
    ...CURRENT_GRADE_A_WHERE,
    ...slugClause,
    OR: [
      { inspection_camis: null },
      { inspection_camis: { notIn: excluded } },
    ],
  }
}
