import { prisma } from "@/lib/db"
import { closedSlugs } from "@/config/listing-overrides"
import { PUBLISHED_LISTING_WHERE } from "@/lib/site-stats"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { presentGrade } from "@/lib/grade-display"
import {
  filterRiskCheckerRows,
  paginateRiskCheckerRows,
  type RiskCheckerQuery,
  type RiskCheckerResultRow,
  type RiskCheckerSourceRow,
} from "@/lib/risk-checker"
import { loadCritical24mIndex } from "@/lib/risk-checker-socrata"

export interface RiskCheckerFilterOptions {
  boroughs: string[]
  neighborhoods: Array<{ borough: string; neighborhood: string }>
  cuisines: string[]
}

export interface RiskCheckerPayload {
  rows: RiskCheckerResultRow[]
  total: number
  page: number
  limit: number
  hasMore: boolean
  windowStartIso: string | null
  criticalIndexOk: boolean
  options: RiskCheckerFilterOptions
}

function officialGradeFromRow(row: {
  slug: string
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
  inspection_camis: string | null
  latest_inspection_date: string | null
  latest_inspection_score: number | null
}): { officialGrade: string | null; gradeLabel: string; inspectionDateLabel: string | null } {
  const current = currentInspectionStatus(row)
  const gradeView = presentGrade(
    current.status === "A" || current.status === "B" || current.status === "C"
      ? current.status
      : current.status === "grade pending"
        ? "Z"
        : row.inspection_grade
  )
  return {
    officialGrade: gradeView.dataGrade || null,
    gradeLabel: gradeView.shortLabel,
    inspectionDateLabel: current.dateLong,
  }
}

export async function loadRiskCheckerFilterOptions(borough: string): Promise<RiskCheckerFilterOptions> {
  const closed = closedSlugs()
  const where = {
    ...PUBLISHED_LISTING_WHERE,
    ...(closed.length > 0 ? { slug: { notIn: closed } } : {}),
  }
  const [boroughRows, neighborhoodRows, cuisineRows] = await Promise.all([
    prisma.restaurant.groupBy({
      by: ["borough"],
      where: { ...where, borough: { not: null } },
    }),
    prisma.restaurant.groupBy({
      by: ["borough", "neighborhood"],
      where: {
        ...where,
        neighborhood: { not: null },
        ...(borough ? { borough } : { borough: { not: null } }),
      },
    }),
    prisma.restaurant.groupBy({
      by: ["type"],
      where: { ...where, type: { not: null } },
    }),
  ])
  const boroughs = boroughRows
    .map((row) => row.borough)
    .filter((name): name is string => Boolean(name))
    .sort((a, b) => a.localeCompare(b, "en"))
  const neighborhoods = neighborhoodRows
    .flatMap((row) =>
      row.borough && row.neighborhood ? [{ borough: row.borough, neighborhood: row.neighborhood }] : []
    )
    .sort((a, b) => a.neighborhood.localeCompare(b.neighborhood, "en") || a.borough.localeCompare(b.borough, "en"))
  const cuisines = cuisineRows
    .map((row) => row.type?.trim() ?? "")
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "en"))
  return { boroughs, neighborhoods, cuisines }
}

export async function queryRiskChecker(query: RiskCheckerQuery): Promise<RiskCheckerPayload> {
  const closed = closedSlugs()
  const listings = await prisma.restaurant.findMany({
    where: {
      ...PUBLISHED_LISTING_WHERE,
      ...(closed.length > 0 ? { slug: { notIn: closed } } : {}),
      ...(query.borough ? { borough: query.borough } : {}),
      ...(query.neighborhood ? { neighborhood: query.neighborhood } : {}),
      ...(query.cuisine ? { type: { equals: query.cuisine, mode: "insensitive" } } : {}),
    },
    select: {
      slug: true,
      name: true,
      neighborhood: true,
      borough: true,
      type: true,
      working_hours: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
    },
    orderBy: [{ name: "asc" }, { slug: "asc" }],
  })

  let index = null
  let criticalIndexOk = false
  try {
    index = await loadCritical24mIndex()
    criticalIndexOk = true
  } catch {
    index = null
  }

  const source: RiskCheckerSourceRow[] = listings.map((row) => {
    const grade = officialGradeFromRow(row)
    return {
      slug: row.slug,
      name: row.name,
      neighborhood: row.neighborhood,
      borough: row.borough,
      type: row.type,
      working_hours: row.working_hours,
      inspection_grade: row.inspection_grade,
      inspection_camis: row.inspection_camis,
      officialGrade: grade.officialGrade,
      gradeLabel: grade.gradeLabel,
      inspectionDateLabel: grade.inspectionDateLabel,
    }
  })

  const filtered = filterRiskCheckerRows(source, query, index)
  const page = paginateRiskCheckerRows(filtered, query.page, query.limit)
  const options = await loadRiskCheckerFilterOptions(query.borough)
  return {
    ...page,
    windowStartIso: index?.windowStartIso ?? null,
    criticalIndexOk,
    options,
  }
}
