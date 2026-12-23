import { cache } from "react"
import { prisma } from "@/lib/db"
import { formatLongDate, latestInspectionDate } from "@/lib/inspection-dates"
import { memoizeSuccess } from "@/lib/success-memo"
import { PUBLISHED_LISTING_WHERE } from "@/lib/site-stats"
import { isCtrTestPath } from "@/lib/page-freshness"

export const INSPECTION_REFRESH_LABEL = "Inspection data last refreshed"
export const INSPECTION_REFRESH_TTL_MS = 60_000
export const DOHMH_DATASET_ID = "43nn-pn8j"

export function inspectionRefreshAllowedOnPath(path: string): boolean {
  return !isCtrTestPath(path)
}

/**
 * Newest stored DOHMH inspection day among published listings.
 * Reads inspection_date and latest_inspection_date, both copied from
 * NYC Open Data 43nn-pn8j. A missing date stays null. Nothing is hardcoded.
 */
export function newestStoredInspectionDate(
  rows: Array<{
    inspection_date?: string | null
    latest_inspection_date?: string | null
  }>
): Date | null {
  return latestInspectionDate(
    rows.flatMap((row) => [row.inspection_date, row.latest_inspection_date])
  )
}

export function inspectionRefreshStampText(date: Date | null): string | null {
  if (!date) return null
  return `${INSPECTION_REFRESH_LABEL} ${formatLongDate(date)}`
}

async function queryInspectionRefreshDate(): Promise<Date | null> {
  const [graded, pending] = await Promise.all([
    prisma.restaurant.findMany({
      where: { ...PUBLISHED_LISTING_WHERE, inspection_date: { not: null } },
      distinct: ["inspection_date"],
      select: { inspection_date: true },
    }),
    prisma.restaurant.findMany({
      where: { ...PUBLISHED_LISTING_WHERE, latest_inspection_date: { not: null } },
      distinct: ["latest_inspection_date"],
      select: { latest_inspection_date: true },
    }),
  ])
  return newestStoredInspectionDate([
    ...graded.map((row) => ({ inspection_date: row.inspection_date })),
    ...pending.map((row) => ({ latest_inspection_date: row.latest_inspection_date })),
  ])
}

export const loadInspectionRefreshDate = cache(() =>
  memoizeSuccess("inspection-refresh-date", INSPECTION_REFRESH_TTL_MS, queryInspectionRefreshDate)
)
