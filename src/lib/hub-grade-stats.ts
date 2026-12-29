import { cache } from "react"
import { prisma } from "./db"
import { formatMonthYear, latestInspectionDate } from "./inspection-dates"
import { isCurrentGradeA } from "./latest-city-inspection"
import { currentInspectionStatus } from "./current-inspection-status"
import { productionCurrentGradeAWhere } from "./current-grade-a-query"
import { loadClosedNoReopenIndex } from "./closure-status-load"

type GradeWhere = {
  borough?: string
  neighborhood?: string
  dietary_tags?: { contains: string }
}

/**
 * Published, operational listings only. Grade counts used in titles and
 * meta descriptions come from this query so a benefit cannot cite an
 * unpublished row.
 * `cache()` dedupes generateMetadata and the page. The key is a string
 * because React compares arguments with Object.is.
 */
async function queryProductionGradeStats(where: GradeWhere) {
  await loadClosedNoReopenIndex()
  const published = {
    ...where,
    is_published: true,
    business_status: "OPERATIONAL" as const,
  }
  const gradeAWhere = await productionCurrentGradeAWhere()
  const [count, gradeA, gradeB, gradeC, dated] = await Promise.all([
    prisma.restaurant.count({ where: published }),
    prisma.restaurant.count({ where: { ...published, ...gradeAWhere } }),
    prisma.restaurant.count({ where: { ...published, inspection_grade: "B" } }),
    prisma.restaurant.count({ where: { ...published, inspection_grade: "C" } }),
    prisma.restaurant.findMany({
      where: { ...published, inspection_date: { not: null } },
      distinct: ["inspection_date"],
      select: { inspection_date: true },
    }),
  ])
  const latest = latestInspectionDate(dated.map((row) => row.inspection_date))
  return {
    count,
    gradeA,
    gradeB,
    gradeC,
    graded: gradeA + gradeB + gradeC,
    latestMonth: latest ? formatMonthYear(latest) : null,
    latestIso: latest ? latest.toISOString().slice(0, 10) : null,
  }
}

async function queryGradeStats(where: GradeWhere, production = false) {
  if (production) return queryProductionGradeStats(where)
  const published = {
    ...where,
    is_published: true,
    business_status: "OPERATIONAL" as const,
  }
  const rows = await prisma.restaurant.findMany({
    where: published,
    select: {
      slug: true,
      name: true,
      borough: true,
      address: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      inspection_attribution: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
    },
  })
  const count = rows.length
  let gradeA = 0
  let gradeB = 0
  let gradeC = 0
  const dates: Array<string | null> = []
  for (const row of rows) {
    const current = currentInspectionStatus(row)
    if (isCurrentGradeA(row)) gradeA += 1
    else if (current.status === "B") gradeB += 1
    else if (current.status === "C") gradeC += 1
    dates.push(current.dateIso ?? row.inspection_date)
  }
  const latest = latestInspectionDate(dates)
  return {
    count,
    gradeA,
    gradeB,
    gradeC,
    graded: gradeA + gradeB + gradeC,
    latestMonth: latest ? formatMonthYear(latest) : null,
    latestIso: latest ? latest.toISOString().slice(0, 10) : null,
  }
}

const loadGradeStats = cache((key: string) => {
  const parsed = JSON.parse(key) as { borough: string | null; neighborhood: string | null; tag: string | null; production: boolean }
  const where: GradeWhere = {}
  if (parsed.borough) where.borough = parsed.borough
  if (parsed.neighborhood) where.neighborhood = parsed.neighborhood
  if (parsed.tag) where.dietary_tags = { contains: parsed.tag }
  return queryGradeStats(where, parsed.production)
})

export function gradeStatsFor(where: GradeWhere, options?: { production?: boolean }) {
  return loadGradeStats(JSON.stringify({
    borough: where.borough ?? null,
    neighborhood: where.neighborhood ?? null,
    tag: where.dietary_tags?.contains ?? null,
    production: Boolean(options?.production),
  }))
}
