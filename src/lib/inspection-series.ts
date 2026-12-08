import { cache } from "react"
import { DOHMH_SODA_URL } from "@/lib/dohmh-refresh"
import { reduceInspectionRows, type InspectionSeries } from "@/lib/inspection-glance"

const ROW_LIMIT = 100
const RETRY_STATUSES = new Set([429, 502, 503, 504])

/**
 * One row per inspection date for a CAMIS, from dataset 43nn-pn8j.
 * Grouped so the call does not download every violation line. A miss
 * leaves the listing on the stored grade, score, and date. This does
 * not use the cron retry budget. Null means the file was not read.
 */
export const loadInspectionSeries = cache(async (
  camis: string | null | undefined
): Promise<InspectionSeries | null> => {
  const id = camis?.trim() ?? ""
  if (!/^\d{1,12}$/.test(id)) return null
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

  const read = async (store: boolean): Promise<unknown[] | number | null> => {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(12_000),
      ...(store
        ? { next: { revalidate: 86_400, tags: [`dohmh-camis-${id}`] } }
        : { cache: "no-store" as const }),
    })
    if (!response.ok) return response.status
    const json: unknown = await response.json()
    return Array.isArray(json) ? json : null
  }

  try {
    let body = await read(true)
    if (typeof body === "number" && RETRY_STATUSES.has(body)) {
      await new Promise((resolve) => setTimeout(resolve, 400))
      body = await read(false)
    }
    if (!Array.isArray(body)) return null
    return reduceInspectionRows(body, ROW_LIMIT)
  } catch {
    return null
  }
})
