import { latestInspectionDate } from "./inspection-dates"
import {
  latestGradedInspection,
  planInspectionUpdates,
  addressKeyFromDohmh,
  type DohmhInspection,
  type GradeSnapshot,
  type InspectionTarget,
  type InspectionWrite,
} from "./dohmh-grade"
import { planLatestInspectionWrites, type LatestInspectionWrite } from "./latest-city-inspection"

/** NYC Open Data: DOHMH New York City Restaurant Inspection Results. */
export const DOHMH_SODA_URL = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"

/**
 * Lookback for the scheduled refresh. Long enough to cover the Thursday
 * newsletter's seven-day window plus a late SODA publish, short enough to
 * finish inside the function duration cap.
 */
export const DOHMH_REFRESH_WINDOW_DAYS = 14

export const DOHMH_CRON_PAGE_SIZE = 5_000
export const DOHMH_CRON_MAX_ROWS = 100_000

/** One try plus three retries. The last failure keeps the original error. */
export const DOHMH_FETCH_MAX_ATTEMPTS = 4
/** Waits before attempts 2, 3, and 4 when the response has no Retry-After. */
export const DOHMH_FETCH_BACKOFF_MS = [2_000, 6_000, 15_000] as const
export const DOHMH_FETCH_RETRY_AFTER_CAP_MS = 30_000
/**
 * Ceiling for one SODA call. Four attempts plus three 30s Retry-After waits
 * is 270s, inside the route maxDuration of 300s, with time left for the writes.
 */
export const DOHMH_FETCH_TIMEOUT_MS = 45_000
export const DOHMH_FETCH_BUDGET_MS = 270_000

/** Manual full lookback. The cron must not use these. */
export const DOHMH_SCRIPT_PAGE_SIZE = 50_000
export const DOHMH_SCRIPT_MAX_ROWS = 2_000_000

const GRADE_FILTER = "grade in('A','B','C','Z','P','N')"
const GRADE_OR_SCORE_FILTER = `(${GRADE_FILTER} OR score is not null)`

export function dohmhWindowStart(now = new Date(), days = DOHMH_REFRESH_WINDOW_DAYS): string {
  if (!Number.isInteger(days) || days < 1 || days > 3650) throw new Error("invalid window")
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

/**
 * SoQL filter. Parentheses are required: AND binds tighter than OR.
 * `record_date` is included so a row published during the window is eligible.
 * `inspection_date` is also floored at the same day. The open dataset restamps
 * `record_date` on historical inspections, so an unbounded record_date
 * predicate downloads the graded file rather than an incremental window.
 */
export function dohmhInspectionWhere(since: string, recordDate = false, includeUngraded = false): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error("invalid since date")
  const stamp = `${since}T00:00:00.000`
  const grade = includeUngraded ? GRADE_OR_SCORE_FILTER : GRADE_FILTER
  if (!recordDate) return `inspection_date >= '${stamp}' AND ${grade}`
  return `(inspection_date >= '${stamp}' OR record_date >= '${stamp}') AND inspection_date >= '${stamp}' AND ${grade}`
}

const DOHMH_SELECT = "camis,dba,boro,grade,score,inspection_date,inspection_type,building,street,zipcode"

export function dohmhQueryUrl(where: string, offset: number, limit: number): string {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", DOHMH_SELECT)
  url.searchParams.set("$where", where)
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(limit))
  url.searchParams.set("$offset", String(offset))
  return url.toString()
}

export function dohmhInspectionsUrl(since: string, offset: number, limit: number, recordDate = false, includeUngraded = false): string {
  return dohmhQueryUrl(dohmhInspectionWhere(since, recordDate, includeUngraded), offset, limit)
}

/**
 * Every row for the reviewed CAMIS pins. No inspection_date floor: a pin
 * exists because the latest inspection can be older than the 14-day window.
 * Grade, score, and date are whatever those rows contain.
 */
export function dohmhPinnedCamisWhere(camisIds: readonly string[]): string {
  if (camisIds.length === 0) throw new Error("no pinned camis")
  const ids: string[] = []
  for (const raw of camisIds) {
    const id = raw.trim()
    if (!/^\d+$/.test(id)) throw new Error("invalid camis")
    if (!ids.includes(id)) ids.push(id)
  }
  return `camis in(${ids.map((id) => `'${id}'`).join(",")})`
}

export function dohmhPinnedCamisUrl(camisIds: readonly string[], offset: number, limit: number): string {
  return dohmhQueryUrl(dohmhPinnedCamisWhere(camisIds), offset, limit)
}

function field(row: unknown, key: string): string | null {
  if (!row || typeof row !== "object") return null
  const value = (row as Record<string, unknown>)[key]
  if (typeof value === "string") return value
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

export function parseDohmhRow(row: unknown): DohmhInspection | null {
  const camis = field(row, "camis")
  const name = field(row, "dba")
  if (!camis || !name) return null
  const scoreRaw = field(row, "score")
  const score = scoreRaw == null ? null : Number(scoreRaw)
  return {
    camis,
    name,
    borough: field(row, "boro"),
    grade: field(row, "grade"),
    score: score != null && Number.isFinite(score) ? score : null,
    inspectionDate: field(row, "inspection_date"),
    inspectionType: field(row, "inspection_type"),
    building: field(row, "building"),
    street: field(row, "street"),
    zip: field(row, "zipcode"),
  }
}

export function snapshotsFromInspections(rows: DohmhInspection[]): GradeSnapshot[] {
  const byCamis = new Map<string, DohmhInspection[]>()
  for (const row of rows) {
    const list = byCamis.get(row.camis) ?? []
    list.push(row)
    byCamis.set(row.camis, list)
  }
  const snapshots: GradeSnapshot[] = []
  for (const group of byCamis.values()) {
    const latest = latestGradedInspection(group)
    if (!latest) continue
    const source = group.find((row) => row.inspectionDate?.slice(0, 10) === latest.inspectionDate) ?? group[0]
    latest.addressKey = addressKeyFromDohmh(source)
    snapshots.push(latest)
  }
  return snapshots
}

export function newestInspectionIso(rows: Array<Pick<DohmhInspection, "inspectionDate">>): string | null {
  const latest = latestInspectionDate(rows.map((row) => row.inspectionDate))
  return latest ? latest.toISOString().slice(0, 10) : null
}

/** 429 and 5xx are transient. Other 4xx responses are not retried. */
export function isRetryableDohmhStatus(status: number): boolean {
  return status === 429 || status >= 500
}

function retryAfterDelayMs(header: string | null, now: number): number | null {
  if (header == null) return null
  const trimmed = header.trim()
  if (!trimmed) return null
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed)
    if (!Number.isFinite(seconds) || seconds < 0) return null
    return Math.round(seconds * 1000)
  }
  const when = Date.parse(trimmed)
  if (!Number.isFinite(when)) return null
  return Math.max(0, when - now)
}

/**
 * Delay before the next attempt. `attempt` is the 1-based try that just failed.
 * A Retry-After value replaces the backoff and is capped at 30 seconds.
 */
export function dohmhRetryDelayMs(attempt: number, retryAfter: string | null, now = Date.now()): number {
  const fromHeader = retryAfterDelayMs(retryAfter, now)
  if (fromHeader != null) return Math.min(fromHeader, DOHMH_FETCH_RETRY_AFTER_CAP_MS)
  const index = Math.min(Math.max(attempt, 1), DOHMH_FETCH_BACKOFF_MS.length) - 1
  return DOHMH_FETCH_BACKOFF_MS[index]
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function logDohmhFetchRetry(status: number | null, offset: number, attempt: number) {
  console.info(JSON.stringify({ event: "dohmh_fetch_retry", status, offset, attempt }))
}

async function discardBody(response: Response) {
  try {
    await response.body?.cancel()
  } catch {
    // The status is what decides the retry. A body that will not cancel does not change it.
  }
}

function dohmhRequestFailed(status: number, offset: number): Error {
  return new Error(`DOHMH request failed (${status}) at offset ${offset}`)
}

function withinBudget(waitMs: number, deadline: number): boolean {
  return Date.now() + waitMs + DOHMH_FETCH_TIMEOUT_MS <= deadline
}

async function fetchDohmhPage(
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  offset: number,
  sleep: (ms: number) => Promise<void>,
  deadline: number
): Promise<Response> {
  let lastNetworkError: unknown
  for (let attempt = 1; attempt <= DOHMH_FETCH_MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), DOHMH_FETCH_TIMEOUT_MS)
    let response: Response | undefined
    try {
      response = await fetchImpl(url, {
        headers,
        cache: "no-store",
        signal: controller.signal,
      })
    } catch (error) {
      lastNetworkError = error
    } finally {
      clearTimeout(timer)
    }

    if (response?.ok) return response

    if (response) {
      await discardBody(response)
      const retry = isRetryableDohmhStatus(response.status) && attempt < DOHMH_FETCH_MAX_ATTEMPTS
      const wait = dohmhRetryDelayMs(attempt, response.headers.get("retry-after"))
      if (!retry || !withinBudget(wait, deadline)) throw dohmhRequestFailed(response.status, offset)
      logDohmhFetchRetry(response.status, offset, attempt)
      await sleep(wait)
      continue
    }

    if (attempt >= DOHMH_FETCH_MAX_ATTEMPTS) throw lastNetworkError
    const wait = dohmhRetryDelayMs(attempt, null)
    if (!withinBudget(wait, deadline)) throw lastNetworkError
    logDohmhFetchRetry(null, offset, attempt)
    await sleep(wait)
  }
  throw lastNetworkError instanceof Error ? lastNetworkError : new Error(`DOHMH request failed at offset ${offset}`)
}

export async function fetchDohmhInspections(options: {
  /** Required unless `where` is set. The pin pull passes `where` and no since. */
  since?: string
  /** Replaces the date window. Used for the reviewed CAMIS pin pull. */
  where?: string
  token?: string
  fetchImpl?: typeof fetch
  pageSize?: number
  maxRows?: number
  /** Cron pulls. The manual script leaves this off and filters on inspection_date only. */
  recordDate?: boolean
  /** Cron pulls. Keeps a scored row whose grade is blank. The manual script leaves this off. */
  includeUngraded?: boolean
  onPage?: (info: { offset: number; pageRows: number }) => void
  /** Test hook. Production waits the real backoff. */
  sleep?: (ms: number) => Promise<void>
}): Promise<DohmhInspection[]> {
  const pageSize = options.pageSize ?? DOHMH_CRON_PAGE_SIZE
  const maxRows = options.maxRows ?? DOHMH_CRON_MAX_ROWS
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50_000) throw new Error("invalid page size")
  if (!Number.isInteger(maxRows) || maxRows < pageSize) throw new Error("invalid row cap")
  const where = options.where
    ?? dohmhInspectionWhere(options.since ?? "", options.recordDate === true, options.includeUngraded === true)
  const fetchImpl = options.fetchImpl ?? fetch
  const sleep = options.sleep ?? delay
  const headers: Record<string, string> = {}
  if (options.token) headers["X-App-Token"] = options.token
  const rows: DohmhInspection[] = []
  const deadline = Date.now() + DOHMH_FETCH_BUDGET_MS

  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const response = await fetchDohmhPage(
      fetchImpl,
      dohmhQueryUrl(where, offset, pageSize),
      headers,
      offset,
      sleep,
      deadline
    )
    const page: unknown = await response.json()
    if (!Array.isArray(page)) throw new Error(`DOHMH response was not a list at offset ${offset}`)
    for (const row of page) {
      const parsed = parseDohmhRow(row)
      if (parsed) rows.push(parsed)
    }
    options.onPage?.({ offset, pageRows: page.length })
    if (page.length < pageSize) return rows
    if (offset + pageSize >= maxRows) throw new Error("DOHMH refresh exceeded the row cap")
  }
  return rows
}

export interface DohmhRefreshResult {
  dryRun: boolean
  since: string
  rowsFetched: number
  restaurantsUpdated: number
  plannedUpdates: number
  newestInspectionDate: string | null
  matched: number
  skippedNameOnly: number
  skippedOlder: number
  unchanged: number
  latestInspectionsPlanned: number
  latestInspectionsUpdated: number
}

/**
 * Incremental refresh. Does not insert restaurants. A second call with the
 * same city rows and the same stored grades writes nothing.
 * `replaceOlder` stays false: a 14-day window must not overwrite a newer
 * stored inspection with an older row from that window.
 * Lone-address matching stays off for the same reason: the window often
 * contains only one of the permits at a shared address.
 * A newer ungraded inspection on a matched CAMIS is stored beside the letter.
 * It does not change inspection_grade. Name-only listings stay skipped.
 * `fetchPinnedInspections` is the reviewed CAMIS list, with no date floor.
 * Those rows join the same write path as the window.
 */
export async function runDohmhRefresh(options: {
  dry: boolean
  now?: Date
  windowDays?: number
  fetchInspections: (since: string) => Promise<DohmhInspection[]>
  fetchPinnedInspections?: () => Promise<DohmhInspection[]>
  loadRestaurants: () => Promise<InspectionTarget[]>
  applyWrites: (writes: InspectionWrite[]) => Promise<number>
  applyLatestWrites?: (writes: LatestInspectionWrite[]) => Promise<number>
}): Promise<DohmhRefreshResult> {
  const since = dohmhWindowStart(options.now, options.windowDays ?? DOHMH_REFRESH_WINDOW_DAYS)
  const [restaurants, windowRows, pinnedRows] = await Promise.all([
    options.loadRestaurants(),
    options.fetchInspections(since),
    options.fetchPinnedInspections ? options.fetchPinnedInspections() : Promise.resolve([]),
  ])
  const inspections = windowRows.concat(pinnedRows)
  const plan = planInspectionUpdates(restaurants, snapshotsFromInspections(inspections), { replaceOlder: false })
  const latest = planLatestInspectionWrites(restaurants, inspections)
  const restaurantsUpdated = options.dry || plan.writes.length === 0 ? 0 : await options.applyWrites(plan.writes)
  let latestInspectionsUpdated = 0
  if (!options.dry && latest.writes.length > 0) {
    if (!options.applyLatestWrites) throw new Error("applyLatestWrites required")
    latestInspectionsUpdated = await options.applyLatestWrites(latest.writes)
  }
  return {
    dryRun: options.dry,
    since,
    rowsFetched: inspections.length,
    restaurantsUpdated: restaurantsUpdated + latestInspectionsUpdated,
    plannedUpdates: plan.writes.length,
    newestInspectionDate: newestInspectionIso(inspections),
    matched: plan.matched,
    skippedNameOnly: plan.skippedNameOnly,
    skippedOlder: plan.skippedOlder,
    unchanged: plan.unchanged,
    latestInspectionsPlanned: latest.writes.length,
    latestInspectionsUpdated,
  }
}
