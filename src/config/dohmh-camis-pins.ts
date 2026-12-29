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
  // Phone match 2126253982. DOHMH DBA AU ZA'ATAR, 1063 1 Avenue, 10022. Listing name Au Za'atar Midtown East, 1063 1st Ave, 10022. That phone returns only this CAMIS. Latest graded row 2026-07-23, score 5, grade A. Verified 2026-12-17.
  "au-zaatar-midtown-east": "50107414",
  // Phone match 2122357288. DOHMH DBA ALIMAMA TEA CAFE, 89 Bayard St, 10013. Listing name Alimama Tea, 89A Bayard St, 10013. That phone returns only this CAMIS. Latest graded row 2026-02-10, score 9, grade A. Verified 2026-12-17.
  "alimama-tea": "50073822",
  // Phone match 9179792550. DOHMH DBA FOGO DE CHAO, 445 Albee Square, 11201. Listing name Fogo de Chão Brazilian Steakhouse, 445 Albee Square W, 11201. That phone returns only this CAMIS. Latest graded row 2025-11-24, score 12, grade A. Verified 2026-12-17.
  "fogo-de-cho-brazilian-steakhouse-downtown": "50144424",
  // Phone match 9174090103. DOHMH DBA THE GOOD GOOD, 1694 Park Avenue, 10035. Listing name The Good Good, 1694 Park Ave, 10035. That phone returns only this CAMIS. Latest graded row 2026-04-23, score 13, grade A. Verified 2026-12-17.
  "the-good-good": "50105429",
  // Phone match 2124666699. DOHMH DBA MITR THAI, 37 West 46 Street, 10036. Listing name Mitr Thai Restaurant, 37 W 46th St, 10036. That phone returns only this CAMIS. Latest graded row 2026-12-02, score 13, grade A. Verified 2026-12-17.
  "mitr-thai-restaurant": "50126944",
  // Phone match 2128882724. DOHMH DBA TAO DOWNTOWN / TAO NIGHTCLUB, 92 9 Avenue, 10011. Listing name TAO Downtown Restaurant, 92 9th Ave, 10011. That phone returns only this CAMIS. Latest graded row 2026-12-08, score 9, grade A. Verified 2026-12-17.
  "tao-downtown-restaurant": "50002692",
  // Phone match 9172852555. DOHMH DBA CHELI, 133-42 39 Avenue, 11354. Listing name CHELI FLUSHING, 133-42 39th Ave, 11354. That phone returns only this CAMIS. Latest graded row 2026-07-08, score 12, grade A. Verified 2026-12-17.
  "cheli-flushing": "50093238",
  // Phone match 7187385361. DOHMH DBA EL CAMPEON DE LOS POLLOS, 111-06 Lefferts Blvd, 11420. Listing name El Campeon De Los Pollos 1, 111-06A Lefferts Blvd, 11420. That phone returns only this CAMIS. Latest graded row 2026-04-07, score 12, grade A. Verified 2026-12-17.
  "el-campeon-de-los-pollos-1": "50091553",
  // Phone match 3475875777. DOHMH DBA FIGO PIZZA, 8774 Bay Parkway, 11214. Listing name FiGo Pizza (Halal), 8774b Bay Pkwy, 11214. That phone returns only this CAMIS. Latest graded row 2025-08-04, score 9, grade A. Verified 2026-12-17.
  "figo-pizza-halal": "50166155",
  // Address match. Listing Oyishi Sushi 80 ST, 230 E 80th St, 10075. DOHMH DBA OYISHI SUSHI, CAMIS 50184479, 230 East 80 Street, 10075. Latest row 2026-10-19, score 24, grade N. CAMIS 50189485 is the other Oyishi at 172 East 91 Street. Verified 2026-12-29.
  "oyishi-sushi-80-st": "50184479",
  // Address and name match. Listing Chopt, 225 Liberty St, 10281. DOHMH DBA CHOP'T, CAMIS 50008140, 225 Liberty Street, 10280. Latest row 2026-08-06, score 10, grade A. The same building also holds NAYA and Liberty Bistro. Verified 2026-12-29.
  "chopt-battery": "50008140",
  // Reviewed address alias. Listing Morton's The Steakhouse, 551 5th Ave, 10017. DOHMH DBA MORTON'S THE STEAKHOUSE, CAMIS 40397676, 5 East 45 Street, 10017. Latest row 2026-11-23, score 11, grade A. 551 Fifth Avenue is the same dining room. Verified 2026-12-29.
  "mortons-the-steakhouse-midtown": "40397676",
}

export function pinnedCamisForSlug(slug: string | null | undefined): string | null {
  if (!slug) return null
  return DOHMH_CAMIS_PINS[slug] ?? null
}

export function pinnedCamisIds(): string[] {
  return [...new Set(Object.values(DOHMH_CAMIS_PINS))]
}
