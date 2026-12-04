import { cache } from "react"
import { prisma } from "@/lib/db"
import { shortenRevalidate } from "@/lib/db-fallback"
import {
  DOHMH_FETCH_MAX_ATTEMPTS,
  DOHMH_SODA_URL,
  dohmhRetryDelayMs,
  isRetryableDohmhStatus,
} from "@/lib/dohmh-refresh"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { formatLongDate, formatMonthYear, parseInspectionDate } from "@/lib/inspection-dates"
import { DOHMH_DATASET_ID } from "@/lib/restaurant-closures"

/** Same 24-hour interval as the guide route's `revalidate` literal. */
export const GRADE_PENDING_REVALIDATE_SECONDS = 86400
export const GRADE_PENDING_LISTING_LIMIT = 8
const SODA_TIMEOUT_MS = 20_000

export interface GradePendingMonth {
  /** YYYY-MM */
  month: string
  label: string
  restaurants: number
}

export interface GradePendingOpenData {
  datasetId: string
  recordDate: string
  recordDay: string
  recordDateLabel: string
  newestInspectionDay: string | null
  newestInspectionLabel: string | null
  year: number
  months: GradePendingMonth[]
}

export interface GradePendingListing {
  slug: string
  name: string
  code: "Z" | "P"
  neighborhood: string | null
  borough: string | null
  inspectionDateLabel: string | null
}

export interface PublishedGradePending {
  total: number
  listings: GradePendingListing[]
}

export interface GradePendingListingRow {
  slug: string
  name: string
  inspection_grade: string | null
  inspection_date: string | null
  neighborhood: string | null
  borough: string | null
}

export function gradePendingCalendarYear(now = new Date()): number {
  const year = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric" }).format(now)
  )
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("invalid year")
  return year
}

/** Distinct CAMIS with a grade Z row whose inspection_date falls in the calendar year. */
export function gradePendingZWhere(year: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("invalid year")
  const start = `${year}-01-01T00:00:00.000`
  const end = `${year + 1}-01-01T00:00:00.000`
  return `upper(grade)='Z' AND inspection_date >= '${start}' AND inspection_date < '${end}'`
}

function countValue(value: unknown): number {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value)
  throw new Error("invalid grade pending count")
}

function monthKey(value: unknown, year: number): string {
  if (typeof value !== "string") throw new Error("invalid grade pending month")
  const match = value.match(/^(\d{4})-(\d{2})-01T/)
  if (!match) throw new Error("invalid grade pending month")
  const monthYear = Number(match[1])
  const month = Number(match[2])
  if (monthYear !== year || month < 1 || month > 12) throw new Error("grade pending month outside the requested year")
  return `${match[1]}-${match[2]}`
}

function dayStamp(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`invalid ${label}`)
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T/)
  if (!match) throw new Error(`invalid ${label}`)
  return match[1]
}

function monthLabel(month: string): string {
  const [year, mon] = month.split("-").map(Number)
  return formatMonthYear(new Date(Date.UTC(year, mon - 1, 1)))
}

export function parseGradePendingOpenData(monthsPayload: unknown, metaPayload: unknown, year: number): GradePendingOpenData {
  if (!Array.isArray(monthsPayload)) throw new Error("grade pending months were not a list")
  if (!Array.isArray(metaPayload) || metaPayload.length === 0) throw new Error("grade pending file returned no record date")
  const meta = metaPayload[0]
  if (!meta || typeof meta !== "object") throw new Error("grade pending file returned no record date")
  const record = meta as Record<string, unknown>
  const recordDate = typeof record.record_date === "string" ? record.record_date : ""
  const recordDay = dayStamp(recordDate, "record date")
  let newestInspectionDay: string | null = null
  if (record.inspection_date != null && record.inspection_date !== "") {
    newestInspectionDay = dayStamp(record.inspection_date, "inspection date")
  }

  const seen = new Set<string>()
  const months: GradePendingMonth[] = monthsPayload.map((row) => {
    if (!row || typeof row !== "object") throw new Error("invalid grade pending month row")
    const item = row as Record<string, unknown>
    const month = monthKey(item.month, year)
    if (seen.has(month)) throw new Error("duplicate grade pending month")
    seen.add(month)
    return { month, label: monthLabel(month), restaurants: countValue(item.restaurants) }
  })
  months.sort((a, b) => a.month.localeCompare(b.month))

  return {
    datasetId: DOHMH_DATASET_ID,
    recordDate,
    recordDay,
    recordDateLabel: formatLongDate(new Date(`${recordDay}T00:00:00.000Z`)),
    newestInspectionDay,
    newestInspectionLabel: newestInspectionDay
      ? formatLongDate(new Date(`${newestInspectionDay}T00:00:00.000Z`))
      : null,
    year,
    months,
  }
}

/** True when the newest inspection date falls in this month and is not the last day. */
export function monthIsPartial(month: string, newestInspectionDay: string | null): boolean {
  if (!newestInspectionDay || !newestInspectionDay.startsWith(`${month}-`)) return false
  const [year, mon, day] = newestInspectionDay.split("-").map(Number)
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  return day < last
}

export function partialMonthNote(data: GradePendingOpenData): string | null {
  if (!data.newestInspectionDay || !data.newestInspectionLabel) return null
  const partial = data.months.find((month) => monthIsPartial(month.month, data.newestInspectionDay))
  if (!partial) return null
  return `${partial.label} runs through ${data.newestInspectionLabel}, the newest inspection_date in this file.`
}

export function latestCompleteMonth(data: GradePendingOpenData): GradePendingMonth | null {
  for (let index = data.months.length - 1; index >= 0; index -= 1) {
    const month = data.months[index]
    if (!monthIsPartial(month.month, data.newestInspectionDay)) return month
  }
  return null
}

function listingDateLabel(value: string | null): string | null {
  const date = parseInspectionDate(value)
  return date ? formatLongDate(date) : null
}

export function selectPublishedGradePending(rows: GradePendingListingRow[]): PublishedGradePending {
  const pending = rows.flatMap((row) => {
    const code = (row.inspection_grade ?? "").trim().toUpperCase()
    if (code !== "Z" && code !== "P") return []
    if (!row.slug || !row.name) return []
    return [
      {
        slug: row.slug,
        name: row.name,
        code: code as "Z" | "P",
        neighborhood: row.neighborhood,
        borough: row.borough,
        inspectionDateLabel: listingDateLabel(row.inspection_date),
      },
    ]
  })
  pending.sort(
    (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.slug.localeCompare(b.slug)
  )
  return { total: pending.length, listings: pending.slice(0, GRADE_PENDING_LISTING_LIMIT) }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function soda(params: Record<string, string>): Promise<unknown> {
  const url = new URL(DOHMH_SODA_URL)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "eatrealfoodnyc-research",
  }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN

  let lastError: unknown
  for (let attempt = 1; attempt <= DOHMH_FETCH_MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(SODA_TIMEOUT_MS),
        next: { revalidate: GRADE_PENDING_REVALIDATE_SECONDS },
      })
      if (response.ok) return await response.json()
      const status = response.status
      await response.body?.cancel().catch(() => undefined)
      const retry = isRetryableDohmhStatus(status) && attempt < DOHMH_FETCH_MAX_ATTEMPTS
      if (!retry) throw new Error(`DOHMH grade pending request failed (${status})`)
      console.info(JSON.stringify({ event: "grade_pending_fetch_retry", status, attempt }))
      await delay(dohmhRetryDelayMs(attempt, response.headers.get("retry-after")))
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("DOHMH grade pending request failed")) throw error
      lastError = error
      if (attempt >= DOHMH_FETCH_MAX_ATTEMPTS) break
      console.info(JSON.stringify({ event: "grade_pending_fetch_retry", status: null, attempt }))
      await delay(dohmhRetryDelayMs(attempt, null))
    }
  }
  throw lastError instanceof Error ? lastError : new Error("DOHMH grade pending request failed")
}

async function loadGradePendingOpenData(): Promise<GradePendingOpenData> {
  const year = gradePendingCalendarYear()
  const [monthsPayload, metaPayload] = await Promise.all([
    soda({
      $select: "date_trunc_ym(inspection_date) as month, count(distinct camis) as restaurants",
      $where: gradePendingZWhere(year),
      $group: "month",
      $order: "month",
    }),
    soda({
      $select: "max(record_date) as record_date, max(inspection_date) as inspection_date",
    }),
  ])
  return parseGradePendingOpenData(monthsPayload, metaPayload, year)
}

/** Null when the city file cannot be read. Callers must not print a substitute count. */
export const getGradePendingOpenData = cache(async (): Promise<GradePendingOpenData | null> => {
  try {
    return await loadGradePendingOpenData()
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error"
    console.error(`Grade Pending open data unavailable (${name})`)
    await shortenRevalidate()
    return null
  }
})

/** Null when the directory cannot be read. A successful query may total zero. */
export const getPublishedGradePending = cache(async (): Promise<PublishedGradePending | null> => {
  if (!process.env.DATABASE_URL) return null
  try {
    const rows = await prisma.restaurant.findMany({
      where: { ...PUBLISHED_LISTING_WHERE, inspection_grade: { in: ["Z", "P"] } },
      select: {
        slug: true,
        name: true,
        inspection_grade: true,
        inspection_date: true,
        neighborhood: true,
        borough: true,
      },
    })
    return selectPublishedGradePending(rows)
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error"
    console.error(`Grade Pending listings unavailable (${name})`)
    await shortenRevalidate()
    return null
  }
})
