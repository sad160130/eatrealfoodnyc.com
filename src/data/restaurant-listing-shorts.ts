import { isCtrTestPath } from "@/lib/page-freshness"
import { PUBLISHER_REF } from "@/lib/schema"

/**
 * Restaurant listing YouTube Shorts, keyed by restaurant slug.
 * Add a later Short by inserting one map entry. The lookup refuses any
 * frozen CTR test path, even if a slug is later added to the map.
 * Fields are the verified public video record. Do not invent titles,
 * dates, durations, or transcript wording.
 */

export interface RestaurantListingShort {
  slug: string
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

const BATCH2_UPLOAD_DATE = "2026-12-23T23:00:00Z"

export const WILD_LISTING_SHORT_TRANSCRIPT =
  "A lower score is better on an NYC inspection card. Here is how to read it. This is Wild, West Village. Official NYC DOHMH grade: A. Score: 9. In NYC, 0 to 13 points earns a Grade A. Fewer points is better. Inspected September 10, 2026. Records change, so check the date. Eat Real Food NYC lists 1,525 Grade A listings across 2,362 published listings. Which NYC grade topic next? Comment below. Search Eat Real Food NYC."

export const MOTTLEY_KITCHEN_LISTING_SHORT_TRANSCRIPT =
  "One Mott Haven cafe. Two inspection dates. Two different letters. The first record is September 2, 2025. The score was 47, with Grade C. Then, November 28, 2025: score 12. Official NYC DOHMH grade: A. In NYC, fewer points is better. Zero to 13 points earns Grade A. Which restaurant's grade history should we look at next? Tell us in the comments. Eat Real Food NYC. Search Eat Real Food NYC."

function restaurantListingShort(input: {
  slug: string
  videoId: string
  name: string
  description: string
  duration: string
  transcript: string
}): RestaurantListingShort {
  return {
    slug: input.slug,
    path: `/restaurants/${input.slug}`,
    videoId: input.videoId,
    name: input.name,
    description: input.description,
    watchUrl: `https://www.youtube.com/shorts/${input.videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${input.videoId}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${input.videoId}/hqdefault.jpg`,
    uploadDate: BATCH2_UPLOAD_DATE,
    duration: input.duration,
    transcript: input.transcript,
  }
}

const WILD_LISTING_SHORT = restaurantListingShort({
  slug: "wild",
  videoId: "spSpP7NHcDU",
  name: "How to Read an NYC Inspection Record: Grade, Score and Date",
  description:
    "How to read an NYC inspection record using Wild in the West Village: letter grade, score (0 to 13 points earns Grade A) and inspection date.",
  duration: "PT42S",
  transcript: WILD_LISTING_SHORT_TRANSCRIPT,
})

const MOTTLEY_KITCHEN_LISTING_SHORT = restaurantListingShort({
  slug: "mottley-kitchen",
  videoId: "DZDGuqcs7ck",
  name: "Mottley Kitchen Grade History: From Grade C to Grade A in Mott Haven",
  description:
    "Mottley Kitchen in Mott Haven moved from score 47 Grade C on September 2, 2025 to score 12 Official NYC DOHMH grade: A on November 28, 2025.",
  duration: "PT32S",
  transcript: MOTTLEY_KITCHEN_LISTING_SHORT_TRANSCRIPT,
})

const RESTAURANT_LISTING_SHORTS: Record<string, RestaurantListingShort> = {
  [WILD_LISTING_SHORT.slug]: WILD_LISTING_SHORT,
  [MOTTLEY_KITCHEN_LISTING_SHORT.slug]: MOTTLEY_KITCHEN_LISTING_SHORT,
}

export function getRestaurantListingShort(slug: string): RestaurantListingShort | null {
  const short = RESTAURANT_LISTING_SHORTS[slug] ?? null
  if (!short) return null
  if (isCtrTestPath(short.path) || isCtrTestPath(`/restaurants/${slug}`)) return null
  return short
}

export function listRestaurantListingShorts(): readonly RestaurantListingShort[] {
  return Object.values(RESTAURANT_LISTING_SHORTS).filter((short) => getRestaurantListingShort(short.slug) !== null)
}

export function buildRestaurantListingShortVideoObject(
  short: RestaurantListingShort,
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
