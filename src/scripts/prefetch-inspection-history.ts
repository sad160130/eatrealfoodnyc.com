/**
 * Read NYC Open Data 43nn-pn8j for published CAMIS ids and write
 * src/data/inspection-history.json. Does not update the database.
 *
 *   npx tsx src/scripts/prefetch-inspection-history.ts
 */
import * as fs from "fs"
import * as path from "path"
import dotenv from "dotenv"
import { DOHMH_SODA_URL } from "../lib/dohmh-refresh"
import { latestViolationLines, reduceInspectionRows, type InspectionSeries, type ViolationLine } from "../lib/inspection-glance"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

if (process.argv.includes("--apply")) {
  console.error("prefetch-inspection-history.ts only writes src/data/inspection-history.json. Refusing --apply.")
  process.exit(1)
}

const { prisma } = require("../lib/db") as {
  prisma: {
    restaurant: {
      findMany: (args: unknown) => Promise<Array<{ inspection_camis: string | null }>>
    }
    $disconnect: () => Promise<void>
  }
}

const PAGE = 50_000
const BATCH = 20

interface Stored {
  visits: InspectionSeries["visits"]
  truncated: boolean
  latestViolationLines: ViolationLine[]
  recordDate: string | null
}

async function fetchRows(where: string, offset: number): Promise<unknown[]> {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", "camis,inspection_date,score,grade,violation_code,violation_description,critical_flag,record_date")
  url.searchParams.set("$where", where)
  url.searchParams.set("$order", "inspection_date DESC")
  url.searchParams.set("$limit", String(PAGE))
  url.searchParams.set("$offset", String(offset))
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "eatrealfoodnyc-research" }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) })
    if (response.ok) {
      const json: unknown = await response.json()
      if (!Array.isArray(json)) throw new Error("Socrata response was not an array")
      return json
    }
    if (response.status !== 429 && response.status < 500) {
      throw new Error(`Socrata HTTP ${response.status}`)
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
  }
  throw new Error("Socrata retries exhausted")
}

async function rowsForCamis(ids: string[]): Promise<unknown[]> {
  const where = `camis in(${ids.map((id) => `'${id}'`).join(",")})`
  const rows: unknown[] = []
  for (let offset = 0; offset < 500_000; offset += PAGE) {
    const page = await fetchRows(where, offset)
    rows.push(...page)
    if (page.length < PAGE) break
  }
  return rows
}

function groupByCamis(rows: unknown[]): Map<string, unknown[]> {
  const grouped = new Map<string, unknown[]>()
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const camis = String((row as Record<string, unknown>).camis ?? "").trim()
    if (!/^\d{1,12}$/.test(camis)) continue
    const bucket = grouped.get(camis) ?? []
    bucket.push(row)
    grouped.set(camis, bucket)
  }
  return grouped
}

async function main() {
  const listings = await prisma.restaurant.findMany({
    where: { is_published: true, inspection_camis: { not: null } },
    select: { inspection_camis: true },
  })
  const ids = [...new Set(listings.map((row) => (row.inspection_camis ?? "").trim()).filter((id) => /^\d{1,12}$/.test(id)))]
  console.log(`Published CAMIS ids: ${ids.length}`)
  const byCamis: Record<string, Stored> = {}
  let failed = 0
  for (let index = 0; index < ids.length; index += BATCH) {
    const batch = ids.slice(index, index + BATCH)
    try {
      const rows = await rowsForCamis(batch)
      const grouped = groupByCamis(rows)
      for (const id of batch) {
        const camisRows = grouped.get(id) ?? []
        const series = reduceInspectionRows(camisRows, camisRows.length + 1)
        const violations = latestViolationLines(camisRows)
        byCamis[id] = {
          visits: series.visits,
          truncated: series.truncated,
          latestViolationLines: violations.lines,
          recordDate: violations.recordDate,
        }
      }
    } catch (error) {
      failed += batch.length
      const name = error instanceof Error ? error.message : "fetch failed"
      console.error(`Batch ${index} failed: ${name}`)
    }
    if ((index / BATCH) % 10 === 0) console.log(`Fetched ${Math.min(index + BATCH, ids.length)} / ${ids.length}`)
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  const out = path.join(process.cwd(), "src/data/inspection-history.json")
  const payload = {
    source: "NYC Open Data 43nn-pn8j",
    fetchedAt: new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    byCamis,
  }
  fs.writeFileSync(out, JSON.stringify(payload))
  const withVisits = Object.values(byCamis).filter((row) => row.visits.length > 0).length
  const withLines = Object.values(byCamis).filter((row) => row.latestViolationLines.length > 0).length
  console.log(`Wrote ${out}`)
  console.log(`CAMIS stored: ${Object.keys(byCamis).length}`)
  console.log(`With at least one inspection date: ${withVisits}`)
  console.log(`With latest-visit violation rows: ${withLines}`)
  console.log(`CAMIS not stored after a failed batch: ${failed}`)
  await prisma.$disconnect()
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
