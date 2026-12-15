import Link from "next/link"
import { GuideArticle } from "@/config/guides"
import type { ReactNode } from "react"
import { guideContentDate } from "@/lib/content-date"

interface GuideHeroProps {
  guide: GuideArticle
  subtitle: string
  /** Visible H1 when it must match a count-based title instead of guide.title. */
  heading?: string
  stats?: Array<{ stat: string; label: string }>
  /** A data-derived line under the lede, such as the newest inspection date. */
  note?: string | null
  /** Question the subtitle answers. Rendered as an h2 directly above the lede. */
  answerHeading?: string
  /** Fragment id for answerHeading, so the table of contents can point at it. */
  answerHeadingId?: string
  /** "answer" is a direct first-screen answer in body text. The default stays the italic dek. */
  ledeStyle?: "dek" | "answer"
  /** In-page jumps rendered under the lede, before the stat row. */
  jumps?: Array<{ href: string; label: string }>
  /** Rendered directly under the answer paragraph. */
  afterAnswer?: ReactNode
}

export default function GuideHero({ guide, subtitle, heading, stats, note, answerHeading, answerHeadingId, ledeStyle = "dek", jumps, afterAnswer }: GuideHeroProps) {
  const dayLabel = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    })
  // Same day as the Article dateModified, so the visible date and the schema agree.
  const contentDate = guideContentDate(guide)

  return (
    <header
      className="border-b"
      style={{ borderBottomColor: "var(--hairline)" }}
    >
      <div className="mx-auto max-w-4xl px-6 pb-12 pt-8">
        {/* Breadcrumb */}
        <nav className="eyebrow flex flex-wrap items-center gap-2" style={{ color: "var(--color-muted)" }}>
          <Link href="/" className="transition-colors" style={{ color: "var(--color-forest)" }}>
            Home
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/guides" className="transition-colors" style={{ color: "var(--color-forest)" }}>
            Guides
          </Link>
          <span aria-hidden="true">·</span>
          <span>{guide.shortTitle}</span>
        </nav>

        {/* Article eyebrow */}
        <p className="eyebrow mt-7">
          {guide.category}
          <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
          <span style={{ color: "var(--color-muted)" }}>{guide.readTime}</span>
          <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
          <span style={{ color: "var(--color-muted)" }}>
            Published <time dateTime={guide.publishedDate}>{dayLabel(guide.publishedDate)}</time>
          </span>
          {contentDate !== guide.publishedDate ? (
            <>
              <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
              <span style={{ color: "var(--color-muted)" }}>
                Updated <time dateTime={contentDate}>{dayLabel(contentDate)}</time>
              </span>
            </>
          ) : null}
        </p>

        {/* Title */}
        <p className="mt-4 text-sm" style={{ color: "var(--color-text)" }}>
          By{" "}
          <Link href="/about/team" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            Snket Desai and Rohan Kadam
          </Link>
        </p>

        <h1 className="display-1 mt-4">{heading ?? guide.title}</h1>

        {answerHeading ? (
          <h2 id={answerHeadingId} className="h2-serif mt-8">
            {answerHeading}
          </h2>
        ) : null}

        {/* Subtitle / lede. With an answer heading, this paragraph is the definition. */}
        <p
          className={ledeStyle === "answer" ? "mt-5 text-lg leading-relaxed" : answerHeading ? "mt-3" : "mt-5"}
          style={ledeStyle === "answer"
            ? { color: "var(--color-text)", maxWidth: "62ch" }
            : {
                fontFamily: "var(--font-display)",
                fontStyle: "italic",
                fontSize: "1.25rem",
                lineHeight: 1.5,
                color: "var(--color-text)",
                maxWidth: "62ch",
              }}
        >
          {subtitle}
        </p>

        {afterAnswer}

        {note ? (
          <p className="mt-4 text-sm" style={{ color: "var(--color-muted)" }}>
            {note}
          </p>
        ) : null}

        {jumps && jumps.length > 0 ? (
          <nav aria-label="Borough and neighborhood lists" className="mt-5">
            <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Pick a list</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              {jumps.map((jump) => (
                <a
                  key={jump.href}
                  href={jump.href}
                  className="inline-flex items-center gap-1.5 border px-4 py-3 text-sm font-semibold"
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "var(--hairline)",
                    borderRadius: "3px",
                    color: "var(--color-jade)",
                  }}
                >
                  {jump.label}
                  <span aria-hidden="true">→</span>
                </a>
              ))}
            </div>
          </nav>
        ) : null}

        {/* Stats — hairline cards, no white/10 background */}
        {stats && stats.length > 0 && (
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            {stats.map((item) => (
              <div
                key={item.label}
                className="border p-4"
                style={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "var(--hairline)",
                  borderRadius: "4px",
                }}
              >
                <p
                  className="tabular"
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 700,
                    fontSize: "1.75rem",
                    lineHeight: 1,
                    letterSpacing: "-0.02em",
                    color: "var(--color-forest)",
                  }}
                >
                  {item.stat}
                </p>
                <p
                  className="eyebrow mt-2"
                  style={{ color: "var(--color-muted)" }}
                >
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  )
}
