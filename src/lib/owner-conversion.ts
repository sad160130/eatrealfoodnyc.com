import { isCtrTestPath } from "@/lib/page-freshness"
import { isPartnerStatus } from "@/lib/partner-status"

/**
 * Owner conversion blocks stay off the 12 frozen CTR test paths until
 * 28 December 2026. Shared templates call this before rendering.
 */
export function ownerConversionAllowedOnPath(path: string): boolean {
  return !isCtrTestPath(path)
}

export function claimedFeaturedPanelAllowed(input: {
  path: string
  claimed: boolean
  partnerStatus?: string | null
}): boolean {
  if (isPartnerStatus(input.partnerStatus)) return false
  return input.claimed && ownerConversionAllowedOnPath(input.path)
}
