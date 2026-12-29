export interface NeighborhoodGradeBreakdown {
  gradeA: number
  gradeB: number
  gradeC: number
  gradePending: number
  noLetter: number
  total: number
}

import { currentInspectionStatus } from "@/lib/current-inspection-status"

function gradeCode(value: string | null | undefined): string {
  return (value ?? "").trim().toUpperCase()
}

/**
 * Live DOHMH letter counts from the published neighborhood roster the
 * /restaurants page already loads. Grade Pending is Z or P. A blank letter,
 * N, or any other unmatched code is "no matched letter".
 */
export function neighborhoodGradeBreakdown(
  rows: Array<{
    slug?: string | null
    name?: string | null
    borough?: string | null
    address?: string | null
    inspection_grade?: string | null
    inspection_score?: number | null
    inspection_date?: string | null
    inspection_camis?: string | null
    latest_inspection_date?: string | null
    latest_inspection_score?: number | null
  }>
): NeighborhoodGradeBreakdown {
  let gradeA = 0
  let gradeB = 0
  let gradeC = 0
  let gradePending = 0
  let noLetter = 0
  for (const row of rows) {
    const status = currentInspectionStatus(row).status
    const code = status === "A" || status === "B" || status === "C"
      ? status
      : status === "grade pending"
        ? "Z"
        : gradeCode(row.inspection_grade)
    if (code === "A") gradeA += 1
    else if (code === "B") gradeB += 1
    else if (code === "C") gradeC += 1
    else if (code === "Z" || code === "P") gradePending += 1
    else noLetter += 1
  }
  return { gradeA, gradeB, gradeC, gradePending, noLetter, total: rows.length }
}

export function publishedShare(count: number, total: number): string {
  if (total <= 0) return "0%"
  const pct = (count / total) * 100
  const rounded = Math.round(pct * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

function n(value: number): string {
  return value.toLocaleString("en-US")
}

function noun(value: number, singular: string, plural: string): string {
  return `${n(value)} ${value === 1 ? singular : plural}`
}

export function neighborhoodGradeSummary(
  neighborhood: string,
  breakdown: NeighborhoodGradeBreakdown
): string {
  const { gradeA, gradeB, gradeC, gradePending, noLetter, total } = breakdown
  return (
    `Of the ${noun(total, "published restaurant", "published restaurants")} in ${neighborhood}, ` +
    `${n(gradeA)} ${gradeA === 1 ? "has" : "have"} Grade A (${publishedShare(gradeA, total)} of published), ` +
    `${n(gradeB)} ${gradeB === 1 ? "has" : "have"} Grade B (${publishedShare(gradeB, total)} of published), ` +
    `${n(gradeC)} ${gradeC === 1 ? "has" : "have"} Grade C (${publishedShare(gradeC, total)} of published), ` +
    `${n(gradePending)} ${gradePending === 1 ? "is" : "are"} Grade Pending (${publishedShare(gradePending, total)} of published), ` +
    `and ${n(noLetter)} ${noLetter === 1 ? "has" : "have"} no matched letter (${publishedShare(noLetter, total)} of published). ` +
    `These counts come from the published listings on this page. A Grade A, B, or C is the NYC DOHMH letter. Grade Pending is Z or P. A blank letter or N is not a letter grade.`
  )
}

export function neighborhoodGradeFaqs(
  neighborhood: string,
  breakdown: NeighborhoodGradeBreakdown
): Array<{ question: string; answer: string }> {
  const { gradeA, gradePending, noLetter, total } = breakdown
  return [
    {
      question: `How many ${neighborhood} restaurants have a Grade A?`,
      answer: `${n(gradeA)} of ${n(total)} published ${neighborhood} restaurants have a matched NYC DOHMH Grade A. That is ${publishedShare(gradeA, total)} of the published listings on this page.`,
    },
    {
      question: `How many ${neighborhood} restaurants are Grade Pending or have no matched letter?`,
      answer: `${n(gradePending)} published ${neighborhood} ${gradePending === 1 ? "restaurant is" : "restaurants are"} Grade Pending, and ${n(noLetter)} ${noLetter === 1 ? "has" : "have"} no matched letter. Together that is ${n(gradePending + noLetter)} of ${n(total)} published listings.`,
    },
  ]
}
