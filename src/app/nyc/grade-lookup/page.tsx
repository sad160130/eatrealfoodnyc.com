import Link from "next/link"
import { pageMeta } from "@/lib/page-meta"
import BreadcrumbJsonLd from "@/components/breadcrumb-jsonld"
import AboutThisData from "@/components/about-this-data"
import NewsletterSignup from "@/components/newsletter-signup"
import InspectionRefreshStamp from "@/components/inspection-refresh-stamp"
import GradeLookupRiskChecker from "@/components/grade-lookup-risk-checker"
import {
  GRADE_LOOKUP_H1,
  GRADE_LOOKUP_PATH,
  GRADE_LOOKUP_TITLE,
  SCORE_RANGE_LINES,
  normalizeGradeLookupQuery,
} from "@/lib/grade-lookup"
import { lookupPublishedGrades } from "@/lib/grade-lookup-query"

export const revalidate = 86400

export const metadata = pageMeta({
  path: GRADE_LOOKUP_PATH,
  title: GRADE_LOOKUP_TITLE,
  description:
    "Look up a published NYC restaurant inspection grade, score, and date from DOHMH dataset 43nn-pn8j. See what 0 to 13, 14 to 27, and 28 or more points mean.",
})

export default async function GradeLookupPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q: raw } = await searchParams
  const q = normalizeGradeLookupQuery(raw)
  const results = q.length >= 2 ? await lookupPublishedGrades(q) : []

  return (
    <div className="min-h-screen pt-16" style={{ backgroundColor: "var(--color-cream)" }}>
      <BreadcrumbJsonLd items={[{ name: GRADE_LOOKUP_TITLE, path: GRADE_LOOKUP_PATH }]} />
      <div className="mx-auto max-w-5xl px-6 pb-16 pt-10">
        <p className="eyebrow">NYC DOHMH inspection lookup</p>
        <h1 className="display-2 mt-3">{GRADE_LOOKUP_H1}</h1>
        <p className="dek mt-4">
          Enter a restaurant name to look up the official NYC DOHMH grade, numeric score, and inspection date stored for a published listing in this directory. For any NYC restaurant, including one that is not a published listing here, use ABCEats, the City&apos;s restaurant inspection lookup.
        </p>
        <InspectionRefreshStamp path={GRADE_LOOKUP_PATH} />

        <form method="get" action={GRADE_LOOKUP_PATH} className="mt-8">
          <label htmlFor="grade-lookup-q" className="block text-sm font-semibold" style={{ color: "var(--color-forest)" }}>
            Restaurant name
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              id="grade-lookup-q"
              name="q"
              type="search"
              defaultValue={q}
              autoComplete="off"
              className="h-11 flex-1 border px-3 text-base"
              style={{ borderColor: "var(--hairline)", backgroundColor: "#fff", color: "var(--color-text)" }}
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
            >
              Look up grade
            </button>
          </div>
        </form>

        <section aria-labelledby="score-ranges" className="mt-8 border p-5" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
          <h2 id="score-ranges" className="h2-serif">What the score range means</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed">
            {SCORE_RANGE_LINES.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            Grade A is a food-safety grade, not a health claim. The letter on file is the city grade. The score bands above explain the violation-point ranges.
          </p>
        </section>

        {q.length > 0 && q.length < 2 ? (
          <p className="mt-8 text-base leading-relaxed">Enter at least 2 characters of the restaurant name.</p>
        ) : null}

        {q.length >= 2 ? (
          <section aria-labelledby="lookup-results" className="mt-10">
            <h2 id="lookup-results" className="h2-serif">
              {results.length === 0
                ? `No published listing matched ${q}`
                : `${results.length} published listing${results.length === 1 ? "" : "s"} matched ${q}`}
            </h2>
            {results.length === 0 ? (
              <p className="mt-3 text-base leading-relaxed">
                Try a shorter name, or search the{" "}
                <Link href="/search" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                  directory search
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-4 space-y-4">
                {results.map((row) => (
                  <li
                    key={row.slug}
                    className="border p-5"
                    style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}
                  >
                    <p className="text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
                      {row.name}
                    </p>
                    <p className="mt-1 text-sm" style={{ color: "var(--color-muted)" }}>
                      {[row.neighborhood, row.borough].filter(Boolean).join(", ")}
                      {row.address ? ` · ${row.address}` : ""}
                    </p>
                    <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
                      <div>
                        <dt className="eyebrow">Official grade</dt>
                        <dd>{row.gradeLabel}</dd>
                      </div>
                      <div>
                        <dt className="eyebrow">Score</dt>
                        <dd>{row.score != null ? row.score : "Not on file"}</dd>
                      </div>
                      <div>
                        <dt className="eyebrow">Inspection date</dt>
                        <dd>{row.inspectionDateLabel ?? "Not on file"}</dd>
                      </div>
                    </dl>
                    <p className="mt-3 text-sm leading-relaxed">{row.scoreExplanation}</p>
                    <p className="mt-3 text-sm">
                      <Link
                        href={row.listingPath}
                        className="font-semibold underline underline-offset-4"
                        style={{ color: "var(--color-jade)" }}
                      >
                        Open the Eat Real Food NYC listing
                      </Link>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        <section aria-labelledby="risk-checker" className="mt-12">
          <h2 id="risk-checker" className="h2-serif">Clean Dining &amp; Inspection Risk Checker</h2>
          <p className="mt-3 text-base leading-relaxed">
            Filter published, operational listings in this directory by neighborhood, stored hours, cuisine, and NYC DOHMH critical violation rows from the last 24 months. Select two or three results to open the comparison page with those listings already loaded.
          </p>
          <GradeLookupRiskChecker />
        </section>

        <div className="mt-12">
          <NewsletterSignup
            sourcePath={GRADE_LOOKUP_PATH}
            headline="Get weekly newly graded A restaurants in NYC"
            subhead="A free weekly email of newly graded A restaurants in NYC. Unsubscribe anytime."
            buttonLabel="Get the weekly list"
            compact
          />
        </div>

        <p className="mt-8 text-base leading-relaxed">
          Own a listed restaurant?{" "}
          <Link href="/claim" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            Claim the listing
          </Link>
          {" or "}
          <Link href="/partner-with-us" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            see Partner with us
          </Link>
          . Payment never changes an official grade.
        </p>
        <p className="mt-4 text-sm leading-relaxed">
          Compare neighborhoods on{" "}
          <Link href="/nyc/compare" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC neighborhood health rankings
          </Link>
          .
        </p>
        <div className="mt-10">
          <AboutThisData variant="hub" />
        </div>
      </div>
    </div>
  )
}
