import { PUBLISHER_REF } from "@/lib/schema"

/**
 * Neighborhood Grade A YouTube Shorts, keyed by borough slug and
 * neighborhood slug. Add a later Short by inserting one map entry.
 * Fields are the verified public video record. Do not invent titles,
 * dates, durations, or transcript wording.
 */

export interface NeighborhoodGradeAShort {
  boroughSlug: string
  neighborhoodSlug: string
  path: string
  videoId: string
  name: string
  description: string
  watchUrl: string
  embedUrl: string
  thumbnailUrl: string
  uploadDate: string
  duration: string
  transcript: string
}

export const UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT =
  "Looking for Grade A restaurants on the Upper East Side? Here are three. Up Thai. Grade A, score 4, inspected March 24, 2026. Daniel. Grade A, score 5, inspected May 6, 2025. Chamoun's Way. Grade A, score 11, inspected November 17, 2026. Lower scores are better. Zero to 13 points earns Grade A. The page lists 29. Open the listing and check the grade, score and date yourself. Search Eat Real Food NYC."

const BATCH2_UPLOAD_DATE = "2026-12-23T23:00:00Z"

function neighborhoodGradeAShort(input: {
  boroughSlug: string
  neighborhoodSlug: string
  videoId: string
  name: string
  description: string
  duration: string
  transcript: string
  uploadDate?: string
}): NeighborhoodGradeAShort {
  return {
    boroughSlug: input.boroughSlug,
    neighborhoodSlug: input.neighborhoodSlug,
    path: `/nyc/${input.boroughSlug}/${input.neighborhoodSlug}/grade-a-restaurants`,
    videoId: input.videoId,
    name: input.name,
    description: input.description,
    watchUrl: `https://www.youtube.com/shorts/${input.videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${input.videoId}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${input.videoId}/hqdefault.jpg`,
    uploadDate: input.uploadDate ?? BATCH2_UPLOAD_DATE,
    duration: input.duration,
    transcript: input.transcript,
  }
}

const UPPER_EAST_SIDE_GRADE_A_SHORT: NeighborhoodGradeAShort = {
  boroughSlug: "manhattan",
  neighborhoodSlug: "upper-east-side",
  path: "/nyc/manhattan/upper-east-side/grade-a-restaurants",
  videoId: "iWaTA5CWfEk",
  name: "Upper East Side Grade A Picks: 3 NYC Inspection Records",
  description:
    "Up Thai, Daniel and Chamoun's Way hold an Official NYC DOHMH grade: A on the Upper East Side, data as of December 23, 2026.",
  watchUrl: "https://www.youtube.com/shorts/iWaTA5CWfEk",
  embedUrl: "https://www.youtube-nocookie.com/embed/iWaTA5CWfEk",
  thumbnailUrl: "https://i.ytimg.com/vi/iWaTA5CWfEk/hqdefault.jpg",
  uploadDate: "2026-12-23T21:10:00Z",
  duration: "PT35S",
  transcript: UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
}

export const WEST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT =
  "Two West Village spots. Two official records. Here are the letters. Jeju Noodle Bar. Korean restaurant, Greenwich Street. Official NYC DOHMH grade: A. Score 12. Inspected March 19, 2026. Wild. Gluten-free restaurant, Hudson Street. Official NYC DOHMH grade: A. Score 9. Inspected September 10, 2026. Eat Real Food NYC lists 18 published Grade A restaurants in West Village. Which neighborhood next? Comment below. Search Eat Real Food NYC."

export const CHELSEA_GRADE_A_SHORT_TRANSCRIPT =
  "Two Chelsea spots, two official inspection records. Here is what the letters say. Shukette, on 9th Avenue. Official NYC DOHMH grade: A, score 5, inspected December 8, 2026. Buddakan, on 9th Avenue. Official NYC DOHMH grade: A, score 9, inspected September 1, 2026. Eat Real Food NYC lists 27 published Grade A restaurants in Chelsea. Which neighborhood next? Comment below. Search Eat Real Food NYC."

export const SOHO_GRADE_A_SHORT_TRANSCRIPT =
  "Two SoHo spots, two official sanitary inspection records. Here is what the letters say. Balthazar, on Spring Street. Now, the record says: Official NYC DOHMH grade: A, score 13, inspected November 10, 2026. Rubirosa, on Mulberry Street. And now, the record says: Official NYC DOHMH grade: A, score 9, inspected April 8, 2026. Eat Real Food NYC lists 36 published Grade A restaurants in SoHo. Which neighborhood next? Comment below. Search Eat Real Food NYC."

export const WILLIAMSBURG_GRADE_A_SHORT_TRANSCRIPT =
  "Three Williamsburg restaurants, three official inspection records. Here are the letters. Cafe Mogador, on Wythe Avenue. Official NYC DOHMH grade: A. Score 10, inspected December 2, 2026. Sunday in Brooklyn, on Wythe Avenue. Official NYC DOHMH grade: A. Score 11, inspected March 23, 2026. Hole In The Wall, on Bedford Avenue. Official NYC DOHMH grade: A. Score 13, inspected September 25, 2026. Eat Real Food NYC lists 34 published Grade A restaurants in Williamsburg. Which neighborhood next? Comment below. Search Eat Real Food NYC."

export const ASTORIA_GRADE_A_SHORT_TRANSCRIPT =
  "Two Astoria spots, two official inspection records. Here is what the letters say. Taverna Kyclades Astoria, located on Ditmars Boulevard. Official NYC DOHMH grade: A, with a score of 13, inspected June 12, 2025. Martha's Country Bakery, located on Ditmars Boulevard. Official NYC DOHMH grade: A, with a score of 12, inspected March 10, 2026. Eat Real Food NYC lists 41 published Grade A restaurants in Astoria. Which neighborhood next? Comment below. Search Eat Real Food NYC."

export const UPPER_WEST_SIDE_GRADE_A_SHORT_TRANSCRIPT =
  "Two Upper West Side spots, two official NYC inspection records. Here is what the letters say. Carmine's, on Broadway. Official NYC DOHMH grade: A. The score is 9, inspected October 22, 2026. Jacob's Pickles, on Columbus Avenue. Official NYC DOHMH grade: A. The score is 12, inspected December 23, 2025. Eat Real Food NYC lists 35 published Grade A restaurants in Upper West Side. Which neighborhood next? Comment below. Search Eat Real Food NYC."

export const EAST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT =
  "Two East Village spots, two official inspection records. Here is what the letters say. Katz's Delicatessen, on East Houston Street. Official NYC DOHMH grade: A, score 13, inspected November 20, 2026. Veselka, on 2nd Avenue. Official NYC DOHMH grade: A, score 11, inspected April 14, 2026. Eat Real Food NYC lists 47 published Grade A restaurants in East Village. Which neighborhood next? Comment below. Search Eat Real Food NYC."

const WEST_VILLAGE_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "manhattan",
  neighborhoodSlug: "west-village",
  videoId: "QB7R9jWU55g",
  name: "West Village Grade A Spotlight: Jeju Noodle Bar and Wild NYC Inspection Records",
  description:
    "Jeju Noodle Bar and Wild hold an Official NYC DOHMH grade: A in the West Village. See scores, inspection dates and published Grade A restaurants in West Village.",
  duration: "PT38S",
  transcript: WEST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT,
})

const CHELSEA_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "manhattan",
  neighborhoodSlug: "chelsea",
  videoId: "dbkP5X6B1yE",
  name: "Chelsea Grade A Spotlight: Shukette and Buddakan NYC Inspection Records",
  description:
    "Shukette and Buddakan hold an Official NYC DOHMH grade: A in Chelsea. See scores, inspection dates and published Grade A restaurants in Chelsea.",
  duration: "PT26S",
  transcript: CHELSEA_GRADE_A_SHORT_TRANSCRIPT,
})

const SOHO_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "manhattan",
  neighborhoodSlug: "soho",
  videoId: "IKGln4pfraY",
  name: "SoHo Grade A Spotlight: Balthazar and Rubirosa NYC Inspection Records",
  description:
    "Balthazar and Rubirosa hold an Official NYC DOHMH grade: A in SoHo. See scores, inspection dates and published Grade A restaurants in SoHo.",
  duration: "PT32S",
  transcript: SOHO_GRADE_A_SHORT_TRANSCRIPT,
})

const WILLIAMSBURG_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "brooklyn",
  neighborhoodSlug: "williamsburg",
  videoId: "izTqXV9ThJ8",
  name: "Williamsburg Grade A Spotlight: Cafe Mogador, Sunday in Brooklyn, Hole In The Wall",
  description:
    "Cafe Mogador, Sunday in Brooklyn and Hole In The Wall hold an Official NYC DOHMH grade: A in Williamsburg. See scores, inspection dates and published Grade A restaurants in Williamsburg.",
  duration: "PT37S",
  transcript: WILLIAMSBURG_GRADE_A_SHORT_TRANSCRIPT,
})

const ASTORIA_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "queens",
  neighborhoodSlug: "astoria",
  videoId: "2Wteea4Hzio",
  name: "Astoria Grade A Spotlight: Taverna Kyclades and Martha's Country Bakery",
  description:
    "Taverna Kyclades Astoria and Martha's Country Bakery hold an Official NYC DOHMH grade: A in Astoria. See scores, inspection dates and published Grade A restaurants in Astoria.",
  duration: "PT31S",
  transcript: ASTORIA_GRADE_A_SHORT_TRANSCRIPT,
})

const UPPER_WEST_SIDE_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "manhattan",
  neighborhoodSlug: "upper-west-side",
  videoId: "IImsTjaENFM",
  name: "Upper West Side Grade A Spotlight: Carmine's and Jacob's Pickles NYC Inspection Records",
  description:
    "Carmine's and Jacob's Pickles hold an Official NYC DOHMH grade: A on the Upper West Side. See scores, inspection dates and published Grade A restaurants on the Upper West Side.",
  duration: "PT36S",
  transcript: UPPER_WEST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
})

const EAST_VILLAGE_GRADE_A_SHORT = neighborhoodGradeAShort({
  boroughSlug: "manhattan",
  neighborhoodSlug: "east-village",
  videoId: "I4LHLWP0QeQ",
  name: "East Village Grade A Spotlight: Katz's Delicatessen and Veselka NYC Inspection Records",
  description:
    "Katz's Delicatessen and Veselka hold an Official NYC DOHMH grade: A in the East Village. See scores, inspection dates and published Grade A restaurants in the East Village.",
  duration: "PT34S",
  transcript: EAST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT,
})

function shortKey(boroughSlug: string, neighborhoodSlug: string): string {
  return `${boroughSlug}/${neighborhoodSlug}`
}

const NEIGHBORHOOD_GRADE_A_SHORTS: Record<string, NeighborhoodGradeAShort> = {
  [shortKey(UPPER_EAST_SIDE_GRADE_A_SHORT.boroughSlug, UPPER_EAST_SIDE_GRADE_A_SHORT.neighborhoodSlug)]:
    UPPER_EAST_SIDE_GRADE_A_SHORT,
  [shortKey(WEST_VILLAGE_GRADE_A_SHORT.boroughSlug, WEST_VILLAGE_GRADE_A_SHORT.neighborhoodSlug)]:
    WEST_VILLAGE_GRADE_A_SHORT,
  [shortKey(CHELSEA_GRADE_A_SHORT.boroughSlug, CHELSEA_GRADE_A_SHORT.neighborhoodSlug)]:
    CHELSEA_GRADE_A_SHORT,
  [shortKey(SOHO_GRADE_A_SHORT.boroughSlug, SOHO_GRADE_A_SHORT.neighborhoodSlug)]: SOHO_GRADE_A_SHORT,
  [shortKey(WILLIAMSBURG_GRADE_A_SHORT.boroughSlug, WILLIAMSBURG_GRADE_A_SHORT.neighborhoodSlug)]:
    WILLIAMSBURG_GRADE_A_SHORT,
  [shortKey(ASTORIA_GRADE_A_SHORT.boroughSlug, ASTORIA_GRADE_A_SHORT.neighborhoodSlug)]:
    ASTORIA_GRADE_A_SHORT,
  [shortKey(UPPER_WEST_SIDE_GRADE_A_SHORT.boroughSlug, UPPER_WEST_SIDE_GRADE_A_SHORT.neighborhoodSlug)]:
    UPPER_WEST_SIDE_GRADE_A_SHORT,
  [shortKey(EAST_VILLAGE_GRADE_A_SHORT.boroughSlug, EAST_VILLAGE_GRADE_A_SHORT.neighborhoodSlug)]:
    EAST_VILLAGE_GRADE_A_SHORT,
}

export function getNeighborhoodGradeAShort(
  boroughSlug: string,
  neighborhoodSlug: string
): NeighborhoodGradeAShort | null {
  return NEIGHBORHOOD_GRADE_A_SHORTS[shortKey(boroughSlug, neighborhoodSlug)] ?? null
}

export function listNeighborhoodGradeAShorts(): readonly NeighborhoodGradeAShort[] {
  return Object.values(NEIGHBORHOOD_GRADE_A_SHORTS)
}

export function buildNeighborhoodGradeAShortVideoObject(
  short: NeighborhoodGradeAShort,
  pageUrl: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${pageUrl}#youtube-short`,
    name: short.name,
    description: short.description,
    thumbnailUrl: short.thumbnailUrl,
    uploadDate: short.uploadDate,
    duration: short.duration,
    embedUrl: short.embedUrl,
    url: short.watchUrl,
    contentUrl: short.watchUrl,
    mainEntityOfPage: pageUrl,
    publisher: {
      "@type": "Organization",
      name: PUBLISHER_REF.name,
      url: "https://www.eatrealfoodnyc.com",
    },
    transcript: short.transcript,
  }
}
