import { cache } from "react"
import { DOHMH_SODA_URL } from "@/lib/dohmh-refresh"
import { reduceInspectionRows, type InspectionSeries } from "@/lib/inspection-glance"

const ROW_LIMIT = 5000

/**
 * Distinct inspection dates for one CAMIS from dataset 43nn-pn8j.
 * One attempt and a short timeout: a miss leaves the listing on the
 * stored grade, score, and date. This does not use the cron retry budget.
 * Null means the file was not read. An empty visit list means the file
 * returned no dated rows for that CAMIS.
 */
export const loadInspectionSeries = cache(async (
  camis: string | null | undefined
): Promise<InspectionSeries | null> => {
  const id = camis?.trim() ?? ""
  if (!/^\d{1,12}$/.test(id)) return null
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", "inspection_date,score,grade,violation_code")
  url.searchParams.set("$where", `camis='${id}' AND inspection_date IS NOT NULL`)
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
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 86_400, tags: [`dohmh-camis-${id}`] },
    })
    if (!response.ok) return null
    const json: unknown = await response.json()
    if (!Array.isArray(json)) return null
    return reduceInspectionRows(json, ROW_LIMIT)
  } catch {
    return null
  }
})
