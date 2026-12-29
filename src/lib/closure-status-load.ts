import { cache } from "react"
import snapshot from "@/data/closed-no-reopen.json"
import { layeredStore, memoryStore, runtimeCacheStore, withLastGood, type LastGoodStore } from "@/lib/last-good"
import { fetchSodaJson, type SodaFetch } from "@/lib/soda-fetch"
import {
  CLOSED_ACTION,
  CLOSURE_STATUS_CACHE_TAG,
  CLOSURE_STATUS_REVALIDATE_SECONDS,
  RECLOSED_ACTION,
  REOPENED_ACTION,
  closureStatusFromRows,
  type ClosureStatus,
  type InspectionActionRow,
} from "@/lib/closure-status"
import { memoizeSuccess } from "@/lib/success-memo"

export interface ClosedNoReopenIndex {
  recordDate: string
  checkedOn: string
  byCamis: Record<string, { closureDate: string; action: string | null }>
}

export interface ClosureStatusLoadDeps {
  fetchImpl?: SodaFetch
  sleep?: (ms: number) => Promise<void>
  store?: LastGoodStore<ClosedNoReopenIndex>
}

export const closureStatusLoadControl: ClosureStatusLoadDeps = {}

const LAST_GOOD_TTL_SECONDS = 14 * 24 * 60 * 60
const LAST_GOOD_MAX_BYTES = 400_000
const FETCH_TIMEOUT_MS = 45_000
const INDEX_TTL_MS = 60_000
const CAMIS_BATCH = 40

const ACTION_WHERE = `(action='${CLOSED_ACTION.replaceAll("'", "''")}' OR action='${RECLOSED_ACTION.replaceAll("'", "''")}' OR action='${REOPENED_ACTION.replaceAll("'", "''")}')`

let closedCamisCache = new Set<string>()
let indexCache: ClosedNoReopenIndex | null = null

const closuresMemory = memoryStore<ClosedNoReopenIndex>()
const closuresPersistent = runtimeCacheStore<ClosedNoReopenIndex>({
  key: "closed-no-reopen-v1",
  ttlSeconds: LAST_GOOD_TTL_SECONDS,
  maxBytes: LAST_GOOD_MAX_BYTES,
})

function soqlQuote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

function snapshotIndex(): ClosedNoReopenIndex {
  const file = snapshot as ClosedNoReopenIndex
  return {
    recordDate: file.recordDate,
    checkedOn: file.checkedOn || file.recordDate,
    byCamis: file.byCamis ?? {},
  }
}

export function isClosedNoReopenIndex(value: unknown): value is ClosedNoReopenIndex {
  if (!value || typeof value !== "object") return false
  const index = value as Partial<ClosedNoReopenIndex>
  return (
    typeof index.recordDate === "string" &&
    /^\d{4}-\d{2}-\d{2}/.test(index.recordDate) &&
    typeof index.checkedOn === "string" &&
    Boolean(index.byCamis) &&
    typeof index.byCamis === "object"
  )
}

function remember(index: ClosedNoReopenIndex): ClosedNoReopenIndex {
  indexCache = index
  closedCamisCache = new Set(Object.keys(index.byCamis))
  return index
}

/** Test seam. Production code does not call this. */
export function setClosedNoReopenCacheForTests(index: ClosedNoReopenIndex | null): void {
  if (!index) {
    indexCache = null
    closedCamisCache = new Set()
    return
  }
  remember(index)
}

/**
 * Sync read of the last loaded index. Call loadClosedNoReopenIndex first
 * on any request that filters recommendations or Grade A counts.
 */
export function isClosedNoReopen(camis: string | null | undefined): boolean {
  const id = camis?.trim() ?? ""
  if (!id) return false
  if (closedCamisCache.size === 0 && !indexCache) {
    const fallback = snapshotIndex()
    remember(fallback)
  }
  return closedCamisCache.has(id)
}

export function closedNoReopenCamisIds(): string[] {
  if (closedCamisCache.size === 0 && !indexCache) {
    remember(snapshotIndex())
  }
  return [...closedCamisCache]
}

function fetchDeps(): Pick<ClosureStatusLoadDeps, "fetchImpl" | "sleep"> {
  return { fetchImpl: closureStatusLoadControl.fetchImpl, sleep: closureStatusLoadControl.sleep }
}

async function soda(
  params: Record<string, string>,
  deps: Pick<ClosureStatusLoadDeps, "fetchImpl" | "sleep">
): Promise<Record<string, string>[]> {
  const payload = await fetchSodaJson({
    params,
    revalidateSeconds: CLOSURE_STATUS_REVALIDATE_SECONDS,
    tags: [CLOSURE_STATUS_CACHE_TAG],
    timeoutMs: FETCH_TIMEOUT_MS,
    label: "closure-status",
    logEvent: "closure_status_fetch_retry",
    fetchImpl: deps.fetchImpl,
    sleep: deps.sleep,
  })
  if (!Array.isArray(payload)) throw new Error("DOHMH closure status response was not a list")
  return payload as Record<string, string>[]
}

function calendarDay(value: string | null | undefined): string | null {
  const raw = (value ?? "").slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) && !raw.startsWith("1900-") ? raw : null
}

async function fetchFamilyRows(
  deps: Pick<ClosureStatusLoadDeps, "fetchImpl" | "sleep">
): Promise<Array<{ camis: string; inspectionDate: string; action: string }>> {
  const rows: Array<{ camis: string; inspectionDate: string; action: string }> = []
  const pageSize = 50000
  for (let offset = 0; ; offset += pageSize) {
    const page = await soda(
      {
        $select: "camis,inspection_date,action",
        $group: "camis,inspection_date,action",
        $where: ACTION_WHERE,
        $order: "inspection_date,camis",
        $limit: String(pageSize),
        $offset: String(offset),
      },
      deps
    )
    for (const row of page) {
      const camis = row.camis?.trim() ?? ""
      const inspectionDate = calendarDay(row.inspection_date)
      const action = row.action?.trim() ?? ""
      if (!camis || !inspectionDate || !action) continue
      rows.push({ camis, inspectionDate, action })
    }
    if (page.length < pageSize) break
  }
  return rows
}

function candidateCamis(
  family: Array<{ camis: string; inspectionDate: string; action: string }>
): string[] {
  const byCamis = new Map<string, Array<{ inspectionDate: string; action: string }>>()
  for (const row of family) {
    const list = byCamis.get(row.camis) ?? []
    list.push(row)
    byCamis.set(row.camis, list)
  }
  const out: string[] = []
  for (const [camis, rows] of byCamis) {
    const status = closureStatusFromRows(rows)
    if (status.closedNoReopen) out.push(camis)
  }
  return out
}

async function fetchInspectionRowsForCamis(
  camisIds: string[],
  deps: Pick<ClosureStatusLoadDeps, "fetchImpl" | "sleep">
): Promise<Map<string, InspectionActionRow[]>> {
  const byCamis = new Map<string, InspectionActionRow[]>()
  for (let i = 0; i < camisIds.length; i += CAMIS_BATCH) {
    const batch = camisIds.slice(i, i + CAMIS_BATCH)
    const where = `camis in(${batch.map((id) => soqlQuote(id)).join(",")}) AND inspection_date IS NOT NULL`
    const pageSize = 50000
    for (let offset = 0; ; offset += pageSize) {
      const page = await soda(
        {
          $select: "camis,inspection_date,action,grade",
          $group: "camis,inspection_date,action,grade",
          $where: where,
          $limit: String(pageSize),
          $offset: String(offset),
        },
        deps
      )
      for (const row of page) {
        const camis = row.camis?.trim() ?? ""
        if (!camis) continue
        const list = byCamis.get(camis) ?? []
        list.push({
          inspectionDate: row.inspection_date,
          action: row.action,
          grade: row.grade,
        })
        byCamis.set(camis, list)
      }
      if (page.length < pageSize) break
    }
  }
  return byCamis
}

export async function fetchClosedNoReopenIndex(
  deps: Pick<ClosureStatusLoadDeps, "fetchImpl" | "sleep"> = {}
): Promise<ClosedNoReopenIndex> {
  const meta = await soda({ $select: "max(record_date) as record_date" }, deps)
  const recordRaw = meta[0]?.record_date ?? ""
  const recordDate = calendarDay(recordRaw)
  if (!recordDate) throw new Error("DOHMH closure status file returned no record date")

  const family = await fetchFamilyRows(deps)
  const candidates = candidateCamis(family)
  const inspections = await fetchInspectionRowsForCamis(candidates, deps)
  const byCamis: ClosedNoReopenIndex["byCamis"] = {}
  for (const camis of candidates) {
    const status = closureStatusFromRows(inspections.get(camis) ?? [])
    if (!status.closedNoReopen || !status.closureDate) continue
    byCamis[camis] = { closureDate: status.closureDate, action: status.latestAction }
  }
  return { recordDate, checkedOn: recordDate, byCamis }
}

function closuresStore(): LastGoodStore<ClosedNoReopenIndex> {
  return closureStatusLoadControl.store ?? layeredStore([closuresMemory, closuresPersistent])
}

async function resolveIndex(): Promise<ClosedNoReopenIndex> {
  const resolved = await withLastGood(
    () => fetchClosedNoReopenIndex(fetchDeps()),
    closureStatusLoadControl.store ?? closuresStore(),
    isClosedNoReopenIndex
  )
  if (resolved.status === "unavailable") {
    const name = resolved.error instanceof Error ? resolved.error.name : "Error"
    console.error(`Closure status upstream unavailable (${name})`)
    return snapshotIndex()
  }
  if (resolved.status === "stale") {
    console.info(JSON.stringify({ event: "closure_status_last_good", recordDate: resolved.value.recordDate }))
  }
  return resolved.value
}

function productionBuild(): boolean {
  return (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.npm_lifecycle_event === "build" ||
    process.argv.includes("build")
  )
}

export const loadClosedNoReopenIndex = cache(async (): Promise<ClosedNoReopenIndex> => {
  // The static build already holds the latest-city extract. Reading the
  // checked-in closure snapshot keeps that build inside the memory limit.
  // Runtime and ISR still refresh from NYC Open Data.
  if (productionBuild()) return remember(snapshotIndex())
  const index = await memoizeSuccess("closed-no-reopen-index", INDEX_TTL_MS, resolveIndex)
  return remember(index)
})

export async function getClosureStatus(camis: string | null | undefined): Promise<
  ClosureStatus & { checkedOn: string | null }
> {
  const id = camis?.trim() ?? ""
  const index = await loadClosedNoReopenIndex()
  if (!id || !/^\d{1,12}$/.test(id)) {
    return { closedNoReopen: false, closureDate: null, latestDate: null, latestAction: null, checkedOn: index.checkedOn }
  }
  const hit = index.byCamis[id]
  if (!hit) {
    return { closedNoReopen: false, closureDate: null, latestDate: null, latestAction: null, checkedOn: index.checkedOn }
  }
  return {
    closedNoReopen: true,
    closureDate: hit.closureDate,
    latestDate: hit.closureDate,
    latestAction: hit.action,
    checkedOn: index.checkedOn,
  }
}

export async function isClosedNoReopenCamis(camis: string | null | undefined): Promise<boolean> {
  await loadClosedNoReopenIndex()
  return isClosedNoReopen(camis)
}
