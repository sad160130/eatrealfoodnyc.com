import {
  buildYoutubeLongformVideoObject,
  gradeExplainerVideo,
} from "@/data/youtube-longform"

/** One sentence under the grades explainer. The video is AI-narrated. */
export const GRADE_EXPLAINER_CAPTION =
  "AI-assisted narration using NYC Open Data dataset 43nn-pn8j snapshots from November 26 and November 30, 2026."

/**
 * Server-rendered 16:9 embed. The iframe is in the initial HTML.
 */
export default function GradeExplainerVideo() {
  const video = gradeExplainerVideo
  if (!video) return null
  const headingId = "grade-explainer-video-heading"
  const schema = buildYoutubeLongformVideoObject(video)

  return (
    <section id="grade-explainer-video" className="mb-16 scroll-mt-24" aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="mb-8 text-3xl font-bold text-forest"
        style={{ fontFamily: "Georgia, serif" }}
      >
        {video.title}
      </h2>
      <figure>
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[4px] border border-hairline-strong bg-cream">
          <iframe
            className="absolute inset-0 h-full w-full"
            src={video.embedUrl}
            title={video.title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <figcaption className="mt-4 text-sm leading-relaxed text-gray-700">{GRADE_EXPLAINER_CAPTION}</figcaption>
      </figure>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
    </section>
  )
}
