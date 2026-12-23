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

function shortKey(boroughSlug: string, neighborhoodSlug: string): string {
  return `${boroughSlug}/${neighborhoodSlug}`
}

const NEIGHBORHOOD_GRADE_A_SHORTS: Record<string, NeighborhoodGradeAShort> = {
  [shortKey(UPPER_EAST_SIDE_GRADE_A_SHORT.boroughSlug, UPPER_EAST_SIDE_GRADE_A_SHORT.neighborhoodSlug)]:
    UPPER_EAST_SIDE_GRADE_A_SHORT,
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
