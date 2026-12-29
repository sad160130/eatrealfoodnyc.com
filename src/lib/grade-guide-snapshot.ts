import { formatLongDate, latestInspectionDate } from "@/lib/inspection-dates"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { currentInspectionStatus } from "@/lib/current-inspection-status"

/**
 * Counts for the health-grades guide. Every input row is already a published
 * listing. Dates are M/D/YYYY strings; string order is not chronological.
 */
export interface PublishedGradeSnapshot {
  published: number
  A: number
  B: number
  C: number
  pendingZ: number
  pendingP: number
  pending: number
  /** Published listings with no A, B, C, Z, or P on file. */
  ungraded: number
  /** Stored letter is older than a newer ungraded city inspection. */
  pendingReinspection: number
  /** Grade A divided by published listings, rounded to the nearest percent. */
  gradeAShareOfPublished: number
  latestInspectionIso: string | null
  latestInspectionLabel: string | null
}

export function summarizePublishedGrades(
  rows: Array<{
    inspection_grade: string | null
    inspection_date?: string | null
    latest_inspection_date?: string | null
    latest_inspection_score?: number | null
    inspection_score?: number | null
    inspection_camis?: string | null
    inspection_attribution?: string | null
    name?: string | null
    address?: string | null
    borough?: string | null
    slug?: string | null
  }>,
  options?: { production?: boolean },
): PublishedGradeSnapshot {
  let A = 0
  let B = 0
  let C = 0
  let pendingZ = 0
  let pendingP = 0
  let pendingReinspection = 0
  const dates: Array<string | null | undefined> = []
  const production = Boolean(options?.production)

  for (const row of rows) {
    const raw = (row.inspection_grade ?? "").trim()
    const code = raw.toUpperCase()
    const currentA = isCurrentGradeA(row, { production })
    // A stored A is not current when the latest city visit has no letter.
    if (raw === "A" && !currentA) pendingReinspection += 1
    else if (production ? code === "A" : currentA) A += 1
    else if (production && code === "B") B += 1
    else if (production && code === "C") C += 1
    else if (!production && currentInspectionStatus(row).status === "B") B += 1
    else if (!production && currentInspectionStatus(row).status === "C") C += 1
    else if (code === "Z") pendingZ += 1
    else if (code === "P") pendingP += 1
    dates.push(row.inspection_date)
  }

  const published = rows.length
  const pending = pendingZ + pendingP
  const latest = latestInspectionDate(dates)

  return {
    published,
    A,
    B,
    C,
    pendingZ,
    pendingP,
    pending,
    pendingReinspection,
    ungraded: published - A - B - C - pending - pendingReinspection,
    gradeAShareOfPublished: published > 0 ? Math.round((A / published) * 100) : 0,
    latestInspectionIso: latest ? latest.toISOString().slice(0, 10) : null,
    latestInspectionLabel: latest ? formatLongDate(latest) : null,
  }
}
