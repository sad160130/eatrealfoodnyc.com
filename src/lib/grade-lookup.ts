import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { presentGrade } from "@/lib/grade-display"

export const GRADE_LOOKUP_PATH = "/nyc/grade-lookup"
export const GRADE_LOOKUP_TITLE = "NYC Inspection Grade Lookup"
export const GRADE_LOOKUP_H1 = "NYC Inspection Grade Lookup and Score Explainer"

export const SCORE_RANGE_A = "0 to 13 points = Grade A"
export const SCORE_RANGE_B = "14 to 27 points = Grade B"
export const SCORE_RANGE_C = "28 or more points = Grade C"
export const SCORE_RANGE_NOTE = "Lower scores mean fewer violation points."

export const SCORE_RANGE_LINES = [SCORE_RANGE_A, SCORE_RANGE_B, SCORE_RANGE_C, SCORE_RANGE_NOTE] as const

export type ScoreBand = "A" | "B" | "C"

export function scoreBandForPoints(score: number | null | undefined): ScoreBand | null {
  if (score == null || !Number.isFinite(score)) return null
  const points = Math.trunc(score)
  if (points < 0) return null
  if (points <= 13) return "A"
  if (points <= 27) return "B"
  return "C"
}

export function explainInspectionScore(score: number | null | undefined): string {
  const band = scoreBandForPoints(score)
  if (band == null || score == null) {
    return `A missing score is not a letter grade. ${SCORE_RANGE_A}. ${SCORE_RANGE_B}. ${SCORE_RANGE_C}. ${SCORE_RANGE_NOTE}`
  }
  const points = Math.trunc(score)
  if (band === "A") {
    return `${points} violation points is in the Grade A range (${SCORE_RANGE_A}). ${SCORE_RANGE_NOTE}`
  }
  if (band === "B") {
    return `${points} violation points is in the Grade B range (${SCORE_RANGE_B}). ${SCORE_RANGE_NOTE}`
  }
  return `${points} violation points is in the Grade C range (${SCORE_RANGE_C}). ${SCORE_RANGE_NOTE}`
}

export function normalizeGradeLookupQuery(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").slice(0, 80)
}

export interface GradeLookupSource {
  slug: string
  name: string
  neighborhood?: string | null
  borough?: string | null
  address?: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  is_published?: boolean | null
}

export interface GradeLookupResult {
  slug: string
  name: string
  neighborhood: string | null
  borough: string | null
  address: string | null
  gradeLabel: string
  officialGrade: string | null
  score: number | null
  inspectionDateLabel: string | null
  scoreExplanation: string
  listingPath: string
}

export function presentGradeLookupResult(row: GradeLookupSource): GradeLookupResult | null {
  if (row.is_published === false) return null
  const current = currentInspectionStatus(row)
  const gradeView = presentGrade(
    current.status === "A" || current.status === "B" || current.status === "C"
      ? current.status
      : current.status === "grade pending"
        ? "Z"
        : row.inspection_grade
  )
  return {
    slug: row.slug,
    name: row.name,
    neighborhood: row.neighborhood ?? null,
    borough: row.borough ?? null,
    address: row.address ?? null,
    gradeLabel: gradeView.shortLabel,
    officialGrade: gradeView.dataGrade || null,
    score: current.score,
    inspectionDateLabel: current.dateLong,
    scoreExplanation: explainInspectionScore(current.score),
    listingPath: `/restaurants/${row.slug}`,
  }
}
