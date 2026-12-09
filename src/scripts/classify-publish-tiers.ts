/**
 * Read-only tier list for the restaurant rollout prep.
 *
 * Does not set is_published and does not accept --apply.
 *
 *   npx tsx src/scripts/classify-publish-tiers.ts
 *
 * Writes data/tiers-2026-12-08.json and data/tiers-2026-12-08.csv.
 */
import * as fs from "fs"
import * as path from "path"
import dotenv from "dotenv"
import { classifyTiers, type TierSourceRow } from "../lib/publish-tiers"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

if (process.argv.includes("--apply")) {
  console.error("classify-publish-tiers.ts is read-only. Refusing --apply. No rows were changed.")
  process.exit(1)
}

const { prisma } = require("../lib/db") as {
  prisma: {
    restaurant: { findMany: (args: unknown) => Promise<TierSourceRow[]> }
    $disconnect: () => Promise<void>
  }
}

function csvCell(value: string | number | null): string {
  const text = value == null ? "" : String(value)
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

async function main() {
  const rows = await prisma.restaurant.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
      borough: true,
      neighborhood: true,
      city: true,
      state: true,
      address: true,
      description: true,
      photo: true,
      dietary_tags: true,
      inspection_grade: true,
      inspection_date: true,
      inspection_score: true,
      latitude: true,
      longitude: true,
      reviews: true,
      is_published: true,
      business_status: true,
    },
  })
  const classified = classifyTiers(rows)
  const outDir = path.join(process.cwd(), "data")
  fs.mkdirSync(outDir, { recursive: true })
  const jsonPath = path.join(outDir, "tiers-2026-12-08.json")
  const csvPath = path.join(outDir, "tiers-2026-12-08.csv")
  const payload = {
    generatedBy: "npx tsx src/scripts/classify-publish-tiers.ts",
    readOnly: true,
    ...classified,
  }
  fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2) + "\n")
  const header = ["tier", "slug", "name", "borough", "neighborhood", "grade", "inspection_date", "reviews", "latitude", "longitude"]
  const lines = [header.join(",")]
  for (const tier of ["A1", "A2", "A3", "A4"] as const) {
    for (const row of classified.tiers[tier].rows) {
      lines.push(
        [
          tier,
          row.slug,
          row.name,
          row.borough,
          row.neighborhood,
          row.grade,
          row.inspectionDate,
          row.reviews,
          row.latitude,
          row.longitude,
        ].map(csvCell).join(",")
      )
    }
  }
  fs.writeFileSync(csvPath, lines.join("\n") + "\n")
  console.log(`Rows: ${classified.rows}`)
  console.log(`Published: ${classified.published}`)
  console.log(`Unpublished: ${classified.unpublished}`)
  console.log(`publish-batch.ts style eligible (A/B, no stale or geo gate): ${classified.publishBatchEligible}`)
  for (const tier of ["A1", "A2", "A3", "A4"] as const) {
    console.log(`${tier}: ${classified.tiers[tier].count} ${JSON.stringify(classified.tiers[tier].byBorough)}`)
  }
  console.log("Excluded:", classified.excluded.byReason)
  console.log("Ineligibility codes (unpublished, identity failures only):", classified.excluded.ineligibilityCodes)
  console.log(`Pilot slugs frozen, not published: ${classified.pilot.slugs.length}`)
  console.log(`Wrote ${jsonPath}`)
  console.log(`Wrote ${csvPath}`)
  await prisma.$disconnect()
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
