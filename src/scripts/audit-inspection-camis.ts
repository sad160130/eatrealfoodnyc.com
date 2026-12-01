/**
 * Count listings whose stored grade, score, and date belong to a different
 * CAMIS than the listing's own. Reads NYC Open Data 43nn-pn8j and the
 * restaurant table. Does not write.
 *
 *   npx tsx src/scripts/audit-inspection-camis.ts
 *   npx tsx src/scripts/audit-inspection-camis.ts --since=2022-01-01
 */
import * as path from "path"
import dotenv from "dotenv"
import { inspectionCamisMismatches } from "../lib/dohmh-grade"
import {
  DOHMH_SCRIPT_MAX_ROWS,
  DOHMH_SCRIPT_PAGE_SIZE,
  DOHMH_SODA_URL,
  fetchDohmhInspections,
  snapshotsFromInspections,
} from "../lib/dohmh-refresh"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { prisma } = require("../lib/db") as { prisma: import("@prisma/client").PrismaClient }

function sinceDate(): string {
  const arg = process.argv.find((value) => value.startsWith("--since="))
  if (arg) return arg.slice("--since=".length)
  const date = new Date()
  date.setUTCFullYear(date.getUTCFullYear() - 4)
  return date.toISOString().slice(0, 10)
}

async function recordDate(): Promise<string | null> {
  const url = new URL(DOHMH_SODA_URL)
  url.searchParams.set("$select", "max(record_date)")
  const response = await fetch(url)
  if (!response.ok) throw new Error(`record_date request failed (${response.status})`)
  const body: unknown = await response.json()
  if (!Array.isArray(body) || !body[0] || typeof body[0] !== "object") return null
  const value = (body[0] as Record<string, unknown>).max_record_date
  return typeof value === "string" ? value.slice(0, 10) : null
}

async function main() {
  const since = sinceDate()
  const [restaurants, inspections, datasetRecordDate] = await Promise.all([
    prisma.restaurant.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        borough: true,
        address: true,
        inspection_grade: true,
        inspection_score: true,
        inspection_date: true,
        inspection_camis: true,
        inspection_attribution: true,
      },
    }),
    fetchDohmhInspections({
      since,
      token: process.env.DOHMH_APP_TOKEN,
      pageSize: DOHMH_SCRIPT_PAGE_SIZE,
      maxRows: DOHMH_SCRIPT_MAX_ROWS,
      onPage: ({ offset, pageRows }) => {
        console.log(`Fetched ${pageRows} graded rows (offset ${offset})`)
      },
    }),
    recordDate(),
  ])
  const result = inspectionCamisMismatches(restaurants, snapshotsFromInspections(inspections))
  console.log(`dataset 43nn-pn8j`)
  console.log(`record_date ${datasetRecordDate ?? "unknown"}`)
  console.log(`since ${since}`)
  console.log(`listings ${restaurants.length}`)
  console.log(`graded_rows ${inspections.length}`)
  console.log(`mismatch_count ${result.count}`)
  console.log("examples")
  for (const example of result.examples.slice(0, 10)) {
    console.log(`${example.slug} listing=${example.listingCamis} displayed=${example.displayedCamis}`)
  }
  const verge = result.examples.find((example) => example.slug === "verge")
  console.log(verge ? `verge listing=${verge.listingCamis} displayed=${verge.displayedCamis}` : "verge not in the mismatch list")
  await prisma.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await prisma.$disconnect().catch(() => undefined)
  process.exit(1)
})
