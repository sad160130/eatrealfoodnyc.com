/**
 * Re-sync inspection_grade from NYC Open Data 43nn-pn8j.
 *
 * restaurants.inspection_grade is one column. The city file keeps every
 * inspection, and several permits can share a street address. The grade,
 * score, and date written here come from the listing's own CAMIS.
 *
 * Dry-run by default. --apply writes a listing only from its own CAMIS:
 * a unique DBA match at the same address, a CAMIS already stored on the row,
 * or the single CAMIS at that address in this full lookback. Name-only
 * matches stay skipped. The daily cron does not use the single-address
 * fallback, because a 14-day window makes a shared address look unique.
 * A grade that stays the same still updates when the inspection date, score,
 * or CAMIS changed. This full lookback trusts the fetched latest even when
 * that calendar day is older than the stored text. The daily cron does not.
 * Before any write, the previous grade fields are saved under data/.
 * That backup is local and is not the 2026-11-15 file.
 *
 *   npx tsx src/scripts/refresh-dohmh-inspections.ts
 *   npx tsx src/scripts/refresh-dohmh-inspections.ts --since=2024-01-01
 *   npx tsx src/scripts/refresh-dohmh-inspections.ts --apply
 */
import * as fs from "fs"
import * as path from "path"
import dotenv from "dotenv"
import { planInspectionUpdates } from "../lib/dohmh-grade"
import {
  DOHMH_SCRIPT_MAX_ROWS,
  DOHMH_SCRIPT_PAGE_SIZE,
  fetchDohmhInspections,
  snapshotsFromInspections,
} from "../lib/dohmh-refresh"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { prisma } = require("../lib/db") as { prisma: import("@prisma/client").PrismaClient }
const { applyInspectionWrites } = require("../lib/dohmh-refresh-db") as {
  applyInspectionWrites: typeof import("../lib/dohmh-refresh-db").applyInspectionWrites
}

function sinceDate(): string {
  const arg = process.argv.find((value) => value.startsWith("--since="))
  if (arg) return arg.slice("--since=".length)
  const date = new Date()
  date.setUTCFullYear(date.getUTCFullYear() - 4)
  return date.toISOString().slice(0, 10)
}

async function main() {
  const apply = process.argv.includes("--apply")
  const since = sinceDate()
  console.log(apply ? "Mode: APPLY" : "Mode: dry run. No rows will be changed")
  console.log(`Graded inspections on or after ${since}`)

  const [restaurants, inspections] = await Promise.all([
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
      includeUngraded: true,
      onPage: ({ offset, pageRows }) => {
        console.log(`Fetched ${pageRows} inspection rows (offset ${offset})`)
      },
    }),
  ])
  const snapshots = snapshotsFromInspections(inspections)
  const plan = planInspectionUpdates(restaurants, snapshots, { replaceOlder: true, loneAddress: true })

  console.log(`Graded inspection rows: ${inspections.length}`)
  console.log(`Establishments with a grade code: ${snapshots.length}`)
  console.log(`Restaurants: ${restaurants.length}`)
  console.log(`Matched: ${plan.matched}`)
  console.log(`Unmatched: ${plan.unmatched}`)
  const gradeChanges = plan.writes.filter((write) => write.fromGrade !== write.toGrade)
  console.log(`Rows to write: ${plan.writes.length}`)
  console.log(`Grade letter would change: ${gradeChanges.length}`)
  console.log(`Name-only matches skipped: ${plan.skippedNameOnly}`)
  console.log(`CAMIS rows to write: ${plan.writes.filter((write) => write.matchedBy === "camis").length}`)
  const byId = new Map(restaurants.map((row) => [row.id, row]))
  const interesting = plan.writes.filter((write) =>
    /chamoun|ras plant|coletta|loaded|tap brazilian|verge|dumplings/i.test(byId.get(write.id)?.name ?? "")
  )
  console.log("\nNamed examples:")
  for (const write of interesting) {
    const name = byId.get(write.id)?.name
    console.log(`  ${name}: ${write.fromGrade ?? "none"} -> ${write.toGrade ?? "none"} (${write.toDate}, CAMIS ${write.camis}, via ${write.matchedBy})`)
  }
  console.log("\nSample of other writes:")
  for (const write of plan.writes.filter((row) => !interesting.includes(row)).slice(0, 12)) {
    const name = byId.get(write.id)?.name
    console.log(
      `  ${name}: ${write.fromGrade ?? "none"} -> ${write.toGrade ?? "none"} on ${write.toDate} (was ${write.fromDate ?? "none"})`
    )
  }

  if (!apply) {
    console.log("\nDry run only. Re-run with --apply to write each listing from its own CAMIS. Name-only matches stay unchanged.")
    await prisma.$disconnect()
    return
  }

  const backup = {
    generatedAt: new Date().toISOString(),
    since,
    applied: plan.writes.length,
    skippedNameOnly: plan.skippedNameOnly,
    camisMatches: plan.writes.filter((write) => write.matchedBy === "camis").length,
    rows: plan.writes.map((write) => {
      const row = byId.get(write.id)
      return {
        id: write.id,
        slug: row?.slug ?? null,
        name: row?.name ?? null,
        matchedBy: write.matchedBy,
        camis: write.camis,
        previous: {
          inspection_grade: row?.inspection_grade ?? null,
          inspection_score: row?.inspection_score ?? null,
          inspection_date: row?.inspection_date ?? null,
        },
        next: {
          inspection_grade: write.toGrade,
          inspection_score: write.toScore,
          inspection_date: write.toDate,
        },
      }
    }),
    skippedNameOnlySample: plan.nameOnlySample,
  }
  const backupPath = path.join(process.cwd(), "data", "grade-backup-camis.json")
  fs.mkdirSync(path.dirname(backupPath), { recursive: true })
  fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2))
  console.log(`Wrote backup ${backupPath} (${backup.rows.length} rows) before any update.`)

  const written = await applyInspectionWrites(plan.writes)
  console.log(`\nUpdated ${written} restaurants from their own CAMIS. Skipped ${plan.skippedNameOnly} name-only matches.`)
  await prisma.$disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
