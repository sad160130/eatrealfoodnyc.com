import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { pageMeta } from "@/lib/page-meta"
import { ClosuresUnavailable } from "@/components/closures-unavailable"
import { OriginalResearch, researchJsonLd } from "@/components/original-research"
import { BoroughClosureTable, BoroughMonthCountTable } from "@/components/closure-tables"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { PEST_PATH } from "@/lib/pest-report"
import { getClosuresReport } from "@/lib/restaurant-closures-load"
import { boroughToSlug, spokenBorough } from "@/lib/utils"
import {
  BOROUGHS,
  CLOSURE_BOROUGH_SERIES_START,
  CLOSURES_HUB_PATH,
  DOHMH_DATASET_ID,
  boroughClosureWindow,
  boroughEvents,
  boroughMonthRows,
  closureBoroughAnswer,
  closureBoroughCsvPath,
  closureBoroughDescription,
  closureBoroughFaqs,
  closureBoroughFromSlug,
  closureBoroughHeading,
  closureBoroughPath,
  closureBoroughTitle,
  closureBoroughUnavailableDescription,
  closureFreshnessLine,
  coverageSentence,
  dayLabel,
  displayName,
  eventsInWindow,
  latestClosure,
  monthLabel,
  type ClosuresReport,
} from "@/lib/restaurant-closures"

// A literal, so Next can read the segment config. Same interval as CLOSURES_REVALIDATE_SECONDS.
export const revalidate = 86400
export const dynamicParams = false

export function generateStaticParams() {
  return BOROUGHS.map((borough) => ({ borough: boroughToSlug(borough) }))
}

function countsFor(report: ClosuresReport, borough: string) {
  const window = boroughClosureWindow(report.recordDay)
  const recent = eventsInWindow(boroughEvents(report.events, borough), window.start, window.end)
  const restaurants = new Set(recent.map((event) => event.camis)).size
  const notReopened = recent.filter((event) => !event.reopened).length
  return { window, recent, restaurants, notReopened }
}

export async function generateMetadata({ params }: { params: Promise<{ borough: string }> }): Promise<Metadata> {
  const { borough: slug } = await params
  const borough = closureBoroughFromSlug(slug)
  if (!borough) return {}
  const view = await getClosuresReport()
  if (!view.available) {
    return pageMeta({
      path: closureBoroughPath(borough),
      title: closureBoroughTitle(borough),
      description: closureBoroughUnavailableDescription(borough),
      type: "article",
      index: false,
      brand: false,
    })
  }
  const report = view.report
  const { recent, restaurants, notReopened } = countsFor(report, borough)
  return pageMeta({
    path: closureBoroughPath(borough),
    title: closureBoroughTitle(borough),
    description: closureBoroughDescription({
      borough,
      events: recent.length,
      restaurants,
      notReopened,
      recordDateLabel: report.recordDateLabel,
    }),
    type: "article",
    brand: false,
  })
}

export default async function ClosureBoroughPage({ params }: { params: Promise<{ borough: string }> }) {
  const { borough: slug } = await params
  const borough = closureBoroughFromSlug(slug)
  if (!borough) notFound()
  const view = await getClosuresReport()
  const path = closureBoroughPath(borough)
  if (!view.available) {
    return <ClosuresUnavailable path={path} crumb={`${borough} closures`} title={closureBoroughTitle(borough)} />
  }
  const now = new Date()
  const report = view.report
  const place = spokenBorough(borough)
  const title = closureBoroughHeading(borough, report.recordDay)
  const { window, recent, restaurants, notReopened } = countsFor(report, borough)
  const latest = latestClosure(boroughEvents(report.events, borough))
  const answer = closureBoroughAnswer({
    borough,
    events: recent.length,
    restaurants,
    notReopened,
    recordDateLabel: report.recordDateLabel,
  })
  const months = boroughMonthRows(report, borough, now)
  const lastMonth = months[months.length - 1]?.month ?? CLOSURE_BOROUGH_SERIES_START
  const faqs = closureBoroughFaqs(report, borough, now)
  const csvPath = closureBoroughCsvPath(borough)
  const cite = `How to cite: Eat Real Food NYC. “${title}.” Record date ${report.recordDateLabel} (${report.recordDate}). NYC Open Data dataset ${DOHMH_DATASET_ID}. https://www.eatrealfoodnyc.com${path}`
  return (
    <OriginalResearch
      path={path}
      crumb={`${borough} closures`}
      title={title}
      lead={<p className="dek mt-4">{answer}</p>}
      jsonLd={[
        ...researchJsonLd({
          path,
          title,
          description: answer,
          datePublished: report.recordDay,
          dateModified: report.recordDay,
          csvPath,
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
        {closureFreshnessLine(report, view.stale)}
      </p>
      <h2 id="last-90-days" className="h2-serif mt-8 scroll-mt-24">
        Closed in the last 90 days
      </h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Closure dates from {dayLabel(window.start)} through {dayLabel(window.end)}, the 90 days ending on the record date. {recent.length.toLocaleString("en-US")} closure {recent.length === 1 ? "event" : "events"} at {restaurants.toLocaleString("en-US")} {restaurants === 1 ? "restaurant" : "restaurants"}. A name links to its directory page when this site publishes that restaurant.
      </p>
      {recent.length > 0 ? (
        <BoroughClosureTable
          events={recent}
          recordDateLabel={report.recordDateLabel}
          caption={`Restaurants closed in ${place} from ${dayLabel(window.start)} through ${dayLabel(window.end)}`}
        />
      ) : (
        <p className="mt-4 text-base leading-relaxed">
          {latest
            ? `No closure events in that window. The latest closure in this file for ${place} is ${dayLabel(latest.closureDate)} (${displayName(latest)}).`
            : "No closure events in that window."}
        </p>
      )}
      <h2 id="by-month" className="h2-serif mt-12 scroll-mt-24">
        Month by month since September 2026
      </h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Closure events and restaurants in {place}, from {monthLabel(CLOSURE_BOROUGH_SERIES_START)} through {monthLabel(lastMonth)}. {coverageSentence(report, lastMonth, now)}
      </p>
      <BoroughMonthCountTable rows={months} caption={`Closure events and restaurants in ${place} by month since September 2026`} />
      <h2 className="h2-serif mt-12">Related pages</h2>
      <ul className="mt-4 space-y-2 text-base leading-relaxed">
        <li>
          <Link href={CLOSURES_HUB_PATH} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC restaurant closures
          </Link>
          <span> lists the last seven days for every borough.</span>
        </li>
        <li>
          <Link href={`/nyc/${boroughToSlug(borough)}/healthy-restaurants`} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            healthy restaurants in {place}
          </Link>
        </li>
        <li>
          <Link href={PEST_PATH} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC restaurant pest report
          </Link>
        </li>
      </ul>
      <h2 className="h2-serif mt-12">Method</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          Source file: DOHMH New York City Restaurant Inspection Results, Socrata id {DOHMH_DATASET_ID}. A closure event is one CAMIS, one inspection date, and one action. The closure actions are “Establishment Closed by DOHMH…” and “Establishment re-closed by DOHMH.” A reopening is “Establishment re-opened by DOHMH,” and it is not counted as a closure event. The last 90 days are {dayLabel(window.start)} through {dayLabel(window.end)}. The month table starts in September 2026. {FOOD_SAFETY_SENTENCE}
        </p>
        <p>
          Neighborhood is the 2010 Neighborhood Tabulation Area name for the nta code on that closure row. When the row has no nta name and the restaurant has one published listing, the cell uses that listing&apos;s neighborhood.
        </p>
        <p>
          The open-data file includes restaurants in active status on the extract date. A restaurant that was closed and later left the active file is absent. Counts are what the current active file still shows, not a complete historical census. The citywide page is{" "}
          <Link href={CLOSURES_HUB_PATH} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC restaurant closures
          </Link>
          . How grades and listings are joined is on{" "}
          <Link href="/about/our-data" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            Our Data & Methodology
          </Link>
          .
        </p>
      </div>
      <h2 className="h2-serif mt-12">Questions</h2>
      <div className="mt-4 space-y-5">
        {faqs.map((faq) => (
          <section key={faq.question}>
            <h3 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display)" }}>{faq.question}</h3>
            <p className="mt-2 text-base leading-relaxed">{faq.answer}</p>
          </section>
        ))}
      </div>
      <h2 className="h2-serif mt-12">Download and how to cite</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <a href={csvPath} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          Download the {place} CSV
        </a>
        . It includes every {place} closure event from {report.seriesStart} on, with the record date on each row. Free to cite, link to this page. It is licensed{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          CC BY 4.0
        </a>
        . Attribute the NYC Department of Health and Mental Hygiene via NYC Open Data dataset {DOHMH_DATASET_ID}, and Eat Real Food NYC for this aggregation. The city file has its own terms.
      </p>
      <p className="mt-3 text-base leading-relaxed">{cite}</p>
    </OriginalResearch>
  )
}
