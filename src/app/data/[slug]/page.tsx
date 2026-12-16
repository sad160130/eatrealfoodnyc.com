import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { pageMeta } from "@/lib/page-meta"
import { ClosuresUnavailable } from "@/components/closures-unavailable"
import { OriginalResearch, researchJsonLd } from "@/components/original-research"
import { BoroughCountTable, ClosureEventTable } from "@/components/closure-tables"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { getClosuresReport } from "@/lib/restaurant-closures-load"
import {
  BOROUGHS,
  CLOSURES_CSV_PATH,
  CLOSURES_HUB_PATH,
  DOHMH_DATASET_ID,
  closureBoroughPath,
  closureFreshnessLine,
  closureMonthFaqs,
  closureMonthIsServed,
  closureMonthPath,
  closureMonthUnavailableDescription,
  closureMonthsThrough,
  coverageSentence,
  eventsInMonth,
  monthAnswer,
  monthLabel,
  monthSummary,
  parseClosureMonthSlug,
} from "@/lib/restaurant-closures"

// A literal, so Next can read the segment config. Same interval as CLOSURES_REVALIDATE_SECONDS.
export const revalidate = 86400
export const dynamicParams = true

export function generateStaticParams() {
  return closureMonthsThrough().map((month) => ({ slug: `nyc-restaurant-closures-${month}` }))
}

function monthFromSlug(slug: string): string | null {
  const month = parseClosureMonthSlug(slug)
  if (!month || !closureMonthIsServed(month)) return null
  return month
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const month = monthFromSlug(slug)
  if (!month) return {}
  const view = await getClosuresReport()
  const path = closureMonthPath(month)
  const title = `NYC restaurant closures, ${monthLabel(month)}`
  if (!view.available) {
    return pageMeta({
      path,
      title,
      description: closureMonthUnavailableDescription(month),
      type: "article",
      index: false,
    })
  }
  const description = monthAnswer(view.report, month)
  return pageMeta({ path, title, description, type: "article" })
}

export default async function ClosuresMonthPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const month = monthFromSlug(slug)
  if (!month) notFound()
  const view = await getClosuresReport()
  const path = closureMonthPath(month)
  const title = `NYC restaurant closures, ${monthLabel(month)}`
  if (!view.available) return <ClosuresUnavailable path={path} crumb={`Closures ${month}`} title={title} />
  const now = new Date()
  const report = view.report
  const answer = monthAnswer(report, month, now)
  const summary = monthSummary(report, month)
  const rows = eventsInMonth(report.events, month)
  const faqs = closureMonthFaqs(report, month, now)
  const servedMonths = closureMonthsThrough(now)
  const monthIndex = servedMonths.indexOf(month)
  const previousMonth = monthIndex > 0 ? servedMonths[monthIndex - 1] : null
  const nextMonth = monthIndex >= 0 && monthIndex < servedMonths.length - 1 ? servedMonths[monthIndex + 1] : null
  const cite = `How to cite: Eat Real Food NYC. “${title}.” Record date ${report.recordDateLabel} (${report.recordDate}), inspections through ${report.inspectionMaxLabel}. NYC Open Data dataset ${DOHMH_DATASET_ID}. https://www.eatrealfoodnyc.com${path}`
  return (
    <OriginalResearch
      path={path}
      crumb={`Closures ${month}`}
      title={title}
      lead={<p className="dek mt-4">{answer}</p>}
      jsonLd={[
        ...researchJsonLd({
          path,
          title,
          description: answer,
          datePublished: report.recordDay,
          dateModified: report.recordDay,
          csvPath: CLOSURES_CSV_PATH,
          datasetUrl: report.datasetUrl,
          datasetId: report.datasetId,
        }),
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        },
      ]}
    >
      <p className="text-sm" style={{ color: "var(--color-muted)" }}>
        {closureFreshnessLine(report, view.stale)} {coverageSentence(report, month, now)}{" "}
        <Link href={CLOSURES_HUB_PATH} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          NYC restaurant closures
        </Link>{" "}
        has the last seven days and every month.
      </p>
      {previousMonth || nextMonth ? (
        <nav aria-label="Other months" className="mt-3">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {previousMonth ? (
              <li>
                Previous month:{" "}
                <Link href={closureMonthPath(previousMonth)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                  NYC restaurant closures, {monthLabel(previousMonth)}
                </Link>
              </li>
            ) : null}
            {nextMonth ? (
              <li>
                Next month:{" "}
                <Link href={closureMonthPath(nextMonth)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                  NYC restaurant closures, {monthLabel(nextMonth)}
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
      <div className="mt-4 space-y-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          In {monthLabel(month)}, the file shows {summary.events.toLocaleString("en-US")} closure events, {summary.restaurants.toLocaleString("en-US")} unique restaurants, and {summary.reopenings.toLocaleString("en-US")} reopening events. An event is one CAMIS, one inspection date, and one closure action. A restaurant is one CAMIS with at least one event that month. A same-day closure and re-closure is two events and one restaurant. {FOOD_SAFETY_SENTENCE}
        </p>
        <p>
          The open-data file includes restaurants in active status on the extract date. A restaurant that was closed and later left the active file is absent. Counts for earlier months are what the current active file still shows, not a complete historical census.
        </p>
      </div>
      {faqs.map((faq) => (
        <section key={faq.question} className="mt-12">
          <h2 className="h2-serif">{faq.question}</h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>{faq.answer}</p>
        </section>
      ))}
      <BoroughCountTable
        rows={summary.byBorough}
        caption={`Closure events and restaurants by borough in ${monthLabel(month)}`}
        hrefFor={(name) => ((BOROUGHS as readonly string[]).includes(name) ? closureBoroughPath(name) : null)}
      />
      <h2 className="h2-serif mt-12">Restaurants</h2>
      {rows.length > 0 ? (
        <ClosureEventTable events={rows} caption={`Closure events in ${monthLabel(month)}`} />
      ) : (
        <p className="mt-4 text-base leading-relaxed">No closure events in {monthLabel(month)} in this file.</p>
      )}
      <h2 className="h2-serif mt-12">Method</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          Source file: DOHMH New York City Restaurant Inspection Results, Socrata id {DOHMH_DATASET_ID}. The actions counted as closures are the two strings in the city file: “Establishment Closed by DOHMH…” and “Establishment re-closed by DOHMH.” This series starts in {report.seriesStart}. The same file still has {report.before2025Events.toLocaleString("en-US")} earlier events on {report.before2025Restaurants.toLocaleString("en-US")} restaurants; those rows are in the extract and are not in the table.
        </p>
        <p>
          Use any comparison with an earlier year only with the active-file caveat above. A closure in 2025 that no longer has an active record is not in the 2025 months.
        </p>
      </div>
      <h2 className="h2-serif mt-12">Download and how to cite</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <a href={CLOSURES_CSV_PATH} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          Download the restaurant-level CSV
        </a>
        . It includes every closure event from {report.seriesStart} on, with the record date on each row. Free to cite, link to this page. Licensed{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          CC BY 4.0
        </a>
        . Attribute NYC Open Data dataset {DOHMH_DATASET_ID} and Eat Real Food NYC.
      </p>
      <p className="mt-3 text-base leading-relaxed">{cite}</p>
    </OriginalResearch>
  )
}
