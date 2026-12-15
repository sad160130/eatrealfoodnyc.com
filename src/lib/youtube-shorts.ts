import rawRows from "@/data/youtube-shorts.json"
import { PUBLISHER_REF } from "@/lib/schema"

/**
 * Slug → YouTube Short map, checked in from short-to-page-map-2026-11-23.
 * View, like, and comment snapshots stay in the JSON file and are never
 * copied onto a Short or into VideoObject. They go stale, and a grade
 * page must not present them as measurements.
 */

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const UPLOAD_DATE = /^(\d{4})(\d{2})(\d{2})$/

export interface YoutubeShortRow {
  video_id: string
  youtube_url: string
  title: string
  upload_date: string
  duration_sec: number
  series: string
  restaurant_slug: string
  restaurant_page: string
  embed_priority: number
  notes?: string
  view_count_snapshot?: number | null
  like_count_snapshot?: number | null
  comment_count_snapshot?: number | null
}

export interface YoutubeShort {
  videoId: string
  title: string
  /** Calendar day, YYYY-MM-DD. The map has no time of day. */
  uploadDate: string
  durationSec?: number
  /**
   * ISO 8601 duration, derived from duration_sec.
   * Omitted when the public video page did not expose a length.
   */
  duration?: string
  slug: string
  series: string
  embedPriority: number
  shortUrl: string
  embedUrl: string
  /** Original-aspect YouTube poster (9:16 for these Shorts). */
  thumbnailUrl: string
  /** Documented hqdefault poster, used if the vertical poster 404s. */
  fallbackThumbnailUrl: string
}

const rows = rawRows as YoutubeShortRow[]

export function isoDuration(seconds: number): string {
  if (!Number.isInteger(seconds) || seconds <= 0 || seconds > 60 * 60) {
    throw new Error(`Bad YouTube duration: ${seconds}`)
  }
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  let value = "PT"
  if (hours > 0) value += `${hours}H`
  if (minutes > 0) value += `${minutes}M`
  if (secs > 0 || value === "PT") value += `${secs}S`
  return value
}

function calendarUploadDate(value: string): string {
  const match = UPLOAD_DATE.exec(value)
  if (!match) throw new Error(`Bad YouTube upload date: ${value}`)
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`Impossible YouTube upload date: ${value}`)
  }
  return `${match[1]}-${match[2]}-${match[3]}`
}

export function youtubeThumbnailUrl(videoId: string, kind: "oar" | "hq"): string {
  const file = kind === "oar" ? "oardefault.jpg" : "hqdefault.jpg"
  return `https://i.ytimg.com/vi/${videoId}/${file}`
}

export function normalizeYoutubeShort(row: YoutubeShortRow): YoutubeShort {
  const videoId = row.video_id?.trim() ?? ""
  if (!VIDEO_ID.test(videoId)) throw new Error(`Bad YouTube video id: ${videoId}`)
  const title = row.title?.trim() ?? ""
  if (!title) throw new Error(`Missing YouTube title for ${videoId}`)
  const slug = row.restaurant_slug?.trim() ?? ""
  if (!SLUG.test(slug)) throw new Error(`Bad restaurant slug for ${videoId}: ${slug}`)
  const shortUrl = `https://www.youtube.com/shorts/${videoId}`
  if (row.youtube_url !== shortUrl) throw new Error(`YouTube URL does not match ${videoId}`)
  const listingPage = `https://www.eatrealfoodnyc.com/restaurants/${slug}`
  if (row.restaurant_page !== listingPage) throw new Error(`Listing URL does not match ${slug}`)
  if (!Number.isInteger(row.embed_priority) || row.embed_priority < 0) {
    throw new Error(`Bad embed priority for ${videoId}`)
  }
  if (typeof row.series !== "string" || row.series.trim() === "") {
    throw new Error(`Missing series for ${videoId}`)
  }
  return {
    videoId,
    title,
    uploadDate: calendarUploadDate(row.upload_date),
    durationSec: row.duration_sec,
    duration: isoDuration(row.duration_sec),
    slug,
    series: row.series.trim(),
    embedPriority: row.embed_priority,
    shortUrl,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    thumbnailUrl: youtubeThumbnailUrl(videoId, "oar"),
    fallbackThumbnailUrl: youtubeThumbnailUrl(videoId, "hq"),
  }
}

/**
 * One Short per slug. Lower embed_priority wins. A tie keeps the later
 * upload date. View counts are not a tie-breaker.
 */
export function pickYoutubeShort(candidates: readonly YoutubeShortRow[], slug: string): YoutubeShort | null {
  const matches = candidates.filter((row) => row.restaurant_slug === slug)
  if (matches.length === 0) return null
  const ranked = matches.slice().sort((a, b) => {
    if (a.embed_priority !== b.embed_priority) return a.embed_priority - b.embed_priority
    return b.upload_date.localeCompare(a.upload_date)
  })
  return normalizeYoutubeShort(ranked[0])
}

function indexShorts(source: readonly YoutubeShortRow[]): Map<string, YoutubeShort> {
  const map = new Map<string, YoutubeShort>()
  for (const row of source) {
    const short = normalizeYoutubeShort(row)
    if (map.has(short.slug)) {
      throw new Error(`More than one YouTube Short is mapped to ${short.slug}`)
    }
    map.set(short.slug, short)
  }
  return map
}

const bySlug = indexShorts(rows)

/**
 * Bloom Cafe's Short is not in the checked-in map. Title is the YouTube
 * oEmbed title. uploadDate is the watch-page dateText "Nov 25, 2026".
 * The page did not expose a length, so duration is omitted. Thumbnail is
 * the hqdefault poster named for this embed.
 */
const BLOOM_CAFE_SHORT: YoutubeShort = {
  videoId: "8mRDp2VpGCc",
  title: "Bloom Cafe Staten Island: What Score 10 Means #nycfoodguide",
  uploadDate: "2026-11-25",
  slug: "bloom-cafe",
  series: "listing",
  embedPriority: 0,
  shortUrl: "https://www.youtube.com/shorts/8mRDp2VpGCc",
  embedUrl: "https://www.youtube-nocookie.com/embed/8mRDp2VpGCc",
  thumbnailUrl: "https://i.ytimg.com/vi/8mRDp2VpGCc/hqdefault.jpg",
  fallbackThumbnailUrl: "https://i.ytimg.com/vi/8mRDp2VpGCc/hqdefault.jpg",
}

/**
 * Retro Polish's Short is not in the checked-in map. Title is the YouTube
 * oEmbed title. uploadDate is the watch-page dateText "Nov 29, 2026".
 * The page did not expose a length, so duration is omitted.
 */
const RETRO_POLISH_SHORT: YoutubeShort = {
  videoId: "TnUO2QBQVcg",
  title: "Retro Polish Restaurant and Wine Bar, Greenpoint: What Grade A Score 11 Means #nycfoodguide",
  uploadDate: "2026-11-29",
  slug: "retro-polish-restaurant-and-wine-bar",
  series: "listing",
  embedPriority: 0,
  shortUrl: "https://www.youtube.com/shorts/TnUO2QBQVcg",
  embedUrl: "https://www.youtube-nocookie.com/embed/TnUO2QBQVcg",
  thumbnailUrl: "https://i.ytimg.com/vi/TnUO2QBQVcg/hqdefault.jpg",
  fallbackThumbnailUrl: "https://i.ytimg.com/vi/TnUO2QBQVcg/hqdefault.jpg",
}

/**
 * Riva's Short is not in the checked-in map. Title is the YouTube oEmbed
 * title. uploadDate is the watch-page uploadDate 2026-11-30. lengthSeconds
 * on that page was 35. oardefault.jpg 404s, so the poster is hqdefault.
 */
const RIVA_TURKISH_SHORT: YoutubeShort = {
  videoId: "a6n0zpO07Fs",
  title: "Grade A Isn't Zero: Riva Mediterranean & Turkish Cuisine Got 10",
  uploadDate: "2026-11-30",
  durationSec: 35,
  duration: "PT35S",
  slug: "riva-mediterranean-turkish-cuisine",
  series: "listing",
  embedPriority: 0,
  shortUrl: "https://www.youtube.com/shorts/a6n0zpO07Fs",
  embedUrl: "https://www.youtube-nocookie.com/embed/a6n0zpO07Fs",
  thumbnailUrl: "https://i.ytimg.com/vi/a6n0zpO07Fs/hqdefault.jpg",
  fallbackThumbnailUrl: "https://i.ytimg.com/vi/a6n0zpO07Fs/hqdefault.jpg",
}

/**
 * Dera's Short is not in the checked-in map. Title is the YouTube oEmbed
 * title. uploadDate is the watch-page uploadDate 2026-12-01. lengthSeconds
 * on that page was 31. oardefault.jpg 404s, so the poster is hqdefault.
 */
const DERA_PAKISTANI_SHORT: YoutubeShort = {
  videoId: "Yx-dcjJIjrQ",
  title: "Headed to Dera Restaurant in Jackson Heights? Grade A, Score 12",
  uploadDate: "2026-12-01",
  durationSec: 31,
  duration: "PT31S",
  slug: "dera-restaurant-jackson",
  series: "listing",
  embedPriority: 0,
  shortUrl: "https://www.youtube.com/shorts/Yx-dcjJIjrQ",
  embedUrl: "https://www.youtube-nocookie.com/embed/Yx-dcjJIjrQ",
  thumbnailUrl: "https://i.ytimg.com/vi/Yx-dcjJIjrQ/hqdefault.jpg",
  fallbackThumbnailUrl: "https://i.ytimg.com/vi/Yx-dcjJIjrQ/hqdefault.jpg",
}

const EXTRA_SHORTS = [BLOOM_CAFE_SHORT, RETRO_POLISH_SHORT, RIVA_TURKISH_SHORT, DERA_PAKISTANI_SHORT]
const extraBySlug = new Map(EXTRA_SHORTS.map((short) => [short.slug, short]))

export function getYoutubeShort(slug: string): YoutubeShort | null {
  return bySlug.get(slug) ?? extraBySlug.get(slug) ?? null
}

export function listYoutubeShorts(): readonly YoutubeShort[] {
  return [...bySlug.values()]
}

export function youtubeShortRowCount(): number {
  return rows.length
}

/**
 * VideoObject for the one Short visible on a listing.
 * Fields are the video id, name, thumbnails, duration, and upload date,
 * plus the Short URL and the listing URL. No view counts, ratings, or transcripts.
 */
/**
 * VideoObject needs a description. When a page passes none, describe the
 * Short from its own title, without the hashtags.
 */
export function defaultShortDescription(short: Pick<YoutubeShort, "title">): string {
  const title = short.title.replace(/\s*#\w+/g, "").trim()
  return `${title}. A YouTube Short from Eat Real Food NYC.`
}

export function buildYoutubeShortVideoObject(
  short: YoutubeShort,
  listingUrl: string,
  options?: { description?: string; contentUrl?: string; pageUrl?: string }
) {
  const pageUrl = options?.pageUrl ?? listingUrl
  const description = options?.description?.trim() || defaultShortDescription(short)
  const contentUrl = options?.contentUrl?.trim()
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${pageUrl}#youtube-short`,
    name: short.title,
    description,
    thumbnailUrl: [short.thumbnailUrl, short.fallbackThumbnailUrl],
    uploadDate: short.uploadDate,
    ...(short.duration ? { duration: short.duration } : {}),
    ...(contentUrl ? { contentUrl } : {}),
    embedUrl: short.embedUrl,
    url: short.shortUrl,
    mainEntityOfPage: pageUrl,
    publisher: PUBLISHER_REF,
  }
}
