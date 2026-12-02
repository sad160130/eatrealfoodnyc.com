import { isHostKitchenPermit } from "@/lib/host-kitchen"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { pendingReinspection } from "@/lib/latest-city-inspection"
import { letterGrade } from "@/lib/seo-titles"

export interface OfficialGradeFacts {
  grade: "A" | "B" | "C"
  score: number
  dateLong: string
  dateIso: string
  camis: string
}

/**
 * Letter grade plus a matched CAMIS, score, and exact inspection date.
 * Grade Pending, Not Yet Graded, a host-kitchen permit, and a listing
 * with no Socrata match stay on the existing wording.
 */
export function officialGradeFacts(input: {
  grade: string | null | undefined
  camis?: string | null
  attribution?: string | null
  score?: number | null
  inspectionDate?: string | null
  latestInspectionDate?: string | null
  latestInspectionScore?: number | null
}): OfficialGradeFacts | null {
  if (
    pendingReinspection({
      gradeDate: input.inspectionDate,
      latestDate: input.latestInspectionDate,
      latestScore: input.latestInspectionScore,
    })
  ) {
    return null
  }
  if (isHostKitchenPermit(input.attribution)) return null
  const grade = letterGrade(input.grade)
  if (!grade) return null
  const camis = input.camis?.trim()
  if (!camis) return null
  if (input.score == null || !Number.isFinite(input.score)) return null
  const parsed = parseInspectionDate(input.inspectionDate ?? null)
  if (!parsed) return null
  return {
    grade,
    score: input.score,
    dateLong: formatLongDate(parsed),
    dateIso: parsed.toISOString().slice(0, 10),
    camis,
  }
}

export function sourceRecordLabel(camis: string): string {
  return `Source: NYC Open Data record, CAMIS ${camis}`
}

export function officialLede(name: string, place: string, facts: OfficialGradeFacts): string {
  return `${name} in ${place} holds an official NYC DOHMH Grade ${facts.grade} (score ${facts.score}, inspected ${facts.dateLong}).`
}

export function officialRecordSentence(name: string, facts: OfficialGradeFacts): string {
  return `Official NYC DOHMH record: ${name} received Grade ${facts.grade}, score ${facts.score}, on its ${facts.dateLong} inspection.`
}

export function officialFaqGradeAnswer(facts: OfficialGradeFacts): string {
  return `Official NYC DOHMH Grade ${facts.grade}, score ${facts.score}, from its ${facts.dateLong} inspection.`
}

export function officialBadgeLead(name: string, facts: OfficialGradeFacts): string {
  return `${name} currently holds an official NYC DOHMH Grade ${facts.grade} (score ${facts.score}, inspected ${facts.dateLong}). The badge is free and updates when the grade does.`
}
