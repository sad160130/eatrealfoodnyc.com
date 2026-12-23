import { getCanonicalUrl } from "@/config/seo"
import { YoutubeShortPlayer } from "@/components/youtube-short-player"
import {
  buildNeighborhoodGradeAShortVideoObject,
  getNeighborhoodGradeAShort,
} from "@/data/neighborhood-grade-a-shorts"

/**
 * One neighborhood Grade A Short, looked up by borough and neighborhood slug.
 * The transcript stays in plain HTML under the embed. VideoObject carries
 * publisher and the same transcript text.
 */
export default function NeighborhoodGradeAShort({
  boroughSlug,
  neighborhoodSlug,
  embedded = false,
}: {
  boroughSlug: string
  neighborhoodSlug: string
  /** Use inside an existing padded header. Default is a full-width page section. */
  embedded?: boolean
}) {
  const short = getNeighborhoodGradeAShort(boroughSlug, neighborhoodSlug)
  if (!short) return null

  const pageUrl = getCanonicalUrl(short.path)
  const schema = buildNeighborhoodGradeAShortVideoObject(short, pageUrl)
  const headingId = `neighborhood-grade-a-short-${short.neighborhoodSlug}`

  return (
    <section
      className={embedded ? "mt-10" : "mx-auto max-w-7xl px-6 py-10"}
      aria-labelledby={headingId}
      data-video-id={short.videoId}
    >
      <p className="eyebrow">YouTube Short</p>
      <h2 id={headingId} className="h2-serif mt-2">
        {short.name}
      </h2>
      <div
        className="mt-5 w-full max-w-[340px] border p-4"
        style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}
      >
        <figure>
          <YoutubeShortPlayer
            title={short.name}
            thumbnailUrl={short.thumbnailUrl}
            fallbackThumbnailUrl={short.thumbnailUrl}
            embedUrl={`${short.embedUrl}?autoplay=1&rel=0&playsinline=1`}
          />
          <figcaption className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            {short.name}.{" "}
            <a
              href={short.watchUrl}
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
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-semibold" style={{ color: "var(--color-jade)" }}>
            Video transcript
          </summary>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
            {short.transcript}
          </p>
        </details>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
    </section>
  )
}
