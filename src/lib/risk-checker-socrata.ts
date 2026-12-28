import { DOHMH_SODA_URL } from "@/lib/dohmh-refresh"
import { memoizeSuccess } from "@/lib/success-memo"
import { windowStartIso, type CriticalIndex } from "@/lib/risk-checker"

const PAGE = 50_000
const INDEX_TTL_MS = 6 * 60 * 60 * 1000

async function sodaRows(params: Record<string, string>): Promise<unknown[]> {
  const rows: unknown[] = []
  for (let offset = 0; offset < 200_000; offset += PAGE) {
    const url = new URL(DOHMH_SODA_URL)
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
    url.searchParams.set("$limit", String(PAGE))
    url.searchParams.set("$offset", String(offset))
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "eatrealfoodnyc-research",
    }
    if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) })
    if (!response.ok) throw new Error(`Socrata HTTP ${response.status}`)
    const json: unknown = await response.json()
    if (!Array.isArray(json)) throw new Error("Socrata response was not an array")
    rows.push(...json)
    if (json.length < PAGE) return rows
  }
  throw new Error("Socrata grouped pull exceeded the page cap")
}

function camisOf(row: unknown): string | null {
  if (!row || typeof row !== "object") return null
  const id = String((row as Record<string, unknown>).camis ?? "").trim()
  return /^\d{1,12}$/.test(id) ? id : null
}

export async function loadCritical24mIndex(now: Date = new Date()): Promise<CriticalIndex> {
  const windowStart = windowStartIso(now)
  return memoizeSuccess(`critical-24m:${windowStart}`, INDEX_TTL_MS, async () => {
    const whereDate = `inspection_date >= '${windowStart}T00:00:00.000' AND inspection_date IS NOT NULL`
    const [inspectedRows, criticalRows] = await Promise.all([
      sodaRows({
        $select: "camis",
        $where: whereDate,
        $group: "camis",
      }),
      sodaRows({
        $select: "camis,count(*) as n",
        $where: `${whereDate} AND critical_flag='Critical' AND violation_code IS NOT NULL`,
        $group: "camis",
      }),
    ])
    const inspectedCamis = new Set<string>()
    for (const row of inspectedRows) {
      const id = camisOf(row)
      if (id) inspectedCamis.add(id)
    }
    const criticalCounts = new Map<string, number>()
    for (const row of criticalRows) {
      const id = camisOf(row)
      if (!id) continue
      const raw = (row as Record<string, unknown>).n
      const count = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? "0"), 10)
      if (!Number.isFinite(count) || count < 0) continue
      criticalCounts.set(id, Math.trunc(count))
    }
    return {
      windowStartIso: windowStart,
      fetchedAtIso: new Date().toISOString(),
      inspectedCamis,
      criticalCounts,
    }
  })
}
