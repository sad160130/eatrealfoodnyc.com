import { pinnedCamisForSlug } from "@/config/dohmh-camis-pins"
import {
  addressKeyFromListing,
  normalizeBorough,
  normalizePlaceName,
  toStoredDate,
  toStoredGrade,
} from "@/lib/dohmh-grade"
import { inspectionCorrectionFor } from "@/lib/inspection-correction"
import {
  latestCityInspection,
  latestCityInspectionsAt,
  type LatestCityInspection,
} from "@/lib/latest-city-file"

export interface ListingInspectionTarget {
  slug?: string | null
  name?: string | null
  borough?: string | null
  address?: string | null
  inspection_camis?: string | null
  inspection_attribution?: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
  latest_inspection_type?: string | null
}

function namesMatch(listingName: string | null | undefined, dba: string): boolean {
  const left = normalizePlaceName(listingName ?? "")
  const right = normalizePlaceName(dba)
  if (!left || !right) return false
  if (left === right) return true
  if (left.includes(right) || right.includes(left)) return true
  const leftTokens = left.split(" ").filter((token) => token.length > 2)
  const rightTokens = new Set(right.split(" ").filter((token) => token.length > 2))
  return leftTokens.filter((token) => rightTokens.has(token)).length >= 2
}

function boroughAgrees(listingBorough: string | null | undefined, cityBorough: string | null): boolean {
  const left = normalizeBorough(listingBorough)
  if (!left || !cityBorough) return true
  return left === cityBorough
}

/** True when the city CAMIS address key equals the listing address key. */
export function camisAddressMatchesListing(
  listingAddress: string | null | undefined,
  city: Pick<LatestCityInspection, "addressKey"> | null | undefined
): boolean {
  const listingKey = addressKeyFromListing(listingAddress)
  if (!listingKey || !city?.addressKey) return false
  return listingKey === city.addressKey
}

/** True only when both addresses are known and they are different places. */
export function camisAddressConflictsListing(
  listingAddress: string | null | undefined,
  city: Pick<LatestCityInspection, "addressKey"> | null | undefined
): boolean {
  const listingKey = addressKeyFromListing(listingAddress)
  if (!listingKey || !city?.addressKey) return false
  return listingKey !== city.addressKey
}

/**
 * CAMIS a listing may display. A stored CAMIS is refused when its city
 * address does not match the listing. A reviewed pin stays the write key
 * for that slug. A name-only hit at another address is never used. A
 * shared building needs a unique name match.
 */
export function resolveListingCamis(listing: ListingInspectionTarget): string | null {
  const correction = inspectionCorrectionFor(listing.slug)
  if (correction?.camis) return correction.camis

  const pinned = pinnedCamisForSlug(listing.slug)
  if (pinned) {
    const city = latestCityInspection(pinned)
    if (!city) return null
    return pinned
  }

  const stored = listing.inspection_camis?.trim() || ""
  if (stored) {
    const city = latestCityInspection(stored)
    if (city && !camisAddressConflictsListing(listing.address, city)) return stored
    // Stored CAMIS belongs to another address. Fall through to this listing's address.
  }

  const addressKey = addressKeyFromListing(listing.address)
  const hits = latestCityInspectionsAt(addressKey).filter((row) => boroughAgrees(listing.borough, row.borough))
  const named = hits.filter((row) => namesMatch(listing.name, row.name))
  if (named.length === 1) return named[0].camis
  if (hits.length === 1) return hits[0].camis
  return null
}

export function latestInspectionForListing(listing: ListingInspectionTarget): LatestCityInspection | null {
  const camis = resolveListingCamis(listing)
  return camis ? latestCityInspection(camis) : null
}

function storedGradeFromCity(grade: string | null): string | null {
  const code = grade?.trim().toUpperCase() || ""
  if (code === "A" || code === "B" || code === "C" || code === "Z" || code === "P" || code === "N") {
    return toStoredGrade(code)
  }
  return null
}

/**
 * Read-time overlay. Grade, score, and date come from the latest city
 * inspection for the listing's own CAMIS. An older stored A is not kept
 * when that latest visit has no letter.
 */
export function applyLatestCityInspection<T extends ListingInspectionTarget>(row: T): T {
  const city = latestInspectionForListing(row)
  if (!city) {
    const stored = row.inspection_camis?.trim() || ""
    if (stored) {
      const storedCity = latestCityInspection(stored)
      if (storedCity && camisAddressConflictsListing(row.address, storedCity) && !pinnedCamisForSlug(row.slug)) {
        return {
          ...row,
          inspection_camis: null,
          inspection_grade: null,
          inspection_score: null,
          inspection_date: null,
          latest_inspection_date: null,
          latest_inspection_score: null,
          latest_inspection_type: null,
        }
      }
    }
    return row
  }
  return {
    ...row,
    inspection_camis: city.camis,
    inspection_grade: storedGradeFromCity(city.grade),
    inspection_score: city.score,
    inspection_date: toStoredDate(city.inspectionDate),
    latest_inspection_date: null,
    latest_inspection_score: null,
    latest_inspection_type: null,
  }
}

export function applyLatestCityInspections<T extends ListingInspectionTarget>(rows: T[]): T[] {
  return rows.map((row) => applyLatestCityInspection(row))
}
