import { cache } from "react"
import snapshot from "@/data/restaurant-closures.json"
import { shortenRevalidate } from "@/lib/db-fallback"
import { prisma } from "@/lib/db"
import { layeredStore, memoryStore, runtimeCacheStore, withLastGood, type LastGoodStore } from "@/lib/last-good"
import {
  CLOSED_ACTION,
  CLOSURES_CACHE_TAG,
  CLOSURES_REVALIDATE_SECONDS,
  DOHMH_DATASET_ID,
  RECLOSED_ACTION,
  REOPENED_ACTION,
  applyListingLinks,
  buildClosuresReport,
  type ClosureSourceRow,
  type ClosuresReport,
  type ListingRef,
} from "@/lib/restaurant-closures"
import { fetchSodaJson, type SodaFetch } from "@/lib/soda-fetch"

function soqlQuote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

const ACTION_WHERE = `(action=${soqlQuote(CLOSED_ACTION)} OR action=${soqlQuote(RECLOSED_ACTION)} OR action=${soqlQuote(REOPENED_ACTION)})`
const CLOSURES_FETCH_TIMEOUT_MS = 45_000
const LAST_GOOD_TTL_SECONDS = 14 * 24 * 60 * 60
const LAST_GOOD_MAX_BYTES = 1_800_000

export interface ClosuresFetchDeps {
  fetchImpl?: SodaFetch
  sleep?: (ms: number) => Promise<void>
  store?: LastGoodStore<ClosuresReport>
  /** Tests set this so a degraded render does not call Supabase. */
  skipRevalidate?: boolean
}

/** Test seam. Production leaves every field unset. */
export const closuresLoadControl: ClosuresFetchDeps = {}

export type ClosuresView =
  | { available: true; stale: boolean; report: ClosuresReport }
  | { available: false }

export function isClosuresReport(value: unknown): value is ClosuresReport {
  if (!value || typeof value !== "object") return false
  const report = value as Partial<ClosuresReport>
  return (
    report.datasetId === DOHMH_DATASET_ID &&
    typeof report.recordDate === "string" &&
    /^\d{4}-\d{2}-\d{2}/.test(report.recordDate) &&
    typeof report.recordDay === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(report.recordDay) &&
    typeof report.inspectionMax === "string" &&
    Array.isArray(report.events) &&
    Array.isArray(report.months)
  )
}

const closuresMemory = memoryStore<ClosuresReport>()
const closuresPersistent = runtimeCacheStore<ClosuresReport>({
  key: "closures-report-v1",
  ttlSeconds: LAST_GOOD_TTL_SECONDS,
  maxBytes: LAST_GOOD_MAX_BYTES,
})

function closuresStore(): LastGoodStore<ClosuresReport> {
  return closuresLoadControl.store ?? layeredStore([closuresMemory, closuresPersistent])
}

function fetchDeps(): Pick<ClosuresFetchDeps, "fetchImpl" | "sleep"> {
  return { fetchImpl: closuresLoadControl.fetchImpl, sleep: closuresLoadControl.sleep }
}

async function soda(params: Record<string, string>, deps: Pick<ClosuresFetchDeps, "fetchImpl" | "sleep">): Promise<Record<string, string>[]> {
  const payload = await fetchSodaJson({
    params,
    revalidateSeconds: CLOSURES_REVALIDATE_SECONDS,
    tags: [CLOSURES_CACHE_TAG],
    timeoutMs: CLOSURES_FETCH_TIMEOUT_MS,
    label: "closures",
    logEvent: "closures_fetch_retry",
    fetchImpl: deps.fetchImpl,
    sleep: deps.sleep,
  })
  if (!Array.isArray(payload)) throw new Error("DOHMH closures response was not a list")
  return payload as Record<string, string>[]
}

function sourceRow(row: Record<string, string>): ClosureSourceRow {
  return {
    camis: row.camis,
    dba: row.dba,
    boro: row.boro,
    inspectionDate: row.inspection_date,
    action: row.action,
    building: row.building,
    street: row.street,
    zipcode: row.zipcode,
    nta: row.nta,
  }
}

export async function fetchClosuresReport(deps: Pick<ClosuresFetchDeps, "fetchImpl" | "sleep"> = {}): Promise<ClosuresReport> {
  const meta = await soda(
    { $select: "max(record_date) as record_date, max(inspection_date) as inspection_date" },
    deps
  )
  const recordDate = meta[0]?.record_date
  const inspectionMax = meta[0]?.inspection_date
  if (!recordDate || !inspectionMax) throw new Error("DOHMH closure file returned no record date")
  const rows: ClosureSourceRow[] = []
  const pageSize = 50000
  for (let offset = 0; ; offset += pageSize) {
    const page = await soda(
      {
        $select: "camis,dba,boro,inspection_date,action,building,street,zipcode,max(nta) as nta",
        $group: "camis,dba,boro,inspection_date,action,building,street,zipcode",
        $where: ACTION_WHERE,
        $order: "inspection_date,camis",
        $limit: String(pageSize),
        $offset: String(offset),
      },
      deps
    )
    rows.push(...page.map(sourceRow))
    if (page.length < pageSize) break
  }
  return buildClosuresReport(rows, { recordDate, inspectionMax })
}

async function markDegraded(): Promise<void> {
  if (closuresLoadControl.skipRevalidate) return
  await shortenRevalidate()
}

export async function resolveClosuresReport(deps: ClosuresFetchDeps = {}): Promise<
  | { status: "live" | "stale"; value: ClosuresReport }
  | { status: "unavailable"; error: unknown }
> {
  return withLastGood(() => fetchClosuresReport(deps), deps.store ?? closuresStore(), isClosuresReport)
}

async function loadPublishedListings(): Promise<ListingRef[]> {
  if (!process.env.DATABASE_URL) return []
  const rows = await prisma.restaurant.findMany({
    where: { is_published: true },
    select: {
      slug: true,
      name: true,
      borough: true,
      address: true,
      neighborhood: true,
      inspection_camis: true,
    },
  })
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    borough: row.borough,
    address: row.address,
    neighborhood: row.neighborhood,
    inspectionCamis: row.inspection_camis,
  }))
}

/** Calendar day of the city file's record_date. The snapshot is only the fallback. */
export async function getClosuresRecordDay(): Promise<string> {
  try {
    const meta = await soda({ $select: "max(record_date) as record_date" }, fetchDeps())
    const raw = meta[0]?.record_date ?? ""
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error"
    console.error(`Closures record date unavailable (${name})`)
  }
  return snapshot.recordDate.slice(0, 10)
}

/**
 * One Socrata read per render, shared by the page and its metadata.
 * A failed read serves the last saved file, or an unavailable view. It does
 * not throw, so an upstream 503 cannot fail the render.
 */
export const getClosuresReport = cache(async (): Promise<ClosuresView> => {
  const resolved = await resolveClosuresReport({ ...fetchDeps(), store: closuresLoadControl.store })
  if (resolved.status === "unavailable") {
    const name = resolved.error instanceof Error ? resolved.error.name : "Error"
    console.error(`Closures upstream unavailable (${name})`)
    await markDegraded()
    return { available: false }
  }
  if (resolved.status === "stale") {
    console.info(JSON.stringify({ event: "closures_last_good", recordDay: resolved.value.recordDay }))
    await markDegraded()
  }
  let listings: ListingRef[] = []
  try {
    listings = await loadPublishedListings()
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error"
    console.error(`Closures listing links unavailable (${name})`)
    await markDegraded()
  }
  return {
    available: true,
    stale: resolved.status === "stale",
    report: applyListingLinks(resolved.value, listings),
  }
})
