/**
 * Closure and reopening counts from DOHMH dataset 43nn-pn8j.
 * An event is one CAMIS, one inspection date, and one action. The same
 * definition is used by src/scripts/pull-inspection-series.ts.
 * A same-day closure and re-closure is two events and one restaurant.
 */
import ntaNames from "@/data/nta-2010-names.json"
import { addressKeyFromDohmh, addressKeyFromListing, normalizeBorough, normalizePlaceName } from "@/lib/dohmh-grade"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { DESCRIPTION_MAX, TITLE_MAX } from "@/lib/seo-titles"
import { boroughToSlug, spokenBorough } from "@/lib/utils"

export const DOHMH_DATASET_ID = "43nn-pn8j"
export const DOHMH_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
export const DOHMH_SODA_URL = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"

export const CLOSED_ACTION =
  "Establishment Closed by DOHMH. Violations were cited in the following area(s) and those requiring immediate action were addressed."
export const RECLOSED_ACTION = "Establishment re-closed by DOHMH."
export const REOPENED_ACTION = "Establishment re-opened by DOHMH."

export const CLOSURE_ACTIONS = [CLOSED_ACTION, RECLOSED_ACTION] as const
export const BOROUGHS = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"] as const
export const SERIES_START = "2025-01"
export const CLOSURES_HUB_PATH = "/data/nyc-restaurant-closures"
export const CLOSURES_HUB_TITLE = "NYC Restaurants Closed by the Health Department This Week"
export const CLOSURES_CSV_PATH = "/data/nyc-restaurant-closures.csv"
export const CLOSURES_REVALIDATE_SECONDS = 86400
export const CLOSURES_CACHE_TAG = "dohmh-closures"
export const CLOSURES_UNAVAILABLE_LEAD =
  "NYC closure data is temporarily unavailable. The city file did not respond, so no closure count is shown."
export const CLOSURES_UNAVAILABLE_DESCRIPTION =
  "NYC closure data is temporarily unavailable. Health Department closures from NYC Open Data dataset 43nn-pn8j are listed when the city file responds."
export const CLOSURES_UNAVAILABLE_BODY = "NYC closure data is temporarily unavailable.\n"
/** Inclusive window ending on the file's record date. */
export const CLOSURE_BOROUGH_WINDOW_DAYS = 90
/** First month on the borough pages' month table. */
export const CLOSURE_BOROUGH_SERIES_START = "2026-09"

const NTA_NAMES = new Map(ntaNames.map((row) => [row.code, row.name]))
const MISSING_BOROUGH = "Missing borough code"

export interface ClosureSourceRow {
  camis: string
  inspectionDate: string
  action: string
  boro?: string | null
  dba?: string | null
  building?: string | null
  street?: string | null
  zipcode?: string | null
  nta?: string | null
}

export interface ClosureEvent {
  camis: string
  dba: string
  borough: string
  /** YYYY-MM-DD */
  closureDate: string
  action: string
  building: string | null
  street: string | null
  zip: string | null
  reopened: boolean
  /** YYYY-MM-DD, when the file has a later reopening before the next closure. */
  reopenedDate: string | null
  /** 2010 NTA name from the closure row, or the published listing's neighborhood when the row has none. */
  neighborhood: string | null
  listingName: string | null
  listingPath: string | null
}

export interface BoroughClosureCount {
  name: string
  events: number
  restaurants: number
}

export interface MonthClosures {
  month: string
  events: number
  restaurants: number
  reopenings: number
  byBorough: BoroughClosureCount[]
}

export interface ClosuresReport {
  datasetId: typeof DOHMH_DATASET_ID
  datasetUrl: string
  recordDate: string
  recordDateLabel: string
  recordDay: string
  inspectionMax: string
  inspectionMaxLabel: string
  inspectionMaxDay: string
  seriesStart: typeof SERIES_START
  before2025Events: number
  before2025Restaurants: number
  /** Last month in the series with at least one closure event. */
  latestMonth: string | null
  months: MonthClosures[]
  events: ClosureEvent[]
}

export interface ListingRef {
  slug: string
  name: string
  borough: string | null
  address: string | null
  inspectionCamis: string | null
  neighborhood?: string | null
}

export function nycCalendarDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

export function addCalendarDays(isoDay: string, days: number): string {
  const [year, month, day] = isoDay.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function lastDayOfMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const date = new Date(Date.UTC(year, monthNumber, 0))
  return date.toISOString().slice(0, 10)
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number)
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)))
}

export function dayLabel(isoDay: string): string {
  const date = parseInspectionDate(isoDay)
  if (!date) throw new Error(`bad closure date ${isoDay}`)
  return formatLongDate(date)
}

/** "Nov 25". Used in the hub description so the last 7 days lead the snippet. */
export function shortDayLabel(isoDay: string): string {
  const date = parseInspectionDate(isoDay)
  if (!date) throw new Error(`bad closure date ${isoDay}`)
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date)
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

export function closureMonthPath(month: string): string {
  return `/data/nyc-restaurant-closures-${month}`
}

export function parseClosureMonthSlug(slug: string): string | null {
  const match = /^nyc-restaurant-closures-(\d{4})-(\d{2})$/.exec(slug)
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return `${match[1]}-${match[2]}`
}

/** January 2025 through the current month in America/New_York. */
export function closureMonthIsServed(month: string, now = new Date()): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return false
  const current = nycCalendarDay(now).slice(0, 7)
  return month >= SERIES_START && month <= current
}

export function closureMonthsThrough(now = new Date()): string[] {
  const end = nycCalendarDay(now).slice(0, 7)
  const months: string[] = []
  let year = 2025
  let month = 1
  for (;;) {
    const key = `${year}-${String(month).padStart(2, "0")}`
    if (key > end) break
    months.push(key)
    month += 1
    if (month === 13) {
      month = 1
      year += 1
    }
    if (year > 2100) break
  }
  return months
}

export function closurePagePaths(dryRun: boolean): readonly string[] {
  if (dryRun) return []
  return [CLOSURES_HUB_PATH, "/data/[slug]"]
}

export function actionLabel(action: string): "Closed" | "Re-closed" {
  return action === RECLOSED_ACTION ? "Re-closed" : "Closed"
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function calendarDay(iso: string): string {
  return iso.slice(0, 10)
}

function eventKey(camis: string, inspectionDate: string, action: string): string {
  return `${camis}|${inspectionDate}|${action}`
}

function boroughName(value: string | null | undefined): string {
  const trimmed = value?.trim()
  if (trimmed && (BOROUGHS as readonly string[]).includes(trimmed)) return trimmed
  return MISSING_BOROUGH
}

function dateLabelFromIso(iso: string): string {
  return dayLabel(calendarDay(iso))
}

interface Draft {
  camis: string
  dba: string
  borough: string
  closureDate: string
  action: string
  building: string | null
  street: string | null
  zip: string | null
  nta: string | null
}

function preferDraft(current: Draft, row: ClosureSourceRow): Draft {
  const dba = blankToNull(row.dba)
  const building = blankToNull(row.building)
  const street = blankToNull(row.street)
  const zip = blankToNull(row.zipcode)
  const next: Draft = {
    ...current,
    dba: current.dba || dba || "",
    building: current.building ?? building,
    street: current.street ?? street,
    zip: current.zip ?? zip,
    nta: current.nta ?? blankToNull(row.nta),
  }
  if (current.borough === MISSING_BOROUGH) next.borough = boroughName(row.boro)
  if (dba && (!current.dba || dba.localeCompare(current.dba) < 0)) next.dba = dba
  return next
}

export function aggregateClosureRows(rows: ClosureSourceRow[]): Pick<
  ClosuresReport,
  "before2025Events" | "before2025Restaurants" | "latestMonth" | "months" | "events"
> & { seriesStart: typeof SERIES_START } {
  const beforeRestaurants = new Set<string>()
  const beforeEvents = new Set<string>()
  const monthEvents = new Map<string, Set<string>>()
  const monthRestaurants = new Map<string, Set<string>>()
  const monthReopenings = new Map<string, Set<string>>()
  const boroughEvents = new Map<string, Map<string, Set<string>>>()
  const boroughRestaurants = new Map<string, Map<string, Set<string>>>()
  const drafts = new Map<string, Draft>()
  const reopensByCamis = new Map<string, Set<string>>()

  for (const row of rows) {
    if (!row.camis || !row.inspectionDate || !row.action) continue
    const day = calendarDay(row.inspectionDate)
    const month = day.slice(0, 7)
    const key = eventKey(row.camis, row.inspectionDate, row.action)
    const borough = boroughName(row.boro)
    if (row.action === REOPENED_ACTION) {
      if (month >= SERIES_START) {
        const set = monthReopenings.get(month) ?? new Set<string>()
        set.add(key)
        monthReopenings.set(month, set)
        const days = reopensByCamis.get(row.camis) ?? new Set<string>()
        days.add(day)
        reopensByCamis.set(row.camis, days)
      }
      continue
    }
    if (!CLOSURE_ACTIONS.includes(row.action as (typeof CLOSURE_ACTIONS)[number])) continue
    if (month < SERIES_START) {
      beforeEvents.add(key)
      beforeRestaurants.add(row.camis)
      continue
    }
    const events = monthEvents.get(month) ?? new Set<string>()
    events.add(key)
    monthEvents.set(month, events)
    const restaurants = monthRestaurants.get(month) ?? new Set<string>()
    restaurants.add(row.camis)
    monthRestaurants.set(month, restaurants)
    const byBoroughEvents = boroughEvents.get(month) ?? new Map<string, Set<string>>()
    const boroughEventSet = byBoroughEvents.get(borough) ?? new Set<string>()
    boroughEventSet.add(key)
    byBoroughEvents.set(borough, boroughEventSet)
    boroughEvents.set(month, byBoroughEvents)
    const byBoroughRestaurants = boroughRestaurants.get(month) ?? new Map<string, Set<string>>()
    const boroughRestaurantSet = byBoroughRestaurants.get(borough) ?? new Set<string>()
    boroughRestaurantSet.add(row.camis)
    byBoroughRestaurants.set(borough, boroughRestaurantSet)
    boroughRestaurants.set(month, byBoroughRestaurants)
    const draft = drafts.get(key)
    const next: Draft = {
      camis: row.camis,
      dba: blankToNull(row.dba) ?? "",
      borough,
      closureDate: day,
      action: row.action,
      building: blankToNull(row.building),
      street: blankToNull(row.street),
      zip: blankToNull(row.zipcode),
      nta: blankToNull(row.nta),
    }
    drafts.set(key, draft ? preferDraft(draft, row) : next)
  }

  const closuresByCamis = new Map<string, Draft[]>()
  for (const draft of drafts.values()) {
    const list = closuresByCamis.get(draft.camis) ?? []
    list.push(draft)
    closuresByCamis.set(draft.camis, list)
  }
  for (const list of closuresByCamis.values()) {
    list.sort((a, b) => a.closureDate.localeCompare(b.closureDate) || a.action.localeCompare(b.action))
  }

  const events: ClosureEvent[] = [...drafts.values()]
    .map((draft) => {
      const sequence = closuresByCamis.get(draft.camis) ?? []
      const index = sequence.findIndex((item) => item.closureDate === draft.closureDate && item.action === draft.action)
      const nextClosure = sequence.slice(index + 1).find((item) => item.closureDate > draft.closureDate)
      const reopenDays = [...(reopensByCamis.get(draft.camis) ?? [])].sort()
      const reopenedDate =
        reopenDays.find((day) => day > draft.closureDate && (!nextClosure || day < nextClosure.closureDate)) ?? null
      return {
        camis: draft.camis,
        dba: draft.dba,
        borough: draft.borough,
        closureDate: draft.closureDate,
        action: draft.action,
        building: draft.building,
        street: draft.street,
        zip: draft.zip,
        reopened: reopenedDate !== null,
        reopenedDate,
        neighborhood: neighborhoodFromNta(draft.nta),
        listingName: null,
        listingPath: null,
      }
    })
    .sort((a, b) => a.closureDate.localeCompare(b.closureDate) || a.dba.localeCompare(b.dba) || a.camis.localeCompare(b.camis))

  const monthKeys = [...new Set([...monthEvents.keys(), ...monthReopenings.keys()])].sort()
  const months: MonthClosures[] = monthKeys.map((month) => {
    const names = new Set<string>(BOROUGHS)
    for (const name of boroughEvents.get(month)?.keys() ?? []) names.add(name)
    const ordered = [...BOROUGHS, ...[...names].filter((name) => !(BOROUGHS as readonly string[]).includes(name)).sort()]
    return {
      month,
      events: monthEvents.get(month)?.size ?? 0,
      restaurants: monthRestaurants.get(month)?.size ?? 0,
      reopenings: monthReopenings.get(month)?.size ?? 0,
      byBorough: ordered.map((name) => ({
        name,
        events: boroughEvents.get(month)?.get(name)?.size ?? 0,
        restaurants: boroughRestaurants.get(month)?.get(name)?.size ?? 0,
      })),
    }
  })
  const latestMonth = [...months].reverse().find((month) => month.events > 0)?.month ?? null
  return {
    seriesStart: SERIES_START,
    before2025Events: beforeEvents.size,
    before2025Restaurants: beforeRestaurants.size,
    latestMonth,
    months,
    events,
  }
}

export function buildClosuresReport(
  rows: ClosureSourceRow[],
  meta: { recordDate: string; inspectionMax: string }
): ClosuresReport {
  const recordDay = calendarDay(meta.recordDate)
  const inspectionMaxDay = calendarDay(meta.inspectionMax)
  if (!parseInspectionDate(recordDay) || !parseInspectionDate(inspectionMaxDay)) {
    throw new Error("DOHMH closure file is missing a record date or inspection date")
  }
  return {
    datasetId: DOHMH_DATASET_ID,
    datasetUrl: DOHMH_DATASET_URL,
    recordDate: meta.recordDate,
    recordDateLabel: dateLabelFromIso(meta.recordDate),
    recordDay,
    inspectionMax: meta.inspectionMax,
    inspectionMaxLabel: dateLabelFromIso(meta.inspectionMax),
    inspectionMaxDay,
    ...aggregateClosureRows(rows),
  }
}

export function monthSummary(report: Pick<ClosuresReport, "months">, month: string): MonthClosures {
  return (
    report.months.find((row) => row.month === month) ?? {
      month,
      events: 0,
      restaurants: 0,
      reopenings: 0,
      byBorough: BOROUGHS.map((name) => ({ name, events: 0, restaurants: 0 })),
    }
  )
}

export function monthNeedsSoFar(month: string, inspectionMaxDay: string, now = new Date()): boolean {
  if (month === nycCalendarDay(now).slice(0, 7)) return true
  return inspectionMaxDay < lastDayOfMonth(month)
}

export function leadMonth(report: Pick<ClosuresReport, "months" | "inspectionMaxDay">, now = new Date()): string {
  const current = nycCalendarDay(now).slice(0, 7)
  const currentRow = report.months.find((row) => row.month === current)
  if ((currentRow && currentRow.events > 0) || report.inspectionMaxDay.slice(0, 7) === current) return current
  return [...report.months].reverse().find((row) => row.events > 0)?.month ?? current
}

export function closuresAnswer(input: {
  month: string
  events: number
  soFar: boolean
  recordDateLabel: string
}): string {
  const soFar = input.soFar ? " so far" : ""
  const text = `${monthLabel(input.month)} has ${input.events.toLocaleString("en-US")} closure events${soFar} on the active file, NYC Open Data dataset ${DOHMH_DATASET_ID}, record date ${input.recordDateLabel}.`
  if (wordCount(text) > 40) throw new Error(`closures answer is ${wordCount(text)} words`)
  return text
}

export function monthAnswer(report: ClosuresReport, month: string, now = new Date()): string {
  const summary = monthSummary(report, month)
  return closuresAnswer({
    month,
    events: summary.events,
    soFar: monthNeedsSoFar(month, report.inspectionMaxDay, now),
    recordDateLabel: report.recordDateLabel,
  })
}

function boroughLeadAnswer(summary: MonthClosures, label: string): string {
  const ranked = [...summary.byBorough].sort((a, b) => b.events - a.events || a.name.localeCompare(b.name))
  const top = ranked[0]
  if (!top || summary.events === 0) {
    return `${label} has no closure events in this file, so no borough leads.`
  }
  const leaders = ranked.filter((row) => row.events === top.events)
  const eventNoun = top.events === 1 ? "event" : "events"
  const restaurantNoun = top.restaurants === 1 ? "restaurant" : "restaurants"
  if (leaders.length === 1) {
    return `${top.name} has the most closure events in ${label}: ${top.events.toLocaleString("en-US")} ${eventNoun} at ${top.restaurants.toLocaleString("en-US")} ${restaurantNoun}.`
  }
  const names = leaders.map((row) => row.name)
  const list = names.length === 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
  return `${list} are tied for the most closure events in ${label}, with ${top.events.toLocaleString("en-US")} ${eventNoun} each.`
}

/** Question headings and FAQPage copy for one month, from that month's rows. */
export function closureMonthFaqs(report: ClosuresReport, month: string, now = new Date()): ClosureFaq[] {
  const summary = monthSummary(report, month)
  const label = monthLabel(month)
  const reopenNoun = summary.reopenings === 1 ? "reopening event" : "reopening events"
  return [
    {
      question: `How many NYC restaurants closed in ${label}?`,
      answer: `${monthAnswer(report, month, now)} That is ${summary.restaurants.toLocaleString("en-US")} unique ${summary.restaurants === 1 ? "restaurant" : "restaurants"}.`,
    },
    {
      question: `Which borough had the most restaurant closures in ${label}?`,
      answer: boroughLeadAnswer(summary, label),
    },
    {
      question: `How many restaurants reopened in ${label}?`,
      answer: `${label} has ${summary.reopenings.toLocaleString("en-US")} ${reopenNoun} in this file. A reopening is an “Establishment re-opened by DOHMH” action. It is not a closure event.`,
    },
  ]
}

export function coverageSentence(report: ClosuresReport, month: string, now = new Date()): string {
  const current = nycCalendarDay(now).slice(0, 7)
  if (month === current) {
    return `${monthLabel(month)} is the current month, counted so far. Newest inspection_date in the file: ${report.inspectionMaxLabel}. Record date ${report.recordDateLabel}.`
  }
  if (report.inspectionMaxDay < lastDayOfMonth(month)) {
    return `Newest inspection_date in the file: ${report.inspectionMaxLabel}. That date is before the last day of ${monthLabel(month)}. Record date ${report.recordDateLabel}.`
  }
  return `Newest inspection_date in the file: ${report.inspectionMaxLabel}. Record date ${report.recordDateLabel}.`
}

export function recentClosureWindow(recordDay: string): { start: string; end: string } {
  return { start: addCalendarDays(recordDay, -6), end: recordDay }
}

export function eventsInWindow(events: ClosureEvent[], start: string, end: string): ClosureEvent[] {
  return events
    .filter((event) => event.closureDate >= start && event.closureDate <= end)
    .sort((a, b) => b.closureDate.localeCompare(a.closureDate) || a.dba.localeCompare(b.dba) || a.camis.localeCompare(b.camis))
}

export function eventsInMonth(events: ClosureEvent[], month: string): ClosureEvent[] {
  return events.filter((event) => event.closureDate.startsWith(`${month}-`))
}

export interface ClosureFaq {
  question: string
  answer: string
}

export function latestClosure(events: ClosureEvent[]): ClosureEvent | null {
  return [...events].sort((a, b) => b.closureDate.localeCompare(a.closureDate) || a.dba.localeCompare(b.dba) || a.camis.localeCompare(b.camis))[0] ?? null
}

/** Count-first line for the hub description. "0 closures Nov 25 to Dec 1; latest Nov 24". */
export function closuresWeekLead(report: ClosuresReport): string {
  const window = recentClosureWindow(report.recordDay)
  const recent = eventsInWindow(report.events, window.start, window.end)
  const count = recent.length
  const noun = count === 1 ? "closure" : "closures"
  const range = `${shortDayLabel(window.start)} to ${shortDayLabel(window.end)}`
  const latest = latestClosure(report.events)
  const latestBit = count === 0 && latest ? `; latest ${shortDayLabel(latest.closureDate)}` : ""
  return `${count.toLocaleString("en-US")} ${noun} ${range}${latestBit}`
}

export function closureBoroughUnavailableDescription(borough: string): string {
  const place = spokenBorough(borough)
  const text = `Closure data for ${place} is temporarily unavailable. NYC Open Data dataset ${DOHMH_DATASET_ID} did not respond.`
  return text.length <= DESCRIPTION_MAX ? text : CLOSURES_UNAVAILABLE_DESCRIPTION
}

export function closureMonthUnavailableDescription(month: string): string {
  const text = `${monthLabel(month)} closure data is temporarily unavailable. NYC Open Data dataset ${DOHMH_DATASET_ID} did not respond.`
  return text.length <= DESCRIPTION_MAX ? text : CLOSURES_UNAVAILABLE_DESCRIPTION
}

/** Source line. A stale file is the last saved city response, not a new count. */
export function closureFreshnessLine(report: Pick<ClosuresReport, "recordDateLabel">, stale: boolean): string {
  if (stale) {
    return `The city file did not respond on this refresh. The rows below are the last saved file from NYC Open Data dataset ${DOHMH_DATASET_ID}, record date ${report.recordDateLabel}.`
  }
  return `Source: NYC Open Data dataset ${DOHMH_DATASET_ID}. Record date ${report.recordDateLabel}. This page refreshes daily.`
}

export function closuresUnavailableResponse(): Response {
  return new Response(CLOSURES_UNAVAILABLE_BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300",
    },
  })
}

export function closuresHubDescription(report: ClosuresReport): string {
  const lead = closuresWeekLead(report)
  const full = `${lead}. NYC Health Department closures on dataset ${DOHMH_DATASET_ID}, record date ${report.recordDateLabel}.`
  if (full.length <= 160) return full
  return lead.length <= 159 ? `${lead}.` : lead
}

/** First paragraph on the hub. The last 7 days, before any month total. */
export function closuresWeekParagraph(report: ClosuresReport): string {
  const window = recentClosureWindow(report.recordDay)
  const recent = eventsInWindow(report.events, window.start, window.end)
  const start = dayLabel(window.start)
  const end = dayLabel(window.end)
  if (recent.length === 0) {
    const latest = latestClosure(report.events)
    const latestSentence = latest
      ? ` The latest closure in this file is ${dayLabel(latest.closureDate)} (${displayName(latest)}).`
      : ""
    return `No NYC restaurant was closed by the Health Department in the last 7 days, ${start} through ${end}.${latestSentence}`
  }
  const shown = recent.slice(0, 8).map((event) => displayName(event))
  const extra = recent.length - shown.length
  const list = extra > 0 ? `${shown.join(", ")}, and ${extra.toLocaleString("en-US")} more` : shown.join(", ")
  const noun = recent.length === 1 ? "closure" : "closures"
  return `In the last 7 days, ${start} through ${end}, the Health Department recorded ${recent.length.toLocaleString("en-US")} ${noun}: ${list}.`
}

export function closureFaqs(report: ClosuresReport, now = new Date()): ClosureFaq[] {
  const month = leadMonth(report, now)
  const summary = monthSummary(report, month)
  return [
    {
      question: "Which NYC restaurants were closed by the health department this week?",
      answer: closuresWeekParagraph(report),
    },
    {
      question: `How many closure events does ${monthLabel(month)} have?`,
      answer: `${monthAnswer(report, month, now)} That is ${summary.events.toLocaleString("en-US")} closure ${summary.events === 1 ? "event" : "events"} at ${summary.restaurants.toLocaleString("en-US")} ${summary.restaurants === 1 ? "restaurant" : "restaurants"}. Separately, the file shows ${summary.reopenings.toLocaleString("en-US")} ${summary.reopenings === 1 ? "reopening event" : "reopening events"}. Inspections in the file run through ${report.inspectionMaxLabel}.`,
    },
    {
      question: "What counts as a closure event?",
      answer: `An event is one CAMIS, one inspection date, and one closure action on NYC Open Data dataset ${DOHMH_DATASET_ID}. The actions are “Establishment Closed by DOHMH…” and “Establishment re-closed by DOHMH.” A same-day closure and re-closure is two events and one restaurant. A reopening is a separate action and is not a closure event.`,
    },
    {
      question: "Does reopened mean the restaurant is open now?",
      answer:
        "Reopened means the active file has an “Establishment re-opened by DOHMH” action for that CAMIS after the closure date and before the next closure. The date is the file's reopening date.",
    },
    {
      question: "Can I cite this page?",
      answer: `Yes. Free to cite, link to this page. The aggregation is CC BY 4.0. Name Eat Real Food NYC and NYC Open Data dataset ${DOHMH_DATASET_ID}. The city file has its own terms.`,
    },
  ]
}

function listingPath(slug: string): string {
  return `/restaurants/${slug}`
}

function uniqueListing(listings: ListingRef[]): ListingRef | null {
  if (listings.length !== 1) return null
  return listings[0]
}

/** Link a closure to one published listing. Ambiguous matches stay unlinked. */
export function matchPublishedListing(event: Pick<ClosureEvent, "camis" | "dba" | "borough" | "building" | "street" | "zip">, listings: ListingRef[]): ListingRef | null {
  const byCamis = listings.filter((listing) => listing.inspectionCamis && listing.inspectionCamis === event.camis)
  if (byCamis.length === 1) return byCamis[0]
  if (byCamis.length === 0) {
    const addressKey = addressKeyFromDohmh({ building: event.building, street: event.street, zip: event.zip })
    if (addressKey) {
      const byAddress = listings.filter((listing) => addressKeyFromListing(listing.address) === addressKey)
      if (byAddress.length === 1) return byAddress[0]
      if (byAddress.length > 1) return null
    }
  }
  const borough = normalizeBorough(event.borough)
  const name = normalizePlaceName(event.dba)
  if (!borough || !name) return null
  const pool = byCamis.length > 1 ? byCamis : listings
  const byName = pool.filter((listing) => {
    const listingBorough = normalizeBorough(listing.borough)
    return listingBorough === borough && normalizePlaceName(listing.name) === name
  })
  return uniqueListing(byName)
}

function pushIndex(map: Map<string, ListingRef[]>, key: string, listing: ListingRef) {
  const list = map.get(key)
  if (list) list.push(listing)
  else map.set(key, [listing])
}

/**
 * Same decisions as matchPublishedListing, with the listing indexes built once.
 * Recomputing a street key per closure per listing blocks static generation.
 */
function matchIndexedListing(
  event: Pick<ClosureEvent, "camis" | "dba" | "borough" | "building" | "street" | "zip">,
  byCamis: Map<string, ListingRef[]>,
  byAddress: Map<string, ListingRef[]>,
  byName: Map<string, ListingRef[]>
): ListingRef | null {
  const camisHits = byCamis.get(event.camis) ?? []
  if (camisHits.length === 1) return camisHits[0]
  if (camisHits.length === 0) {
    const addressKey = addressKeyFromDohmh({ building: event.building, street: event.street, zip: event.zip })
    if (addressKey) {
      const addressHits = byAddress.get(addressKey) ?? []
      if (addressHits.length === 1) return addressHits[0]
      if (addressHits.length > 1) return null
    }
  }
  const borough = normalizeBorough(event.borough)
  const name = normalizePlaceName(event.dba)
  if (!borough || !name) return null
  if (camisHits.length > 1) {
    const named = camisHits.filter((listing) => {
      const listingBorough = normalizeBorough(listing.borough)
      return listingBorough === borough && normalizePlaceName(listing.name) === name
    })
    return uniqueListing(named)
  }
  return uniqueListing(byName.get(`${name}|${borough}`) ?? [])
}

export function applyListingLinks(report: ClosuresReport, listings: ListingRef[]): ClosuresReport {
  const byCamis = new Map<string, ListingRef[]>()
  const byAddress = new Map<string, ListingRef[]>()
  const byName = new Map<string, ListingRef[]>()
  for (const listing of listings) {
    if (listing.inspectionCamis) pushIndex(byCamis, listing.inspectionCamis, listing)
    const addressKey = addressKeyFromListing(listing.address)
    if (addressKey) pushIndex(byAddress, addressKey, listing)
    const borough = normalizeBorough(listing.borough)
    const name = normalizePlaceName(listing.name)
    if (borough && name) pushIndex(byName, `${name}|${borough}`, listing)
  }
  return {
    ...report,
    events: report.events.map((event) => {
      const listing = matchIndexedListing(event, byCamis, byAddress, byName)
      const listingNeighborhood = listing?.neighborhood?.trim() || null
      const neighborhood = event.neighborhood ?? listingNeighborhood
      if (!listing) {
        return neighborhood === event.neighborhood ? event : { ...event, neighborhood }
      }
      return {
        ...event,
        neighborhood,
        listingName: listing.name,
        listingPath: listingPath(listing.slug),
      }
    }),
  }
}

export function displayName(event: Pick<ClosureEvent, "camis" | "dba" | "listingName">): string {
  const raw = event.listingName || event.dba || `CAMIS ${event.camis}`
  return raw
    .replace(/\s*\u2014\s*/g, ": ")
    .replace(/:\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
}

export function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function closuresCsv(report: ClosuresReport): string {
  const header = [
    "record_date",
    "inspection_max",
    "camis",
    "dba",
    "borough",
    "closure_date",
    "action",
    "reopened",
    "reopened_date",
    "listing_name",
    "listing_path",
  ]
  const lines = [header.join(",")]
  for (const event of report.events) {
    lines.push(
      [
        report.recordDay,
        report.inspectionMaxDay,
        event.camis,
        event.dba,
        event.borough,
        event.closureDate,
        actionLabel(event.action),
        event.reopened ? "yes" : "no",
        event.reopenedDate ?? "",
        event.listingName ?? "",
        event.listingPath ?? "",
      ]
        .map(csvCell)
        .join(",")
    )
  }
  return `${lines.join("\n")}\n`
}

export function neighborhoodFromNta(code: string | null | undefined): string | null {
  const trimmed = code?.trim()
  if (!trimmed) return null
  return NTA_NAMES.get(trimmed) ?? null
}

export function closureBoroughPath(borough: string): string {
  return `${CLOSURES_HUB_PATH}/${boroughToSlug(borough)}`
}

export function closureBoroughCsvPath(borough: string): string {
  return `${closureBoroughPath(borough)}.csv`
}

export function closureBoroughFromSlug(slug: string): (typeof BOROUGHS)[number] | null {
  return BOROUGHS.find((name) => boroughToSlug(name) === slug) ?? null
}

export function isClosureBoroughPath(path: string): boolean {
  return BOROUGHS.some((borough) => closureBoroughPath(borough) === path)
}

export function closureBoroughTitle(borough: string): string {
  const name = borough === "Bronx" ? "Bronx" : borough
  const title = `${name} restaurants closed by the Health Department`
  if (title.length > TITLE_MAX) throw new Error(`borough closure title is ${title.length} characters`)
  return title
}

/** H1. The month is the record date's month, the update this file can support. */
export function closureBoroughHeading(borough: string, recordDay: string): string {
  return `Restaurants Closed by the Health Department in ${spokenBorough(borough)} (${monthLabel(recordDay.slice(0, 7))} update)`
}

export function boroughClosureWindow(recordDay: string): { start: string; end: string } {
  return { start: addCalendarDays(recordDay, -(CLOSURE_BOROUGH_WINDOW_DAYS - 1)), end: recordDay }
}

export interface ClosuresNinetyDaySummary {
  start: string
  end: string
  events: number
  restaurants: number
  byBorough: BoroughClosureCount[]
}

/** Last 90 days ending on the file record date. Counts come from report.events only. */
export function closuresNinetyDaySummary(
  report: Pick<ClosuresReport, "events" | "recordDay">,
): ClosuresNinetyDaySummary {
  const window = boroughClosureWindow(report.recordDay)
  const recent = eventsInWindow(report.events, window.start, window.end)
  return {
    start: window.start,
    end: window.end,
    events: recent.length,
    restaurants: new Set(recent.map((event) => event.camis)).size,
    byBorough: BOROUGHS.map((name) => {
      const rows = recent.filter((event) => event.borough === name)
      return {
        name,
        events: rows.length,
        restaurants: new Set(rows.map((event) => event.camis)).size,
      }
    }),
  }
}

export function closuresNinetyDayAnswer(report: ClosuresReport): string {
  const summary = closuresNinetyDaySummary(report)
  const eventNoun = summary.events === 1 ? "closure event" : "closure events"
  const restaurantNoun = summary.restaurants === 1 ? "restaurant" : "restaurants"
  const boroughBits = summary.byBorough
    .map((row) => `${spokenBorough(row.name)} ${row.events.toLocaleString("en-US")}`)
    .join(", ")
  return `In the last 90 days, ${dayLabel(summary.start)} through ${dayLabel(summary.end)}, NYC DOHMH recorded ${summary.events.toLocaleString("en-US")} ${eventNoun} at ${summary.restaurants.toLocaleString("en-US")} ${restaurantNoun} on dataset ${DOHMH_DATASET_ID}, record date ${report.recordDateLabel}. Borough events: ${boroughBits}.`
}

export function closureBoroughMonths(now = new Date()): string[] {
  const end = nycCalendarDay(now).slice(0, 7)
  const months: string[] = []
  let year = Number(CLOSURE_BOROUGH_SERIES_START.slice(0, 4))
  let month = Number(CLOSURE_BOROUGH_SERIES_START.slice(5, 7))
  for (;;) {
    const key = `${year}-${String(month).padStart(2, "0")}`
    if (key > end) break
    months.push(key)
    month += 1
    if (month === 13) {
      month = 1
      year += 1
    }
    if (year > 2100) break
  }
  return months
}

export interface BoroughMonthRow {
  month: string
  events: number
  restaurants: number
}

export function boroughMonthRows(report: Pick<ClosuresReport, "months">, borough: string, now = new Date()): BoroughMonthRow[] {
  return closureBoroughMonths(now).map((month) => {
    const summary = monthSummary(report, month)
    const row = summary.byBorough.find((item) => item.name === borough)
    return { month, events: row?.events ?? 0, restaurants: row?.restaurants ?? 0 }
  })
}

export function boroughEvents(events: ClosureEvent[], borough: string): ClosureEvent[] {
  return events.filter((event) => event.borough === borough)
}

export function closureSpanDays(event: Pick<ClosureEvent, "closureDate" | "reopenedDate">): number | null {
  if (!event.reopenedDate || event.reopenedDate < event.closureDate) return null
  const [startYear, startMonth, startDay] = event.closureDate.split("-").map(Number)
  const [endYear, endMonth, endDay] = event.reopenedDate.split("-").map(Number)
  const start = Date.UTC(startYear, startMonth - 1, startDay)
  const end = Date.UTC(endYear, endMonth - 1, endDay)
  return Math.round((end - start) / 86400000)
}

export function medianNumber(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid]
  return (sorted[mid - 1] + sorted[mid]) / 2
}

function formatDayCount(days: number): string {
  const shown = Number.isInteger(days) ? days.toLocaleString("en-US") : days.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return `${shown} ${days === 1 ? "day" : "days"}`
}

export function closureBoroughAnswer(input: {
  borough: string
  events: number
  restaurants: number
  notReopened: number
  recordDateLabel: string
}): string {
  const place = spokenBorough(input.borough)
  const counts = `${input.events.toLocaleString("en-US")} closure ${input.events === 1 ? "event" : "events"} at ${input.restaurants.toLocaleString("en-US")} ${input.restaurants === 1 ? "restaurant" : "restaurants"}`
  const still =
    input.events === 0
      ? ""
      : input.notReopened === 1
        ? ", of which 1 is not reopened,"
        : `, of which ${input.notReopened.toLocaleString("en-US")} are not reopened,`
  const text = `In the last 90 days, ${place} has ${counts}${still} on dataset ${DOHMH_DATASET_ID}, record date ${input.recordDateLabel}.`
  if (wordCount(text) > 40) throw new Error(`borough closures answer is ${wordCount(text)} words`)
  return text
}

export function closureBoroughDescription(input: {
  borough: string
  events: number
  restaurants: number
  notReopened: number
  recordDateLabel: string
}): string {
  const lead = closureBoroughAnswer(input)
  if (lead.length <= DESCRIPTION_MAX) return lead
  const place = input.borough === "Bronx" ? "Bronx" : input.borough
  const shorter = `${place}: ${input.events.toLocaleString("en-US")} closure events, ${input.restaurants.toLocaleString("en-US")} restaurants, last 90 days. Dataset ${DOHMH_DATASET_ID}, record date ${input.recordDateLabel}.`
  if (shorter.length > DESCRIPTION_MAX) throw new Error(`borough closure description is ${shorter.length} characters`)
  return shorter
}

export function closureBoroughFaqs(report: ClosuresReport, borough: string, now = new Date()): ClosureFaq[] {
  const place = spokenBorough(borough)
  const window = boroughClosureWindow(report.recordDay)
  const recent = eventsInWindow(boroughEvents(report.events, borough), window.start, window.end)
  const restaurants = new Set(recent.map((event) => event.camis)).size
  const notReopened = recent.filter((event) => !event.reopened).length
  const since = boroughEvents(report.events, borough).filter((event) => event.closureDate.slice(0, 7) >= CLOSURE_BOROUGH_SERIES_START)
  const spans = since.map(closureSpanDays).filter((days): days is number => days !== null)
  const median = medianNumber(spans)
  const month = report.recordDay.slice(0, 7)
  const monthBorough = monthSummary(report, month).byBorough.find((row) => row.name === borough)
  const monthRow = { month, events: monthBorough?.events ?? 0, restaurants: monthBorough?.restaurants ?? 0 }
  const soFar = monthNeedsSoFar(month, report.inspectionMaxDay, now) ? " so far" : ""
  const duration =
    since.length === 0
      ? `Since September 2026, this file has no closure events in ${place}.`
      : median === null
        ? `Since September 2026, ${place} has ${since.length.toLocaleString("en-US")} closure ${since.length === 1 ? "event" : "events"} in this file, and none of them has a later reopening.`
        : `Since September 2026, ${spans.length.toLocaleString("en-US")} of ${since.length.toLocaleString("en-US")} closure events in ${place} have a later reopening in this file. The median time from the closure date to that reopening date is ${formatDayCount(median)}.`
  return [
    {
      question: `How do I check if a restaurant in ${place} was closed?`,
      answer: `This page lists ${place} closure events from ${dayLabel(window.start)} through ${dayLabel(window.end)}. ${closureBoroughAnswer({ borough, events: recent.length, restaurants, notReopened, recordDateLabel: report.recordDateLabel })} A name links to its directory page when this site publishes that restaurant. The downloadable CSV is the same rows.`,
    },
    {
      question: "Why does the Health Department close restaurants?",
      answer: `On NYC Open Data dataset ${DOHMH_DATASET_ID}, a closure is the action “Establishment Closed by DOHMH…” or “Establishment re-closed by DOHMH.” The closed action says violations were cited and those requiring immediate action were addressed. This page counts those actions. It does not list the violation codes.`,
    },
    {
      question: "How long do closed restaurants stay closed?",
      answer: `${duration} Of ${recent.length.toLocaleString("en-US")} closure ${recent.length === 1 ? "event" : "events"} in the last 90 days, ${notReopened.toLocaleString("en-US")} ${notReopened === 1 ? "has" : "have"} no reopening as of ${report.recordDateLabel}. A reopening is an “Establishment re-opened by DOHMH” action after the closure date and before the next closure.`,
    },
    {
      question: `How many restaurants in ${place} were closed in the last 90 days?`,
      answer: closureBoroughAnswer({ borough, events: recent.length, restaurants, notReopened, recordDateLabel: report.recordDateLabel }),
    },
    {
      question: `How many closure events does ${monthLabel(month)} have in ${place}?`,
      answer: `${monthLabel(month)} has ${monthRow.events.toLocaleString("en-US")} closure ${monthRow.events === 1 ? "event" : "events"}${soFar} in ${place}, at ${monthRow.restaurants.toLocaleString("en-US")} ${monthRow.restaurants === 1 ? "restaurant" : "restaurants"}. Inspections in the file run through ${report.inspectionMaxLabel}. Record date ${report.recordDateLabel}.`,
    },
    {
      question: "What does “not reopened” mean?",
      answer: `A cell that says “not reopened as of ${report.recordDateLabel}” means this file has no “Establishment re-opened by DOHMH” action for that CAMIS after the closure date and before the next closure. ${report.recordDateLabel} is the file's record date.`,
    },
  ]
}

export function closuresBoroughCsv(report: ClosuresReport, borough: string): string {
  const header = [
    "record_date",
    "inspection_max",
    "camis",
    "dba",
    "borough",
    "neighborhood",
    "closure_date",
    "action",
    "reopened",
    "reopened_date",
    "listing_name",
    "listing_path",
  ]
  const lines = [header.join(",")]
  for (const event of report.events) {
    if (event.borough !== borough) continue
    lines.push(
      [
        report.recordDay,
        report.inspectionMaxDay,
        event.camis,
        event.dba,
        event.borough,
        event.neighborhood ?? "",
        event.closureDate,
        actionLabel(event.action),
        event.reopened ? "yes" : "no",
        event.reopenedDate ?? "",
        event.listingName ?? "",
        event.listingPath ?? "",
      ]
        .map(csvCell)
        .join(",")
    )
  }
  return `${lines.join("\n")}\n`
}

export function closureSitemapPaths(now = new Date()): string[] {
  return [
    CLOSURES_HUB_PATH,
    ...BOROUGHS.map(closureBoroughPath),
    ...closureMonthsThrough(now).map(closureMonthPath),
  ]
}
