import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { parseInspectionDate } from "@/lib/inspection-dates"
import { formatInspectionDay } from "@/lib/latest-city-inspection"

/**
 * One row per inspection date from NYC Open Data dataset 43nn-pn8j.
 * A date with two different scores or two different letters is left blank
 * rather than picking one. Violation counts are rows that carry a code.
 */
export interface InspectionVisit {
  dateIso: string
  score: number | null
  letter: "A" | "B" | "C" | null
  gradePending: boolean
  violations: number
}

export interface ViolationLine {
  code: string
  critical: string
  summary: string
}

export interface InspectionSeries {
  visits: InspectionVisit[]
  truncated: boolean
  /** Violation rows on the newest inspection date. Absent when the pull was grouped. */
  latestViolationLines?: ViolationLine[]
  /** Newest record_date in the city file for this CAMIS, YYYY-MM-DD. */
  recordDate?: string | null
  /** NYC Open Data inspection_type on the newest inspection date. */
  latestInspectionType?: string | null
}

export type InspectionTrend = "better" | "worse" | "same"

export interface InspectionHistoryLine {
  dateIso: string
  line: string
  score: number | null
  gradeLabel: string
  violations: number
}

export interface InspectionGlance {
  statusLabel: string
  score: number | null
  dateLabel: string | null
  dateIso: string | null
  inspectionCount: number | null
  inspectionCountLabel: string
  trend: InspectionTrend | null
  previousScore: number | null
  trendLabel: string
  summary: string
  latestViolations: number | null
  history: InspectionHistoryLine[]
  hostPermit: boolean
}

const ROW_LIMIT = 5000

function textField(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim()
    return trimmed ? trimmed : null
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

function finiteScore(value: unknown): number | null {
  const raw = textField(value)
  if (raw == null) return null
  const score = Number(raw)
  if (!Number.isFinite(score)) return null
  return Math.trunc(score)
}

export function reduceInspectionRows(rows: unknown[], limit = ROW_LIMIT): InspectionSeries {
  const truncated = rows.length >= limit
  type Acc = {
    scores: Set<number>
    letters: Set<"A" | "B" | "C">
    pending: boolean
    violations: number
  }
  const byDate = new Map<string, Acc>()
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const record = row as Record<string, unknown>
    const iso = textField(record.inspection_date)?.slice(0, 10) ?? ""
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue
    let acc = byDate.get(iso)
    if (!acc) {
      acc = { scores: new Set(), letters: new Set(), pending: false, violations: 0 }
      byDate.set(iso, acc)
    }
    const score = finiteScore(record.score)
    if (score != null) acc.scores.add(score)
    const grade = textField(record.grade)?.toUpperCase()
    if (grade === "A" || grade === "B" || grade === "C") acc.letters.add(grade)
    else if (grade === "Z" || grade === "P") acc.pending = true
    const counted = finiteScore(record.violations)
    if (counted != null && counted >= 0) acc.violations += counted
    else if (textField(record.violation_code)) acc.violations += 1
  }
  const visits: InspectionVisit[] = []
  for (const [dateIso, acc] of byDate) {
    visits.push({
      dateIso,
      score: acc.scores.size === 1 ? [...acc.scores][0] : null,
      letter: acc.letters.size === 1 ? [...acc.letters][0] : null,
      gradePending: acc.letters.size === 0 && acc.pending,
      violations: acc.violations,
    })
  }
  visits.sort((a, b) => (a.dateIso < b.dateIso ? 1 : a.dateIso > b.dateIso ? -1 : 0))
  return { visits, truncated }
}

function visitStatus(visit: Pick<InspectionVisit, "letter" | "gradePending" | "score">): string {
  if (visit.letter) return `Grade ${visit.letter}`
  if (visit.gradePending || visit.score != null) return "Grade pending"
  return "No letter"
}

function historyLine(visit: InspectionVisit): string {
  const date = parseInspectionDate(visit.dateIso)
  const when = date ? formatInspectionDay(date) : visit.dateIso
  const noun = visit.violations === 1 ? "violation" : "violations"
  const detail = [
    visit.score != null ? `score ${visit.score}` : null,
    visitStatus(visit),
    `${visit.violations} ${noun}`,
  ].filter((part): part is string => Boolean(part))
  return `${when}: ${detail.join(", ")}`
}

function compareScores(current: number, previous: number): InspectionTrend {
  if (current < previous) return "better"
  if (current > previous) return "worse"
  return "same"
}

function previousScoredVisit(visits: InspectionVisit[] | null, displayedIso: string | null): InspectionVisit | null {
  if (!visits || !displayedIso) return null
  const earlier = visits.filter((visit) => visit.dateIso < displayedIso && visit.score != null)
  return earlier[0] ?? null
}

export function buildInspectionGlance(input: {
  grade: string | null
  score: number | null
  inspectionDate: string | null
  latestInspectionDate?: string | null
  latestInspectionScore?: number | null
  visits: InspectionVisit[] | null
  /** Null when the city file was not queried or the pull was truncated. */
  inspectionCount: number | null
  hostPermit?: boolean
}): InspectionGlance {
  const hostPermit = Boolean(input.hostPermit)
  const current = currentInspectionStatus({
    inspection_grade: input.grade,
    inspection_score: input.score,
    inspection_date: input.inspectionDate,
    latest_inspection_date: input.latestInspectionDate,
    latest_inspection_score: input.latestInspectionScore,
    visits: input.visits,
  })
  const letter = current.status === "A" || current.status === "B" || current.status === "C" ? current.status : null
  const code = input.grade?.trim().toUpperCase() || ""
  const score = current.score
  const dateLabel = current.dateLabel
  const dateIso = current.dateIso
  let statusLabel = "No grade on file"
  if (letter) statusLabel = `Grade ${letter}`
  else if (current.status === "grade pending") statusLabel = "Grade pending"
  else if (code === "N") statusLabel = "Not yet graded"

  const visits = input.visits
    ? [...input.visits].sort((a, b) => (a.dateIso < b.dateIso ? 1 : a.dateIso > b.dateIso ? -1 : 0))
    : null

  const priorVisit = previousScoredVisit(visits, dateIso)
  let previousScore = priorVisit?.score ?? null
  if (previousScore == null && current.pendingNewer && input.score != null && visits == null) {
    previousScore = input.score
  }
  const trend = score != null && previousScore != null ? compareScores(score, previousScore) : null
  const shownCount = input.inspectionCount === 0 && (score != null || dateLabel) ? null : input.inspectionCount

  const displayedVisit = dateIso && visits
    ? visits.find((visit) => visit.dateIso === dateIso) ?? null
    : null
  const latestViolations = displayedVisit ? displayedVisit.violations : null

  const history = (visits ?? []).map((visit) => {
    const current = visit.dateIso === dateIso
    const shown = current
      ? {
          ...visit,
          score,
          letter,
          gradePending: !letter && statusLabel === "Grade pending",
        }
      : visit
    return {
      dateIso: visit.dateIso,
      line: historyLine(shown),
      score: shown.score,
      gradeLabel: visitStatus(shown),
      violations: visit.violations,
    }
  })

  let trendLabel = "No earlier scored inspection to compare"
  if (trend === "better" && previousScore != null && score != null) {
    trendLabel = `Better (score ${score} vs ${previousScore}; lower is better)`
  } else if (trend === "worse" && previousScore != null && score != null) {
    trendLabel = `Worse (score ${score} vs ${previousScore})`
  } else if (trend === "same" && score != null) {
    trendLabel = `Same (score ${score} on both inspections)`
  }

  const inspectionCountLabel = shownCount == null
    ? "Not in the record we store"
    : shownCount.toLocaleString("en-US")

  const where = hostPermit ? " on the host kitchen permit" : ""
  let summary: string
  if (score == null && !dateLabel) {
    summary = hostPermit
      ? "No NYC DOHMH inspection date or score is stored on the host kitchen permit."
      : "No NYC DOHMH inspection date or score is stored for this listing."
  } else {
    let sentence = `Latest NYC DOHMH inspection${where}`
    if (dateLabel && score != null) sentence += ` on ${dateLabel} scored ${score}`
    else if (dateLabel) sentence += ` was on ${dateLabel}`
    else if (score != null) sentence += ` scored ${score}`
    if (statusLabel === "Grade pending") sentence += " (grade pending)"
    else if (letter) sentence += ` (${statusLabel})`
    if (trend === "same" && previousScore != null) {
      sentence += `, the same as the previous inspection score of ${previousScore}`
    } else if (trend === "better" && previousScore != null) {
      sentence += `, better than the previous inspection score of ${previousScore}`
    } else if (trend === "worse" && previousScore != null) {
      sentence += `, worse than the previous inspection score of ${previousScore}`
    }
    if (shownCount != null) {
      const noun = shownCount === 1 ? "inspection" : "inspections"
      sentence += `, across ${shownCount.toLocaleString("en-US")} ${noun} on record`
    }
    summary = `${sentence}.`
  }

  return {
    statusLabel,
    score,
    dateLabel,
    dateIso,
    inspectionCount: shownCount,
    inspectionCountLabel,
    trend,
    previousScore,
    trendLabel,
    summary,
    latestViolations,
    history,
    hostPermit,
  }
}

export function violationCounts(lines: ViolationLine[]): {
  critical: number
  notCritical: number
  other: number
  total: number
} {
  let critical = 0
  let notCritical = 0
  let other = 0
  for (const line of lines) {
    const flag = line.critical.trim().toLowerCase()
    if (flag === "critical") critical += 1
    else if (flag === "not critical") notCritical += 1
    else other += 1
  }
  return { critical, notCritical, other, total: lines.length }
}

/**
 * Sentence after the latest-inspection paragraph.
 * Null means the city file has earlier visits, so the page must not claim
 * those visits are missing.
 */
export function inspectionHistoryNote(historyVisits: number | null): string | null {
  if (historyVisits == null) {
    return "This is the most recent inspection we hold. We do not store earlier visits, so we cannot show a trend."
  }
  if (historyVisits > 1) return null
  if (historyVisits === 1) return "This is the only inspection date in the NYC Open Data file for this CAMIS."
  return "NYC Open Data did not return another inspection date for this CAMIS."
}

const SUMMARY_CAP = 240

function violationSummary(value: string | null, fullText = false): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim()
  if (fullText || text.length <= SUMMARY_CAP) return text
  return `${text.slice(0, SUMMARY_CAP - 1).trimEnd()}…`
}

/** Violation rows on the newest inspection date in a 43nn-pn8j pull. */
export function latestViolationLines(
  rows: unknown[],
  options: { fullText?: boolean } = {}
): { lines: ViolationLine[]; recordDate: string | null } {
  let newest = ""
  let recordDate: string | null = null
  const dated: Array<{ iso: string; line: ViolationLine }> = []
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const record = row as Record<string, unknown>
    const iso = textField(record.inspection_date)?.slice(0, 10) ?? ""
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue
    if (iso > newest) newest = iso
    const recorded = textField(record.record_date)?.slice(0, 10) ?? ""
    if (/^\d{4}-\d{2}-\d{2}$/.test(recorded) && (!recordDate || recorded > recordDate)) recordDate = recorded
    const code = textField(record.violation_code)
    if (!code) continue
    dated.push({
      iso,
      line: {
        code,
        critical: textField(record.critical_flag) ?? "Not Applicable",
        summary: violationSummary(textField(record.violation_description), Boolean(options.fullText)),
      },
    })
  }
  const lines = dated.filter((row) => row.iso === newest).map((row) => row.line)
  lines.sort((a, b) => a.code.localeCompare(b.code) || a.summary.localeCompare(b.summary))
  return { lines, recordDate }
}

/** inspection_type on the newest inspection date. Null when the city file omitted it. */
export function latestInspectionType(rows: unknown[]): string | null {
  let newest = ""
  const types = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const record = row as Record<string, unknown>
    const iso = textField(record.inspection_date)?.slice(0, 10) ?? ""
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue
    if (iso > newest) {
      newest = iso
      types.clear()
    }
    if (iso !== newest) continue
    const type = textField(record.inspection_type)
    if (type) types.add(type)
  }
  if (types.size === 1) return [...types][0]
  if (types.size > 1) return [...types].sort((a, b) => a.localeCompare(b)).join("; ")
  return null
}

/** Grade phrase for the meta description, using the same inspection the glance shows. */
export function descriptionFacts(glance: InspectionGlance): {
  dateLabel: string | null
  score: number | null
  gradeBit: string | null
} {
  const gradeBit = glance.statusLabel === "Grade pending"
    ? "grade pending"
    : glance.statusLabel.startsWith("Grade ")
      ? glance.statusLabel
      : glance.score != null || glance.dateLabel
        ? "grade pending"
        : null
  return { dateLabel: glance.dateLabel, score: glance.score, gradeBit }
}

/** FAQ answer for "Is {name} clean?" Uses the glance sentence and adds no new numbers. */
export function cleanInspectionAnswer(name: string, summary: string, hostPermit: boolean): string {
  const verdict = hostPermit
    ? `The score is on the host kitchen permit, not a separate ${name} inspection. It is not a verdict that the restaurant is clean.`
    : "That figure counts NYC DOHMH violation points. It is not a verdict that the restaurant is clean."
  return `${summary} ${verdict}`
}
