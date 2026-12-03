import { wordCount } from "@/lib/hub-record"

/**
 * Dera Restaurant, Jackson Heights. CAMIS 41376444, slug
 * dera-restaurant-jackson. Four inspections copied from NYC Open Data
 * 43nn-pn8j, record date 2026-12-02. One row is one inspection date.
 * Violation codes on that date are listed together.
 */
export const DERA_LISTING_SLUG = "dera-restaurant-jackson"
export const DERA_LISTING_CAMIS = "41376444"
export const DERA_RECORD_DATE = "2026-12-02"
export const DERA_RECORD_DATE_LABEL = "December 2, 2026"
export const DERA_SHORT_CAPTION = "Our Short walkthrough of Dera's inspection record."
export const DERA_SHORT_CONTENT_URL = "https://www.youtube.com/shorts/Yx-dcjJIjrQ"
export const DERA_SHORT_DESCRIPTION =
  "A short walkthrough of Dera Restaurant's NYC DOHMH inspection record in Jackson Heights: Grade A, score 12, from the August 5, 2026 re-inspection."

export const DERA_ANSWER =
  "Dera holds an Official NYC DOHMH Grade A, score 12, from its Aug 5, 2026 re-inspection. Its Feb 20, 2026 initial inspection scored 14, one point over the A line. Source: NYC Open Data 43nn-pn8j."

export const DERA_GRADE_SENTENCE =
  "Grade A means 0–13 points; a restaurant that scores 14+ on the initial visit gets a re-inspection, and the posted letter is that result."

export interface DeraInspectionRow {
  date: string
  inspection: "Cycle initial" | "Cycle re-inspection"
  score: number
  grade: "None issued" | "Grade A"
  codes: string
}

export const DERA_INSPECTIONS: readonly DeraInspectionRow[] = [
  { date: "2024-02-05", inspection: "Cycle initial", score: 28, grade: "None issued", codes: "06A, 10F, 08A, 06D, 06E, 04L" },
  { date: "2024-11-14", inspection: "Cycle re-inspection", score: 13, grade: "Grade A", codes: "09C, 10F, 02B, 10C" },
  { date: "2026-02-20", inspection: "Cycle initial", score: 14, grade: "None issued", codes: "06C, 10F, 02B" },
  { date: "2026-08-05", inspection: "Cycle re-inspection", score: 12, grade: "Grade A", codes: "10F, 02G" },
]

if (wordCount(DERA_ANSWER) > 40) {
  throw new Error(`Dera answer is ${wordCount(DERA_ANSWER)} words`)
}

export function isDeraInspectionListing(row: {
  slug: string
  inspection_camis?: string | null
}): boolean {
  return row.slug === DERA_LISTING_SLUG && (row.inspection_camis ?? "").trim() === DERA_LISTING_CAMIS
}
