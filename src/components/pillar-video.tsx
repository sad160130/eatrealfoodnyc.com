import { getCanonicalUrl } from "@/config/seo"
import { getPillarVideo, pillarVideoAsShort } from "@/config/pillar-videos"
import { YoutubeShortPlayer } from "@/components/youtube-short-player"
import { buildYoutubeShortVideoObject } from "@/lib/youtube-shorts"

/**
 * The video a pillar page declares in src/config/pillar-videos.ts.
 * Renders nothing, and emits no VideoObject, until the entry has a video id.
 */
export default function PillarVideo({ pagePath }: { pagePath: string }) {
  const entry = getPillarVideo(pagePath)
  if (!entry) return null
  const short = pillarVideoAsShort(entry)
  const schema = buildYoutubeShortVideoObject(short, getCanonicalUrl(pagePath), { description: entry.description })

  return (
    <figure className="my-10" data-video-id={short.videoId}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <YoutubeShortPlayer
        title={entry.name}
        thumbnailUrl={short.thumbnailUrl}
        fallbackThumbnailUrl={short.fallbackThumbnailUrl}
        embedUrl={`${short.embedUrl}?autoplay=1&rel=0&playsinline=1`}
      />
      <figcaption className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
        {entry.name}.{" "}
        <a
          href={short.shortUrl}
          rel="noopener noreferrer"
          target="_blank"
          className="font-semibold underline underline-offset-2"
          style={{ color: "var(--color-jade)" }}
        >
          Watch on YouTube
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </figcaption>
    </figure>
  )
}
