/**
 * Reviewed CAMIS pins.
 *
 * The refresh matches a listing to a DOHMH DBA by normalized name. These
 * listings use a shorter name than the city file, so that match never hits.
 * A pin is the write key for that slug. Grade, score, and date still come
 * from the fetched city rows. Do not add an entry without the evidence comment.
 */
export const DOHMH_CAMIS_PINS: Readonly<Record<string, string>> = {
  // Phone match 2124896284. DOHMH DBA ASTRO RESTAURANT, 101 West 55 Street, 10019, at 6th Ave and W 55th St. Verified 2026-12-15.
  astro: "40373113",
}

export function pinnedCamisForSlug(slug: string | null | undefined): string | null {
  if (!slug) return null
  return DOHMH_CAMIS_PINS[slug] ?? null
}

export function pinnedCamisIds(): string[] {
  return [...new Set(Object.values(DOHMH_CAMIS_PINS))]
}
