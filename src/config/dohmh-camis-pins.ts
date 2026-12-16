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
  // Phone match 2128585001. DOHMH DBA COPPELIA CUBAN LUNCHEONETTE, 207 West 14 Street, 10011. Listing name Coppelia, 207 W 14th St. Latest graded row 2025-04-08, score 12, grade A. A later initial inspection on 2026-09-01 scored 40 and has no letter. Verified 2026-12-16.
  coppelia: "41577301",
  // Phone match 7188488887. DOHMH DBA CROSSBAY DELI & GRILL, 105-10 Crossbay Boulevard, 11417. Listing name Cross Bay Deli & Grill, 105-10 Cross Bay Blvd, Jamaica, NY 11417. Latest graded row 2025-10-30, score 12, grade A. Verified 2026-12-16.
  "cross-bay-deli-grill": "50035115",
  // Phone match 9174090403. DOHMH DBA BROAD NOSH BAGELS, 587 9 Avenue, 10036. Listing name Broad Nosh Bagels Deli & Catering 42nd Street, 587 9th Ave. Other Broad Nosh permits use different phones and addresses. Latest graded row 2025-11-20, score 10, grade A. Verified 2026-12-16.
  "broad-nosh-bagels-deli-catering-42nd-street": "50153941",
  // Phone match 2129330264. DOHMH DBA CRAB HOUSE, 135 East 55 Street, 10022. Listing name Crab House NYC, 135 E 55th St. Other Crab House permits use different phones and addresses. Latest graded row 2025-07-15, score 13, grade A. Verified 2026-12-16.
  "crab-house-nyc": "50100184",
}

export function pinnedCamisForSlug(slug: string | null | undefined): string | null {
  if (!slug) return null
  return DOHMH_CAMIS_PINS[slug] ?? null
}

export function pinnedCamisIds(): string[] {
  return [...new Set(Object.values(DOHMH_CAMIS_PINS))]
}
