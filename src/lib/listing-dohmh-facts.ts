import { isCtrTestPath } from "@/lib/page-freshness"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import type { InspectionVisit } from "@/lib/inspection-glance"

/**
 * Frozen CTR listing pages keep the previous template, title, and meta.
 * Every other published listing gets the verified DOHMH fact block.
 */
export function listingDohmhFactsAllowed(slug: string | null | undefined): boolean {
  const value = slug?.trim() ?? ""
  if (!value) return false
  return !isCtrTestPath(`/restaurants/${value}`)
}

export function firstInspectionYear(visits: InspectionVisit[] | null | undefined): number | null {
  if (!visits || visits.length === 0) return null
  let earliest: string | null = null
  for (const visit of visits) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(visit.dateIso)) continue
    if (!earliest || visit.dateIso < earliest) earliest = visit.dateIso
  }
  if (!earliest) return null
  const year = Number(earliest.slice(0, 4))
  return Number.isFinite(year) ? year : null
}

export function dataAsOfLabel(iso: string | null | undefined): string | null {
  const parsed = parseInspectionDate(iso ?? null)
  return parsed ? formatLongDate(parsed) : null
}

/**
 * Dated, data-only sentence for a listing. No health, safety, taste, or
 * ranking claims. Counts come from the city file visits when present.
 */
export function listingDohmhFactSentence(input: {
  name: string
  camis: string | null
  statusLabel: string
  gradeDateLabel: string | null
  inspectionDateLabel: string | null
  inspectionType: string | null
  score: number | null
  inspectionCount: number | null
  sinceYear: number | null
  violationCount: number | null
  dataAsOf: string | null
  notYetGraded: boolean
}): string {
  const asOf = input.dataAsOf ? ` Data as of ${input.dataAsOf}.` : ""
  if (input.notYetGraded && input.score == null && !input.inspectionDateLabel) {
    const camisBit = input.camis ? ` CAMIS ${input.camis}.` : ""
    return `${input.name} is not yet graded in NYC DOHMH dataset 43nn-pn8j.${camisBit}${asOf}`
  }

  const parts: string[] = []
  const gradeBit = input.statusLabel
  if (input.gradeDateLabel) parts.push(`${gradeBit} as of ${input.gradeDateLabel}`)
  else parts.push(gradeBit)

  if (input.inspectionDateLabel) {
    let visit = `most recent inspection ${input.inspectionDateLabel}`
    if (input.inspectionType) visit += `, ${input.inspectionType}`
    if (input.score != null) visit += `, score ${input.score}`
    parts.push(visit)
  } else if (input.score != null) {
    parts.push(`score ${input.score}`)
  }

  if (input.violationCount != null) {
    const noun = input.violationCount === 1 ? "violation row" : "violation rows"
    parts.push(`${input.violationCount} ${noun} on that inspection`)
  }

  if (input.inspectionCount != null && input.sinceYear != null) {
    const noun = input.inspectionCount === 1 ? "inspection" : "inspections"
    parts.push(`${input.inspectionCount.toLocaleString("en-US")} ${noun} on record since ${input.sinceYear}`)
  } else if (input.inspectionCount != null) {
    const noun = input.inspectionCount === 1 ? "inspection" : "inspections"
    parts.push(`${input.inspectionCount.toLocaleString("en-US")} ${noun} on record`)
  }

  const camisBit = input.camis ? ` CAMIS ${input.camis}.` : ""
  return `${input.name}: ${parts.join("; ")}.${camisBit}${asOf}`.replace(/\.\./g, ".")
}
