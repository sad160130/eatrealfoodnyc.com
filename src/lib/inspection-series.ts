import { cache } from "react"
import {
  latestInspectionType,
  latestViolationLines,
  reduceInspectionRows,
  type InspectionSeries,
} from "@/lib/inspection-glance"
import { storedInspectionSeries } from "@/lib/inspection-history-store"
import { listingDohmhFactsAllowed } from "@/lib/listing-dohmh-facts"
import { fetchSodaJson } from "@/lib/soda-fetch"

const GROUPED_ROW_LIMIT = 100
const FULL_ROW_LIMIT = 5000

async function sodaJson(params: Record<string, string>, camis: string, label: string): Promise<unknown[] | null> {
  try {
    const json = await fetchSodaJson({
      params,
      revalidateSeconds: 86_400,
      tags: [`dohmh-camis-${camis}`],
      timeoutMs: 12_000,
      label,
      logEvent: "listing_inspection_series_retry",
    })
    return Array.isArray(json) ? json : null
  } catch {
    return null
  }
}

async function loadGroupedSeries(id: string): Promise<InspectionSeries | null> {
  const json = await sodaJson({
    $select: "inspection_date,score,grade,count(violation_code) as violations",
    $where: `camis='${id}' AND inspection_date IS NOT NULL`,
    $group: "inspection_date,score,grade",
    $order: "inspection_date DESC",
    $limit: String(GROUPED_ROW_LIMIT),
  }, id, "listing inspection history")
  if (!json) return null
  return reduceInspectionRows(json, GROUPED_ROW_LIMIT)
}

/**
 * Full violation rows for one CAMIS. Called at listing ISR time, never as a
 * single build step over every published page.
 */
async function loadFullSeries(id: string): Promise<InspectionSeries | null> {
  const json = await sodaJson({
    $select: "camis,inspection_date,inspection_type,score,grade,violation_code,violation_description,critical_flag,record_date",
    $where: `camis='${id}' AND inspection_date IS NOT NULL`,
    $order: "inspection_date DESC",
    $limit: String(FULL_ROW_LIMIT),
  }, id, "listing inspection facts")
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
