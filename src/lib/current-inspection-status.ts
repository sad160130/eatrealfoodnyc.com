import { inspectionCorrectionFor } from "@/lib/inspection-correction"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { storedInspection } from "@/lib/inspection-history-store"
import { formatInspectionDay, pendingReinspection } from "@/lib/latest-city-inspection"
import { frozenCtrCamis, frozenCtrListingSlug } from "@/lib/frozen-ctr-pages"
import { latestInspectionForListing, resolveListingCamis, type ListingInspectionTarget } from "@/lib/listing-inspection"

/**
 * One current inspection for a listing. The newest visit wins across the
 * stored letter, the pending-reinspection columns, and the history snapshot
 * (or visits the caller already loaded). A later ungraded visit is grade
 * pending. The older letter stays on file and is not the current grade.
 * No database write. A listing with no CAMIS is not looked up in the snapshot.
 */
export type InspectionStatusCode = "A" | "B" | "C" | "grade pending" | "none"

export interface StatusVisit {
  dateIso: string
  score: number | null
  letter: "A" | "B" | "C" | null
}

export interface InspectionStatusInput {
  slug?: string | null
  name?: string | null
  borough?: string | null
  address?: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  inspection_attribution?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  /**
   * Undefined reads the stored snapshot for this CAMIS.
   * Null or an array is used as given, including on a listing with no CAMIS.
   */
  visits?: StatusVisit[] | null
  /**
   * Frozen CTR pages keep production inspection reads until FROZEN_UNTIL.
   * Production reads the stored CAMIS snapshot and does not overlay the
   * latest-city extract.
   */
  productionInspection?: boolean
}

export interface LetterOnFile {
  letter: "A" | "B" | "C"
  score: number | null
  date: Date | null
  dateLabel: string | null
  dateLong: string | null
  dateIso: string | null
}

export interface CurrentInspectionStatus {
  status: InspectionStatusCode
  score: number | null
  date: Date | null
  dateLabel: string | null
  dateLong: string | null
  dateIso: string | null
  /** True when a strictly newer ungraded visit replaces the stored letter. */
  pendingNewer: boolean
  /** Set when pendingNewer and the newer visit has a date and a score. */
  pendingLine: string | null
  lastLetter: LetterOnFile | null
}

function finiteScore(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null
  return Math.trunc(value)
}

function exactLetter(value: string | null | undefined): "A" | "B" | "C" | null {
  const code = value?.trim().toUpperCase() ?? ""
  return code === "A" || code === "B" || code === "C" ? code : null
}

function dated(date: Date | null): Pick<LetterOnFile, "date" | "dateLabel" | "dateLong" | "dateIso"> {
  if (!date) return { date: null, dateLabel: null, dateLong: null, dateIso: null }
  return {
    date,
    dateLabel: formatInspectionDay(date),
    dateLong: formatLongDate(date),
    dateIso: date.toISOString().slice(0, 10),
  }
}

function letterFromCity(grade: string | null): "A" | "B" | "C" | null {
  const code = grade?.trim().toUpperCase() ?? ""
  return code === "A" || code === "B" || code === "C" ? code : null
}

function productionInspection(input: InspectionStatusInput): boolean {
  return Boolean(input.productionInspection) || frozenCtrListingSlug(input.slug) || frozenCtrCamis(input.inspection_camis)
}

function resolveVisits(input: InspectionStatusInput): StatusVisit[] | null {
  if (productionInspection(input)) {
    if (input.visits !== undefined) return input.visits
    const camis = input.inspection_camis?.trim() ?? ""
    if (!/^\d{1,12}$/.test(camis)) return null
    return storedInspection(camis)?.visits ?? null
  }
  const camis = resolveListingCamis(input as ListingInspectionTarget)
  const city = latestInspectionForListing(input as ListingInspectionTarget)
  const history = input.visits !== undefined
    ? input.visits
    : camis
      ? storedInspection(camis)?.visits ?? null
      : null
  if (!city) return history
  const latest: StatusVisit = {
    dateIso: city.inspectionDate,
    score: city.score,
    letter: letterFromCity(city.grade),
  }
  const rest = (history ?? []).filter((visit) => visit.dateIso !== city.inspectionDate)
  return [latest, ...rest]
}

function letterOnFile(letter: "A" | "B" | "C", score: number | null, date: Date | null): LetterOnFile {
  return { letter, score, ...dated(date) }
}

/**
 * Grade code for a placard. Pending listings use Z (or a stored P) so the
 * card does not print the older letter. Callers that omit visits still
 * read the snapshot when a CAMIS is present.
 */
export function displayedGradeCode(
  input: InspectionStatusInput,
  options?: { productionInspection?: boolean }
): string | null {
  if (options?.productionInspection) input = { ...input, productionInspection: true }
  if (inspectionCorrectionFor(input.slug)?.notYetInspected) return null
  const status = currentInspectionStatus(input).status
  if (status === "A" || status === "B" || status === "C") return status
  if (status === "grade pending") {
    const code = (input.inspection_grade ?? "").trim().toUpperCase()
    return code === "P" ? "P" : "Z"
  }
  return input.inspection_grade ?? null
}

export function currentInspectionStatus(input: InspectionStatusInput): CurrentInspectionStatus {
  const correction = inspectionCorrectionFor(input.slug)
  if (correction?.notYetInspected) {
    input = {
      ...input,
      inspection_grade: null,
      inspection_score: null,
      inspection_date: null,
      latest_inspection_date: null,
      latest_inspection_score: null,
      inspection_camis: correction.camis,
      visits: null,
    }
  }
  const visits = resolveVisits(input)
  const pending = pendingReinspection({
    gradeDate: input.inspection_date,
    latestDate: input.latest_inspection_date,
    latestScore: input.latest_inspection_score,
  })
  const storedLetter = exactLetter(input.inspection_grade)
  const storedScore = finiteScore(input.inspection_score)
  const storedDate = parseInspectionDate(input.inspection_date)
  const upper = (input.inspection_grade ?? "").trim().toUpperCase()

  let status: InspectionStatusCode = "none"
  let score = storedScore
  let date = storedDate
  let fromPendingColumns = false
  if (pending) {
    status = "grade pending"
    score = pending.score
    date = parseInspectionDate(input.latest_inspection_date)
    fromPendingColumns = true
  } else if (storedLetter) {
    status = storedLetter
  } else if (upper === "Z" || upper === "P" || storedScore != null) {
    status = "grade pending"
  }

  let dateIso = date ? date.toISOString().slice(0, 10) : null
  const newest = visits?.length
    ? [...visits].sort((a, b) => (a.dateIso < b.dateIso ? 1 : a.dateIso > b.dateIso ? -1 : 0))[0]
    : null
  const historyOverride = Boolean(
    newest
    && newest.score != null
    && (!dateIso || newest.dateIso > dateIso || (newest.dateIso === dateIso && newest.score !== storedScore))
  )
  if (historyOverride && newest && newest.score != null) {
    status = newest.letter ?? "grade pending"
    score = newest.score
    date = parseInspectionDate(newest.dateIso)
    dateIso = date ? date.toISOString().slice(0, 10) : newest.dateIso
  }

  const pendingNewer = status === "grade pending" && (fromPendingColumns || historyOverride)
  const when = dated(date)
  const pendingLine = pendingNewer && when.dateLabel && score != null
    ? `Latest city inspection: ${when.dateLabel}, ${score} points, grade pending re-inspection`
    : null

  let lastLetter: LetterOnFile | null = null
  if (status === "A" || status === "B" || status === "C") {
    lastLetter = letterOnFile(status, score, date)
  } else {
    const candidates: LetterOnFile[] = []
    if (storedLetter) candidates.push(letterOnFile(storedLetter, storedScore, storedDate))
    for (const visit of visits ?? []) {
      if (!visit.letter) continue
      const visitDate = parseInspectionDate(visit.dateIso)
      if (date && visitDate && visitDate.getTime() >= date.getTime()) continue
      candidates.push(letterOnFile(visit.letter, finiteScore(visit.score), visitDate))
    }
    lastLetter = candidates.sort((a, b) => (b.date?.getTime() ?? -1) - (a.date?.getTime() ?? -1))[0] ?? null
  }

  return {
    status,
    score,
    date,
    dateLabel: when.dateLabel,
    dateLong: when.dateLong,
    dateIso: when.dateIso,
    pendingNewer,
    pendingLine,
    lastLetter,
  }
}
