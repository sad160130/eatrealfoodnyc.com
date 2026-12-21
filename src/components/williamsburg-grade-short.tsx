import { getCanonicalUrl } from "@/config/seo"
import { DOHMH_INSPECTION_DATASET_URL } from "@/lib/schema"
import { YoutubeShortPlayer } from "@/components/youtube-short-player"
import {
  WILLIAMSBURG_SHORT,
  WILLIAMSBURG_SHORT_DESCRIPTION,
  WILLIAMSBURG_SHORT_PATH,
  WILLIAMSBURG_SHORT_TRANSCRIPT,
} from "@/data/williamsburg-grade-short"
import { buildYoutubeShortVideoObject } from "@/lib/youtube-shorts"

/**
 * Williamsburg hub Short plus the visible transcript.
 * The transcript stays in HTML. VideoObject does not carry a transcript field.
 */
export default function WilliamsburgGradeShort() {
  const pageUrl = getCanonicalUrl(WILLIAMSBURG_SHORT_PATH)
  const schema = buildYoutubeShortVideoObject(WILLIAMSBURG_SHORT, pageUrl, {
    description: WILLIAMSBURG_SHORT_DESCRIPTION,
    pageUrl,
  })

  return (
    <section className="mx-auto max-w-7xl px-6 py-10" aria-labelledby="williamsburg-video-transcript">
      <p className="eyebrow">YouTube Short</p>
      <h2 id="williamsburg-video-transcript" className="h2-serif mt-2">
        Video transcript
      </h2>
      <figure className="mt-5" data-video-id={WILLIAMSBURG_SHORT.videoId}>
        <YoutubeShortPlayer
          title={WILLIAMSBURG_SHORT.title}
          thumbnailUrl={WILLIAMSBURG_SHORT.thumbnailUrl}
          fallbackThumbnailUrl={WILLIAMSBURG_SHORT.fallbackThumbnailUrl}
          embedUrl={`${WILLIAMSBURG_SHORT.embedUrl}?autoplay=1&rel=0&playsinline=1`}
        />
        <figcaption className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-muted)", maxWidth: "62ch" }}>
          {WILLIAMSBURG_SHORT.title}.{" "}
          <a
            href={WILLIAMSBURG_SHORT.shortUrl}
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
      <p className="mt-6 text-base leading-relaxed" style={{ color: "var(--color-text)", maxWidth: "68ch" }}>
        {WILLIAMSBURG_SHORT_TRANSCRIPT}{" "}
        The 561 of 610 figure is the city-file share spoken in the Short, from the{" "}
        <a
          href={DOHMH_INSPECTION_DATASET_URL}
          className="font-semibold underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          NYC DOHMH restaurant inspection results
        </a>
        . Live counts on this page stay the published directory listings.
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
    </section>
  )
}
