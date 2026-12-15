import Image from "next/image"
import {
  buildEvidenceImageObject,
  captionLead,
  formatCaptureDate,
  sourceLabel,
  type EvidenceFigureData,
} from "@/lib/evidence-figure"

/**
 * A screenshot taken as first-hand evidence of research, such as a DOHMH
 * record or a menu. The figcaption names the source and the capture day,
 * and the same facts go into ImageObject JSON-LD.
 */
export default function EvidenceFigure({
  src,
  alt,
  caption,
  sourceUrl,
  capturedOn,
  width,
  height,
}: EvidenceFigureData & { width: number; height: number }) {
  const captured = formatCaptureDate(capturedOn)
  const schema = buildEvidenceImageObject({ src, alt, caption, sourceUrl, capturedOn })

  return (
    <figure data-evidence className="my-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        sizes="(max-width: 896px) 100vw, 832px"
        className="h-auto w-full border"
        style={{ borderColor: "var(--hairline)", borderRadius: "3px" }}
      />
      <figcaption className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
        {captionLead(caption)}. Source:{" "}
        <a
          href={sourceUrl}
          rel="noopener noreferrer"
          target="_blank"
          className="font-semibold underline underline-offset-2"
          style={{ color: "var(--color-jade)" }}
        >
          {sourceLabel(sourceUrl)}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        . Captured <time dateTime={capturedOn}>{captured}</time>.
      </figcaption>
    </figure>
  )
}
