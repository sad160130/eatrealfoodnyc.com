import type { GradePresentation } from "@/lib/grade-display"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"

/**
 * One listing whose stored CAMIS is a different establishment.
 *
 * The 15 November 2026 full lookback (`loneAddress`) writes the only graded
 * permit at an address when the listing has no CAMIS yet. A permit whose
 * only city row is the January 1, 1900 placeholder never enters that graded
 * index, so the neighbor's CAMIS is stored. Later refreshes treat the stored
 * CAMIS as the write key and keep copying that neighbor.
 *
 * This file does not write the database. Pages, cards, Grade A counts, and
 * the refresh planner read it and refuse the rejected CAMIS.
 */
export interface PriorEstablishment {
  name: string
  camis: string
  address: string
  grade: "A" | "B" | "C"
  score: number
  /** ISO date of that establishment's inspection. Not this listing's grade. */
  inspectionDateIso: string
}

export interface InspectionCorrection {
  slug: string
  /** This listing's own CAMIS in NYC Open Data 43nn-pn8j. */
  camis: string
  /** DBA on that CAMIS. */
  dba: string
  /** Stored CAMIS that belongs to a different establishment. */
  rejectedCamis: string
  /** The own CAMIS has only the city's not-yet-inspected placeholder. */
  notYetInspected: true
  priorEstablishment?: PriorEstablishment
}

/**
 * Verified 10 December 2026 against NYC Open Data 43nn-pn8j, record date
 * 2026-12-09.
 *
 * CAMIS 50189225 is BONY'S FIDI DELI at 40 Exchange Place. Its only
 * inspection_date is 1900-01-01, with no grade and no score.
 * CAMIS 50102700 is SPLIT EIGHTS at the same address: 2023-10-06 score 28
 * with no letter, and 2024-12-10 score 8 Grade A.
 */
export const INSPECTION_CORRECTIONS: readonly InspectionCorrection[] = [
  {
    slug: "bonys-fidi-deli",
    camis: "50189225",
    dba: "BONY'S FIDI DELI",
    rejectedCamis: "50102700",
    notYetInspected: true,
    priorEstablishment: {
      name: "Split Eights",
      camis: "50102700",
      address: "40 Exchange Place",
      grade: "A",
      score: 8,
      inspectionDateIso: "2024-12-10",
    },
  },
]

export function inspectionCorrectionFor(slug: string | null | undefined): InspectionCorrection | null {
  if (!slug) return null
  return INSPECTION_CORRECTIONS.find((row) => row.slug === slug) ?? null
}

export function correctionSlugs(): string[] {
  return INSPECTION_CORRECTIONS.map((row) => row.slug)
}

export function correctionRejectsCamis(slug: string | null | undefined, camis: string | null | undefined): boolean {
  const correction = inspectionCorrectionFor(slug)
  const id = camis?.trim() ?? ""
  return Boolean(correction && id && correction.rejectedCamis === id)
}

/**
 * The sentence the listing uses for the current inspection. It matches the
 * directory's "not yet inspected" label for the January 1, 1900 placeholder.
 */
export function notYetInspectedStatus(name: string, camis: string): string {
  return `No NYC DOHMH inspection on file yet for ${name} (CAMIS ${camis}). The city file's only inspection date is the January 1, 1900 placeholder, so this establishment has not yet been inspected.`
}

export function notYetInspectedPresentation(name: string, camis: string): GradePresentation {
  return {
    plaque: "–",
    dataGrade: "",
    ariaLabel: `No NYC DOHMH inspection on file yet for ${name}`,
    title: "Not yet inspected",
    shortLabel: "Not yet inspected",
    explanation: notYetInspectedStatus(name, camis),
  }
}

export function notYetInspectedGlanceFields(name: string, camis: string) {
  return {
    statusLabel: "Not yet inspected",
    score: null,
    dateLabel: null,
    dateIso: null,
    inspectionCount: 0,
    inspectionCountLabel: "0",
    trend: null,
    previousScore: null,
    trendLabel: "No earlier scored inspection to compare",
    summary: notYetInspectedStatus(name, camis),
    latestViolations: null,
    history: [],
    hostPermit: false,
  }
}

/** Dated fact about the other establishment. Not this listing's grade. */
export function priorEstablishmentNote(correction: InspectionCorrection): string | null {
  const prior = correction.priorEstablishment
  if (!prior) return null
  const parsed = parseInspectionDate(prior.inspectionDateIso)
  const when = parsed ? formatLongDate(parsed) : prior.inspectionDateIso
  return `${prior.name} (CAMIS ${prior.camis}) is a different establishment at the same address, ${prior.address}. Its ${when} inspection (score ${prior.score}, Grade ${prior.grade}) is not this listing's grade.`
}

type CorrectableInspection = {
  slug?: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  latest_inspection_type?: string | null
}

/** Read-time fields for a corrected listing. Does not write the database. */
export function applyInspectionCorrection<T extends CorrectableInspection>(row: T): T {
  const correction = inspectionCorrectionFor(row.slug)
  if (!correction?.notYetInspected) return row
  return {
    ...row,
    inspection_camis: correction.camis,
    inspection_grade: null,
    inspection_score: null,
    inspection_date: null,
    latest_inspection_date: null,
    latest_inspection_score: null,
    latest_inspection_type: null,
  }
}
