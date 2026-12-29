import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { dohmhSourceUrl } from "@/lib/dohmh-source-url"

/** Same action strings as dataset 43nn-pn8j. Copied here to avoid a load cycle. */
export const CLOSED_ACTION =
  "Establishment Closed by DOHMH. Violations were cited in the following area(s) and those requiring immediate action were addressed."
export const RECLOSED_ACTION = "Establishment re-closed by DOHMH."
export const REOPENED_ACTION = "Establishment re-opened by DOHMH."
export const DOHMH_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"

/**
 * Latest-action closure rule for NYC DOHMH dataset 43nn-pn8j.
 * A listing is closed with no reopening when the newest inspection day
 * is a closure action and no later reopening or non-closure inspection
 * is on file. Computed from inspection rows. No database write.
 */

export interface InspectionActionRow {
  inspectionDate?: string | null
  inspection_date?: string | null
  action?: string | null
  grade?: string | null
}

export interface ClosureStatus {
  closedNoReopen: boolean
  /** YYYY-MM-DD of the closure inspection, when closedNoReopen is true. */
  closureDate: string | null
  latestDate: string | null
  latestAction: string | null
}

export const CLOSURE_STATUS_CACHE_TAG = "dohmh-closure-status"
export const CLOSURE_STATUS_REVALIDATE_SECONDS = 86_400

const EMPTY_STATUS: ClosureStatus = {
  closedNoReopen: false,
  closureDate: null,
  latestDate: null,
  latestAction: null,
}

function calendarDay(value: string | null | undefined): string | null {
  const parsed = parseInspectionDate(value ?? null)
  if (!parsed) return null
  const iso = parsed.toISOString().slice(0, 10)
  if (iso.startsWith("1900-")) return null
  return iso
}

function rowDay(row: InspectionActionRow): string | null {
  return calendarDay(row.inspectionDate ?? row.inspection_date ?? null)
}

function rowAction(row: InspectionActionRow): string {
  return (row.action ?? "").trim()
}

/** Closure actions in the city file, including the long "Closed by DOHMH" string. */
export function isClosureAction(action: string | null | undefined): boolean {
  const value = (action ?? "").trim()
  if (!value) return false
  if (value === CLOSED_ACTION || value === RECLOSED_ACTION) return true
  if (value.startsWith("Establishment Closed by DOHMH")) return true
  if (value.startsWith("Establishment re-closed by DOHMH")) return true
  return false
}

export function isReopenAction(action: string | null | undefined): boolean {
  const value = (action ?? "").trim()
  if (!value) return false
  if (value === REOPENED_ACTION) return true
  return value.toLowerCase().includes("re-opened")
}

function isGradedLetter(grade: string | null | undefined): boolean {
  const code = (grade ?? "").trim().toUpperCase()
  return code === "A" || code === "B" || code === "C"
}

/**
 * Walk inspection rows for one CAMIS. The newest calendar day wins.
 * A reopen action, a later non-closure inspection, or a later graded
 * inspection clears the closed status.
 */
export function closureStatusFromRows(rows: readonly InspectionActionRow[]): ClosureStatus {
  const byDay = new Map<string, InspectionActionRow[]>()
  for (const row of rows) {
    const day = rowDay(row)
    if (!day) continue
    const list = byDay.get(day) ?? []
    list.push(row)
    byDay.set(day, list)
  }
  if (byDay.size === 0) return EMPTY_STATUS

  const days = [...byDay.keys()].sort()
  const latestDate = days[days.length - 1]
  const latestRows = byDay.get(latestDate) ?? []
  const latestAction = latestRows.map(rowAction).find((action) => action) ?? null

  if (latestRows.some((row) => isReopenAction(row.action))) {
    return { closedNoReopen: false, closureDate: null, latestDate, latestAction }
  }

  const latestHasClosure = latestRows.some((row) => isClosureAction(row.action))
  const latestHasNonClosure = latestRows.some((row) => {
    const action = rowAction(row)
    if (!action) return isGradedLetter(row.grade)
    return !isClosureAction(action)
  })
  if (!latestHasClosure || latestHasNonClosure) {
    return { closedNoReopen: false, closureDate: null, latestDate, latestAction }
  }

  let closureDate = latestDate
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i]
    const dayRows = byDay.get(day) ?? []
    if (dayRows.some((row) => isReopenAction(row.action))) break
    if (dayRows.some((row) => isClosureAction(row.action))) {
      closureDate = day
      continue
    }
    break
  }

  return {
    closedNoReopen: true,
    closureDate,
    latestDate,
    latestAction,
  }
}

export function isClosedNoReopenFromRows(rows: readonly InspectionActionRow[]): boolean {
  return closureStatusFromRows(rows).closedNoReopen
}

export function formatClosureNoticeDate(isoDay: string | null | undefined): string | null {
  const parsed = parseInspectionDate(isoDay ?? null)
  if (!parsed) return null
  return formatLongDate(parsed)
}

/**
 * Neutral sourced notice. Dates come from the closure inspection and the
 * city-file record day. Callers must not pass today's clock date.
 */
export function closureNoticeText(closureDateIso: string, checkedOnIso: string): string | null {
  const closedOn = formatClosureNoticeDate(closureDateIso)
  const checkedOn = formatClosureNoticeDate(checkedOnIso)
  if (!closedOn || !checkedOn) return null
  return `Closed by the NYC Health Department on ${closedOn}; no reopening inspection on record as of ${checkedOn}.`
}

export function closureNoticeSourceUrl(input: { name: string; camis?: string | null }): string {
  const camis = input.camis?.trim()
  if (camis && /^\d+$/.test(camis)) return dohmhSourceUrl({ name: input.name, camis })
  return DOHMH_DATASET_URL
}

export function closureNoticeSourceLabel(camis: string | null | undefined): string {
  const id = camis?.trim() ?? ""
  if (id && /^\d+$/.test(id)) return `NYC DOHMH inspection record, CAMIS ${id}`
  return "NYC DOHMH inspection dataset 43nn-pn8j"
}
