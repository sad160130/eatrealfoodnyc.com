import snapshot from "@/data/latest-city-inspections.json"
import { addressKeyFromDohmh, normalizeBorough } from "@/lib/dohmh-grade"

/**
 * Newest NYC DOHMH inspection per CAMIS, including visits with no letter.
 * Built by src/scripts/pull-latest-city-inspections.ts. Display and counts
 * read this file so a later ungraded visit replaces an older stored A.
 */
export interface LatestCityInspection {
  camis: string
  grade: string | null
  score: number | null
  inspectionDate: string
  building: string | null
  street: string | null
  zip: string | null
  name: string
  borough: string | null
  addressKey: string | null
}

interface SnapshotFile {
  source: string
  fetchedAt: string
  camisCount: number
  byCamis: Record<string, [string | null, number | null, string, string | null, string | null, string | null, string, string | null]>
}

const file = snapshot as unknown as SnapshotFile

const byCamis = new Map<string, LatestCityInspection>()
const byAddress = new Map<string, LatestCityInspection[]>()

for (const [camis, packed] of Object.entries(file.byCamis)) {
  const row: LatestCityInspection = {
    camis,
    grade: packed[0],
    score: packed[1],
    inspectionDate: packed[2],
    building: packed[3],
    street: packed[4],
    zip: packed[5],
    name: packed[6],
    borough: normalizeBorough(packed[7]),
    addressKey: addressKeyFromDohmh({ building: packed[3], street: packed[4], zip: packed[5] }),
  }
  byCamis.set(camis, row)
  if (row.addressKey) {
    const list = byAddress.get(row.addressKey) ?? []
    list.push(row)
    byAddress.set(row.addressKey, list)
  }
}

export function latestCityFetchedAt(): string {
  return file.fetchedAt
}

export function latestCityInspection(camis: string | null | undefined): LatestCityInspection | null {
  const id = camis?.trim() ?? ""
  if (!/^\d{1,12}$/.test(id)) return null
  return byCamis.get(id) ?? null
}

export function latestCityInspectionsAt(addressKey: string | null | undefined): LatestCityInspection[] {
  if (!addressKey) return []
  return byAddress.get(addressKey) ?? []
}
