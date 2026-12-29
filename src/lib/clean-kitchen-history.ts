import { DOHMH_SODA_URL } from "@/lib/dohmh-refresh"
import { latestViolationLines, reduceInspectionRows } from "@/lib/inspection-glance"
import { inspectionHistoryFetchedAt, storedInspection } from "@/lib/inspection-history-store"
import type { CleanKitchenHistory } from "@/lib/clean-kitchen-index"

const CAMIS_BATCH = 40
const PAGE = 50_000
const FETCH_TIMEOUT_MS = 20_000

export interface CleanKitchenHistoryLoad {
  byCamis: Record<string, CleanKitchenHistory>
  source: string
  liveCount: number
  snapshotCount: number
}

function snapshotHistory(camis: string): CleanKitchenHistory | null {
  const stored = storedInspection(camis)
  if (!stored) return null
  return {
    visits: stored.visits.map((visit) => ({
      dateIso: visit.dateIso,
      letter: visit.letter,
      gradePending: visit.gradePending,
    })),
    truncated: stored.truncated,
    latestViolationLines: stored.latestViolationLines.map((line) => ({ critical: line.critical })),
    recordDate: stored.recordDate,
  }
}

async function fetchSodaRows(where: string, offset: number): Promise<unknown[]> {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set(
    "$select",
    "camis,inspection_date,score,grade,violation_code,violation_description,critical_flag,record_date"
  )
  url.searchParams.set("$where", where)
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(PAGE))
  url.searchParams.set("$offset", String(offset))
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "eatrealfoodnyc-research",
  }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    next: { revalidate: 86_400 },
  })
  if (!response.ok) throw new Error(`Socrata HTTP ${response.status}`)
  const json: unknown = await response.json()
  if (!Array.isArray(json)) throw new Error("Socrata response was not an array")
  return json
}

async function rowsForCamis(ids: string[]): Promise<unknown[]> {
  const where = `camis in(${ids.map((id) => `'${id}'`).join(",")})`
  const rows: unknown[] = []
  for (let offset = 0; offset < 500_000; offset += PAGE) {
    const page = await fetchSodaRows(where, offset)
    rows.push(...page)
    if (page.length < PAGE) break
  }
  return rows
}

function historyFromRows(rows: unknown[]): CleanKitchenHistory {
  const series = reduceInspectionRows(rows)
  const latest = latestViolationLines(rows)
  return {
    visits: series.visits.map((visit) => ({
      dateIso: visit.dateIso,
      letter: visit.letter,
      gradePending: visit.gradePending,
    })),
    truncated: series.truncated,
    latestViolationLines: latest.lines.map((line) => ({ critical: line.critical })),
    recordDate: latest.recordDate,
  }
}

function groupByCamis(rows: unknown[]): Map<string, unknown[]> {
  const grouped = new Map<string, unknown[]>()
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const camis = String((row as Record<string, unknown>).camis ?? "").trim()
    if (!/^\d{1,12}$/.test(camis)) continue
    const list = grouped.get(camis) ?? []
    list.push(row)
    grouped.set(camis, list)
  }
  return grouped
}

export async function loadCleanKitchenHistory(camisIds: string[]): Promise<CleanKitchenHistoryLoad> {
  const unique = [...new Set(camisIds.filter((id) => /^\d{1,12}$/.test(id)))].sort()
  const byCamis: Record<string, CleanKitchenHistory> = {}
  let liveCount = 0
  let snapshotCount = 0
  let liveFailed = false

  for (let index = 0; index < unique.length; index += CAMIS_BATCH) {
    const batch = unique.slice(index, index + CAMIS_BATCH)
    try {
      const rows = await rowsForCamis(batch)
      const grouped = groupByCamis(rows)
      for (const camis of batch) {
        const camisRows = grouped.get(camis)
        if (camisRows && camisRows.length > 0) {
          byCamis[camis] = historyFromRows(camisRows)
          liveCount += 1
          continue
        }
        const snapshot = snapshotHistory(camis)
        if (snapshot) {
          byCamis[camis] = snapshot
          snapshotCount += 1
        }
      }
    } catch {
      liveFailed = true
      for (const camis of batch) {
        if (byCamis[camis]) continue
        const snapshot = snapshotHistory(camis)
        if (snapshot) {
          byCamis[camis] = snapshot
          snapshotCount += 1
        }
      }
    }
  }

  const fetchedAt = inspectionHistoryFetchedAt()
  let source = "NYC Open Data 43nn-pn8j live pull"
  if (liveCount === 0 && snapshotCount > 0) {
    source = fetchedAt
      ? `stored inspection history snapshot fetched ${fetchedAt}`
      : "stored inspection history snapshot"
  } else if (liveFailed || snapshotCount > 0) {
    source = fetchedAt
      ? `NYC Open Data 43nn-pn8j live pull, with stored snapshot fetched ${fetchedAt} for CAMIS missing from the live pull`
      : "NYC Open Data 43nn-pn8j live pull, with the stored snapshot for CAMIS missing from the live pull"
  }

  return { byCamis, source, liveCount, snapshotCount }
}
