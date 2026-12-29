import { cache } from "react"
import { DOHMH_SODA_URL } from "@/lib/dohmh-refresh"
import { reduceInspectionRows, type InspectionSeries } from "@/lib/inspection-glance"
import { storedInspectionSeries } from "@/lib/inspection-history-store"
import { latestCityInspection } from "@/lib/latest-city-file"

const ROW_LIMIT = 100

/**
 * One row per inspection date for a CAMIS, from dataset 43nn-pn8j.
 * Grouped so the call does not download every violation line. The fetch
 * uses the same revalidate window as the listing page. A no-store retry
 * would switch a cached page to dynamic and 500. A miss leaves the
 * listing on the stored grade, score, and date. Null means the file was
 * not read.
 */
export const loadInspectionSeries = cache(async (
  camis: string | null | undefined
): Promise<InspectionSeries | null> => {
  const id = camis?.trim() ?? ""
  if (!/^\d{1,12}$/.test(id)) return null
  const stored = storedInspectionSeries(id)
  const storedNewest = stored?.visits[0]?.dateIso ?? null
  const cityNewest = latestCityInspection(id)?.inspectionDate ?? null
  if (stored && (!cityNewest || (storedNewest != null && storedNewest >= cityNewest))) return stored
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", "inspection_date,score,grade,count(violation_code) as violations")
  url.searchParams.set("$where", `camis='${id}' AND inspection_date IS NOT NULL`)
  url.searchParams.set("$group", "inspection_date,score,grade")
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(ROW_LIMIT))
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "eatrealfoodnyc-research",
  }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(12_000),
      next: { revalidate: 86_400, tags: [`dohmh-camis-${id}`] },
    })
    if (!response.ok) return stored
    const json: unknown = await response.json()
    if (!Array.isArray(json)) return stored
    return reduceInspectionRows(json, ROW_LIMIT)
  } catch {
    return stored
  }
})
