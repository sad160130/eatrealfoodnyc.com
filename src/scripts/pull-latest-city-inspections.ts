/**
 * Write src/data/latest-city-inspections.json from NYC Open Data 43nn-pn8j.
 * One row per CAMIS: the newest inspection date, including visits with no letter.
 * Does not write the database.
 *
 *   npx tsx src/scripts/pull-latest-city-inspections.ts
 */
import * as fs from "fs"
import * as path from "path"
import { DOHMH_SODA_URL } from "../lib/dohmh-refresh"

const PAGE = 50_000
const OUT = path.join(process.cwd(), "src/data/latest-city-inspections.json")

interface CityRow {
  camis: string
  dba: string
  boro: string | null
  building: string | null
  street: string | null
  zip: string | null
  grade: string | null
  score: number | null
  inspectionDate: string
}

function field(row: unknown, key: string): string | null {
  if (!row || typeof row !== "object") return null
  const value = (row as Record<string, unknown>)[key]
  if (typeof value === "string") return value
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

function parse(row: unknown): CityRow | null {
  const camis = field(row, "camis")?.trim() ?? ""
  const dba = field(row, "dba")?.trim() ?? ""
  const inspectionDate = field(row, "inspection_date")?.slice(0, 10) ?? ""
  if (!/^\d{1,12}$/.test(camis) || !dba || !/^\d{4}-\d{2}-\d{2}$/.test(inspectionDate)) return null
  if (inspectionDate === "1900-01-01") return null
  const scoreRaw = field(row, "score")
  const score = scoreRaw == null || scoreRaw === "" ? null : Number(scoreRaw)
  const gradeRaw = field(row, "grade")?.trim().toUpperCase() || null
  return {
    camis,
    dba,
    boro: field(row, "boro"),
    building: field(row, "building"),
    street: field(row, "street"),
    zip: field(row, "zipcode"),
    grade: gradeRaw,
    score: score != null && Number.isFinite(score) ? Math.trunc(score) : null,
    inspectionDate,
  }
}

async function fetchPage(offset: number): Promise<unknown[]> {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", "camis,dba,boro,building,street,zipcode,grade,score,inspection_date")
  url.searchParams.set("$where", "inspection_date IS NOT NULL")
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(PAGE))
  url.searchParams.set("$offset", String(offset))
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "eatrealfoodnyc-research" }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(90_000) })
    if (response.ok) {
      const json: unknown = await response.json()
      if (!Array.isArray(json)) throw new Error("Socrata response was not an array")
      return json
    }
    if (response.status !== 429 && response.status < 500) throw new Error(`Socrata HTTP ${response.status}`)
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
  }
  throw new Error("Socrata retries exhausted")
}

function better(current: CityRow, incoming: CityRow): CityRow {
  if (incoming.inspectionDate > current.inspectionDate) return incoming
  if (incoming.inspectionDate < current.inspectionDate) return current
  const letter = (value: string | null) => value === "A" || value === "B" || value === "C" || value === "Z" || value === "P" || value === "N"
  if (!letter(current.grade) && letter(incoming.grade)) return { ...incoming, score: incoming.score ?? current.score }
  if (current.score == null && incoming.score != null) return { ...current, score: incoming.score }
  return current
}

async function main() {
  const byCamis = new Map<string, CityRow>()
  let fetched = 0
  for (let offset = 0; offset < 2_000_000; offset += PAGE) {
    const page = await fetchPage(offset)
    fetched += page.length
    for (const raw of page) {
      const row = parse(raw)
      if (!row) continue
      const current = byCamis.get(row.camis)
      byCamis.set(row.camis, current ? better(current, row) : row)
    }
    console.log(`Fetched ${fetched} rows, ${byCamis.size} CAMIS`)
    if (page.length < PAGE) break
  }
  const packed: Record<string, [string | null, number | null, string, string | null, string | null, string | null, string, string | null]> = {}
  for (const row of [...byCamis.values()].sort((a, b) => a.camis.localeCompare(b.camis))) {
    packed[row.camis] = [row.grade, row.score, row.inspectionDate, row.building, row.street, row.zip, row.dba, row.boro]
  }
  const payload = {
    source: "NYC Open Data 43nn-pn8j",
    fetchedAt: new Date().toISOString().slice(0, 10),
    camisCount: byCamis.size,
    byCamis: packed,
  }
  fs.writeFileSync(OUT, JSON.stringify(payload))
  console.log(`Wrote ${OUT} (${byCamis.size} CAMIS)`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
