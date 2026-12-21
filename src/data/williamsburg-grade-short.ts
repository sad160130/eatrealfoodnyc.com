import { isoDuration, youtubeThumbnailUrl, type YoutubeShort } from "@/lib/youtube-shorts"

/** Castmagic transcript of the Williamsburg Grade A Short. Copied verbatim. */
export const WILLIAMSBURG_SHORT_TRANSCRIPT =
  "NYC Grade A window signs are everywhere, but what exactly are they measuring? Many mistake them for a review, but this grade ignores food taste entirely. Take a Williamsburg kitchen facing a surprise health inspection today. Inspectors don't award points for a delicious menu. They start the scorecard at zero. They only add violation points for specific food safety infractions, and the kitchen must accumulate 13 or fewer points to secure that official Grade A. But crossing 13 points isn't an instant failure. It triggers a re-inspection where 14 to 27 points earns a B and 28 or more becomes a C. Achieving an A is actually the overwhelming norm. In official records, 561 of the 610 letter-graded Williamsburg restaurants currently hold one. That's a massive 92%. And those window letters like N or Z are not failing grades. They are just administrative codes proving the final inspection score is still pending. To look past the window card and verify a kitchen's exact point history, just check the official ABC Eats tool or eatrealfoodnyc.com. So before your next meal in Williamsburg, remember, that blue window card just reveals the exact safety threshold the kitchen managed to pass."

export const WILLIAMSBURG_SHORT_PATH = "/nyc/brooklyn/williamsburg/healthy-restaurants"

export const WILLIAMSBURG_SHORT_VIDEO_ID = "8_EFEoMG7dE"

/**
 * Fields from the public YouTube Short. Duration is 81 seconds.
 * Publish timestamp on the watch page is 2026-12-01T05:42:43-08:00.
 */
export const WILLIAMSBURG_SHORT: YoutubeShort = {
  videoId: WILLIAMSBURG_SHORT_VIDEO_ID,
  title: "What an NYC Grade A Actually Means (Williamsburg: 561 of 610)",
  uploadDate: "2026-12-01",
  durationSec: 81,
  duration: isoDuration(81),
  slug: "williamsburg-grade-a-short",
  series: "neighborhood-hub",
  embedPriority: 0,
  shortUrl: `https://www.youtube.com/shorts/${WILLIAMSBURG_SHORT_VIDEO_ID}`,
  embedUrl: `https://www.youtube-nocookie.com/embed/${WILLIAMSBURG_SHORT_VIDEO_ID}`,
  thumbnailUrl: youtubeThumbnailUrl(WILLIAMSBURG_SHORT_VIDEO_ID, "oar"),
  fallbackThumbnailUrl: youtubeThumbnailUrl(WILLIAMSBURG_SHORT_VIDEO_ID, "hq"),
}

export const WILLIAMSBURG_SHORT_DESCRIPTION =
  "What an NYC Grade A window sign measures, and why the letter is a food-safety score rather than a taste rating."
