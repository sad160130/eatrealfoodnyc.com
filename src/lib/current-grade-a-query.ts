import { prisma } from "@/lib/db"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { correctionSlugs } from "@/lib/inspection-correction"
import { CURRENT_GRADE_A_WHERE, isCurrentGradeA } from "@/lib/latest-city-inspection"
import { memoizeSuccess } from "@/lib/success-memo"
import { closedNoReopenCamisIds, loadClosedNoReopenIndex } from "@/lib/closure-status-load"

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

/**
 * CAMIS ids whose stored letter is A and whose pending columns are empty,
 * but the production history snapshot shows a newer visit that is not Grade A.
 * Frozen CTR pages use this until FROZEN_UNTIL.
 */
export function productionCamisExcludedFromCurrentGradeA(): Promise<string[]> {
  return memoizeSuccess("production-camis-excluded-from-current-grade-a", TTL_MS, async () => {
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
      if (currentInspectionStatus({ ...row, productionInspection: true }).status === "A") continue
      const camis = row.inspection_camis?.trim()
      if (camis) excluded.push(camis)
    }
    return excluded
  })
}

/** Production Grade A filter used by frozen CTR pages until FROZEN_UNTIL. */
export async function productionCurrentGradeAWhere() {
  await loadClosedNoReopenIndex()
  const excluded = [...new Set([...(await productionCamisExcludedFromCurrentGradeA()), ...closedNoReopenCamisIds()])]
  const slugs = correctionSlugs()
  const slugClause = slugs.length > 0 ? { slug: { notIn: slugs } } : {}
  if (excluded.length === 0) return { ...CURRENT_GRADE_A_WHERE, ...slugClause }
  return {
    ...CURRENT_GRADE_A_WHERE,
    ...slugClause,
    OR: [
      { inspection_camis: null },
      { inspection_camis: { notIn: excluded } },
    ],
  }
}
