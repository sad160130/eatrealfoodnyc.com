import { isCtrTestPath } from "@/lib/page-freshness"

export const CLAIM_QR_SITE_ORIGIN = "https://www.eatrealfoodnyc.com"
export const CLAIM_QR_UTM_SOURCE = "qr"
export const CLAIM_QR_UTM_MEDIUM = "desktop-card"

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isClaimQrSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug)
}

export function listingPathForSlug(slug: string): string {
  return `/restaurants/${slug}`
}

/** Frozen CTR listings and already-verified claims keep the current template. */
export function listingClaimQrAllowed(input: {
  slug: string
  isVerified?: boolean | null
}): boolean {
  if (input.isVerified) return false
  if (!isClaimQrSlug(input.slug)) return false
  return !isCtrTestPath(listingPathForSlug(input.slug))
}

export function listingProvenanceAllowed(slug: string): boolean {
  return !isCtrTestPath(listingPathForSlug(slug))
}

export function claimQrTargetUrl(slug: string): string {
  return `${CLAIM_QR_SITE_ORIGIN}/go/claim/${slug}`
}

export function claimQrRedirectPath(slug: string): string {
  const params = new URLSearchParams({
    restaurant: slug,
    utm_source: CLAIM_QR_UTM_SOURCE,
    utm_medium: CLAIM_QR_UTM_MEDIUM,
  })
  return `/claim?${params.toString()}`
}

export function claimSlugFromSearch(input: {
  r?: string | null
  restaurant?: string | null
}): string {
  const restaurant = input.restaurant?.trim() ?? ""
  if (restaurant) return restaurant
  return input.r?.trim() ?? ""
}
