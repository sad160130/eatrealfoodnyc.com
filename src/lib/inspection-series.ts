import { cache } from "react"
import { DOHMH_SODA_URL } from "@/lib/dohmh-refresh"
import {
  latestInspectionType,
  latestViolationLines,
  reduceInspectionRows,
  type InspectionSeries,
} from "@/lib/inspection-glance"
import { storedInspectionSeries } from "@/lib/inspection-history-store"
import { listingDohmhFactsAllowed } from "@/lib/listing-dohmh-facts"

const GROUPED_ROW_LIMIT = 100
const FULL_ROW_LIMIT = 5000

function sodaHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "eatrealfoodnyc-research",
  }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
  return headers
}

async function sodaJson(url: URL, camis: string): Promise<unknown[] | null> {
  try {
    const response = await fetch(url, {
      headers: sodaHeaders(),
      signal: AbortSignal.timeout(12_000),
      next: { revalidate: 86_400, tags: [`dohmh-camis-${camis}`] },
    })
    if (!response.ok) return null
    const json: unknown = await response.json()
    if (!Array.isArray(json)) return null
    return json
  } catch {
    return null
  }
}

async function loadGroupedSeries(id: string): Promise<InspectionSeries | null> {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", "inspection_date,score,grade,count(violation_code) as violations")
  url.searchParams.set("$where", `camis='${id}' AND inspection_date IS NOT NULL`)
  url.searchParams.set("$group", "inspection_date,score,grade")
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(GROUPED_ROW_LIMIT))
  const json = await sodaJson(url, id)
  if (!json) return null
  return reduceInspectionRows(json, GROUPED_ROW_LIMIT)
}

/**
 * Full violation rows for one CAMIS. Called at listing ISR time, never as a
 * single build step over every published page.
 */
async function loadFullSeries(id: string): Promise<InspectionSeries | null> {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set(
    "$select",
    "camis,inspection_date,inspection_type,score,grade,violation_code,violation_description,critical_flag,record_date"
  )
  url.searchParams.set("$where", `camis='${id}' AND inspection_date IS NOT NULL`)
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(FULL_ROW_LIMIT))
  const json = await sodaJson(url, id)
  if (!json) return null
  const series = reduceInspectionRows(json, FULL_ROW_LIMIT)
  const violations = latestViolationLines(json, { fullText: true })
  return {
    visits: series.visits,
    truncated: series.truncated,
    latestViolationLines: violations.lines,
    recordDate: violations.recordDate,
    latestInspectionType: latestInspectionType(json),
  }
}

/**
 * One row per inspection date for a CAMIS, from dataset 43nn-pn8j.
 * Frozen CTR listings keep the snapshot, then a grouped Socrata fallback.
 * Other listings read the full city rows at request or ISR time so the page
 * can show official violation text and inspection type. A miss leaves the
 * listing on the stored grade, score, and date. Null means the file was
 * not read.
 */
export const loadInspectionSeries = cache(async (
  camis: string | null | undefined,
  slug?: string | null
): Promise<InspectionSeries | null> => {
  const id = camis?.trim() ?? ""
  if (!/^\d{1,12}$/.test(id)) return null
  const enrich = listingDohmhFactsAllowed(slug)
  if (!enrich) {
    const stored = storedInspectionSeries(id)
    if (stored) return stored
    return loadGroupedSeries(id)
  }
  const live = await loadFullSeries(id)
  if (live) return live
  const stored = storedInspectionSeries(id)
  if (stored) return stored
  return loadGroupedSeries(id)
})
