import { isoDuration, youtubeThumbnailUrl, type YoutubeShort } from "@/lib/youtube-shorts"

/**
 * A video a pillar page can show. Videos are produced separately and added
 * here once they are live on YouTube. An entry with no videoId renders nothing.
 *
 * Every field below comes from the published YouTube video. Nothing is
 * filled in ahead of publication.
 */
export interface PillarVideoEntry {
  /** Site path of the pillar page, for example "/healthy-restaurants". */
  pagePath: string
  /** YouTube video id. null until the video is published. */
  videoId: string | null
  /** VideoObject name and the visible caption. */
  name: string
  /** VideoObject description. One or two plain sentences about what the video shows. */
  description: string
  /** Calendar day from the YouTube watch page, YYYY-MM-DD. null until published. */
  uploadDate: string | null
  /** Whole seconds from the YouTube watch page. null until published. */
  durationSec: number | null
}

export const PILLAR_VIDEOS: PillarVideoEntry[] = [
  {
    pagePath: "/healthy-restaurants",
    videoId: null,
    name: "How to read an NYC restaurant grade before you order",
    description:
      "What the letter grade in an NYC restaurant window means, and how Eat Real Food NYC lists healthy restaurants with their latest NYC DOHMH inspection.",
    uploadDate: null,
    durationSec: null,
  },
]

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The entry for a page, only when every VideoObject field is real and present. */
export function getPillarVideo(pagePath: string, entries: readonly PillarVideoEntry[] = PILLAR_VIDEOS): PillarVideoEntry | null {
  const entry = entries.find((e) => e.pagePath === pagePath)
  if (!entry || !entry.videoId) return null
  if (!VIDEO_ID.test(entry.videoId)) throw new Error(`Bad YouTube video id for ${pagePath}: ${entry.videoId}`)
  if (!entry.uploadDate || !DAY.test(entry.uploadDate)) throw new Error(`Pillar video for ${pagePath} needs uploadDate YYYY-MM-DD`)
  if (!entry.durationSec) throw new Error(`Pillar video for ${pagePath} needs durationSec`)
  if (!entry.name.trim() || !entry.description.trim()) throw new Error(`Pillar video for ${pagePath} needs a name and a description`)
  return entry
}

/** The same shape the Short player and VideoObject builder already use. */
export function pillarVideoAsShort(entry: PillarVideoEntry): YoutubeShort {
  if (!entry.videoId || !entry.uploadDate || !entry.durationSec) throw new Error(`Pillar video for ${entry.pagePath} is not published`)
  return {
    videoId: entry.videoId,
    title: entry.name,
    uploadDate: entry.uploadDate,
    durationSec: entry.durationSec,
    duration: isoDuration(entry.durationSec),
    slug: entry.pagePath.replace(/^\//, "").replace(/\//g, "-") || "home",
    series: "pillar",
    embedPriority: 0,
    shortUrl: `https://www.youtube.com/shorts/${entry.videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${entry.videoId}`,
    thumbnailUrl: youtubeThumbnailUrl(entry.videoId, "oar"),
    fallbackThumbnailUrl: youtubeThumbnailUrl(entry.videoId, "hq"),
  }
}
