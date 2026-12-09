import snapshot from "@/data/inspection-history.json"
import type { InspectionSeries, InspectionVisit, ViolationLine } from "@/lib/inspection-glance"

/**
 * Pre-fetched NYC Open Data history for published CAMIS ids.
 * Restaurant pages read this file. They call Socrata only when a CAMIS
 * is absent, so a build does not request the dataset once per listing.
 */
export interface StoredInspection {
  visits: InspectionVisit[]
  truncated: boolean
  latestViolationLines: ViolationLine[]
  recordDate: string | null
}

interface SnapshotFile {
  source: string
  fetchedAt: string | null
  byCamis: Record<string, StoredInspection>
}

const file = snapshot as SnapshotFile

export function inspectionHistoryFetchedAt(): string | null {
  return file.fetchedAt
}

export function storedInspection(camis: string | null | undefined): StoredInspection | null {
  const id = camis?.trim() ?? ""
  if (!/^\d{1,12}$/.test(id)) return null
  return file.byCamis[id] ?? null
}

export function storedInspectionSeries(camis: string | null | undefined): InspectionSeries | null {
  const stored = storedInspection(camis)
  if (!stored) return null
  return {
    visits: stored.visits,
    truncated: stored.truncated,
    latestViolationLines: stored.latestViolationLines,
    recordDate: stored.recordDate,
  }
}
