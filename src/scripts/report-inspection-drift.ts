/**
 * Read-only report. Writes a CSV of published listings whose stored CAMIS is
 * missing from the current NYC Open Data file, or whose newest city inspection
 * is newer than the date on the listing. Does not update the database.
 *
 *   npx tsx src/scripts/report-inspection-drift.ts
 *   npx tsx src/scripts/report-inspection-drift.ts --out=data/inspection-drift.csv
 */
import * as fs from "fs"
import * as path from "path"
import dotenv from "dotenv"
import {
  inspectionDriftCsv,
  inspectionDriftRows,
  type CityInspection,
} from "../lib/latest-city-inspection"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

const SODA = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"
const PAGE_SIZE = 50_000

function outPath(): string {
  const arg = process.argv.find((value) => value.startsWith("--out="))
  return arg ? arg.slice("--out=".length) : path.join("data", "inspection-drift.csv")
}

async function soda(params: Record<string, string>): Promise<unknown[]> {
  const url = new URL(SODA)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const headers: Record<string, string> = {}
  const token = process.env.DOHMH_APP_TOKEN
  if (token) headers["X-App-Token"] = token
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error(`DOHMH request failed (${response.status})`)
  const body: unknown = await response.json()
  if (!Array.isArray(body)) throw new Error("DOHMH response was not a list")
  return body
}

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

function score(value: unknown): number | null {
  const raw = text(value)
  if (raw == null) return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

async function fetchCurrentCamis(): Promise<CityInspection[]> {
  const rows: CityInspection[] = []
  for (let offset = 0; offset < 500_000; offset += PAGE_SIZE) {
    const page = await soda({
      $select: "camis,max(inspection_date) as inspection_date",
      $group: "camis",
      $order: "camis",
      $limit: String(PAGE_SIZE),
      $offset: String(offset),
    })
    for (const row of page) {
      if (!row || typeof row !== "object") continue
      const record = row as Record<string, unknown>
      const camis = text(record.camis)
      if (!camis) continue
      rows.push({
        camis,
        grade: null,
        score: null,
        inspectionDate: text(record.inspection_date),
        inspectionType: null,
      })
    }
    console.log(`CAMIS page ${offset}: ${page.length}`)
    if (page.length < PAGE_SIZE) return rows
  }
  throw new Error("DOHMH CAMIS list exceeded the page cap")
}

async function fetchCamisDetails(ids: string[]): Promise<CityInspection[]> {
  const rows: CityInspection[] = []
  const numeric = ids.filter((id) => /^\d+$/.test(id))
  for (let index = 0; index < numeric.length; index += 40) {
    const chunk = numeric.slice(index, index + 40).map((id) => `'${id}'`).join(",")
    const page = await soda({
      $select: "camis,grade,score,inspection_date,inspection_type",
      $where: `camis in(${chunk})`,
      $order: "inspection_date DESC",
      $limit: String(PAGE_SIZE),
    })
    for (const row of page) {
      if (!row || typeof row !== "object") continue
      const record = row as Record<string, unknown>
      const camis = text(record.camis)
      if (!camis) continue
      rows.push({
        camis,
        grade: text(record.grade),
        score: score(record.score),
        inspectionDate: text(record.inspection_date),
        inspectionType: text(record.inspection_type),
      })
    }
  }
  return rows
}

async function main() {
  if (process.argv.includes("--apply")) {
    console.error("This script is read-only and does not update listings.")
    process.exit(1)
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { prisma } = require("../lib/db") as { prisma: import("@prisma/client").PrismaClient }
  const listings = await prisma.restaurant.findMany({
    where: { is_published: true },
    select: {
      slug: true,
      name: true,
      is_published: true,
      inspection_camis: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
    },
  })
  const current = await fetchCurrentCamis()
  const flagged = inspectionDriftRows(listings, current)
  const newer = flagged.filter((row) => row.reason === "newer-inspection").map((row) => row.camis)
  const details = newer.length > 0 ? await fetchCamisDetails(newer) : []
  const rows = inspectionDriftRows(listings, [...current, ...details])
  const destination = outPath()
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  fs.writeFileSync(destination, inspectionDriftCsv(rows))
  const absent = rows.filter((row) => row.reason === "camis-absent").length
  const newerCount = rows.filter((row) => row.reason === "newer-inspection").length
  console.log(`Wrote ${rows.length} rows (${absent} CAMIS absent, ${newerCount} newer inspection) to ${destination}`)
  console.log("No database rows were changed.")
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "report failed"
  console.error(message.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[redacted]"))
  process.exit(1)
})
