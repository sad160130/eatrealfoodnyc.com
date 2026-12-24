import type { Metadata } from "next"
import Link from "next/link"
import { pageMeta } from "@/lib/page-meta"
import { ClosuresUnavailable } from "@/components/closures-unavailable"
import { OriginalResearch, researchJsonLd } from "@/components/original-research"
import { BoroughCountTable, ClosureEventTable } from "@/components/closure-tables"
import OwnerPartnerCtaBar from "@/components/owner-partner-cta-bar"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { getClosuresReport } from "@/lib/restaurant-closures-load"
import {
  BOROUGHS,
  CLOSURES_CSV_PATH,
  CLOSURES_HUB_PATH,
  DOHMH_DATASET_ID,
  CLOSURES_HUB_TITLE,
  CLOSURES_UNAVAILABLE_DESCRIPTION,
  closureBoroughPath,
  closureFaqs,
  closureFreshnessLine,
  closureMonthPath,
  closureMonthsThrough,
  closuresHubDescription,
  closuresNinetyDayAnswer,
  closuresNinetyDaySummary,
  closuresWeekParagraph,
  coverageSentence,
  dayLabel,
  eventsInWindow,
  monthLabel,
  monthSummary,
  nycCalendarDay,
  recentClosureWindow,
} from "@/lib/restaurant-closures"
import { spokenBorough } from "@/lib/utils"

// A literal, so Next can read the segment config. Same interval as CLOSURES_REVALIDATE_SECONDS.
export const revalidate = 86400

const TITLE = CLOSURES_HUB_TITLE

export async function generateMetadata(): Promise<Metadata> {
  const view = await getClosuresReport()
  return pageMeta({
    path: CLOSURES_HUB_PATH,
    title: TITLE,
    description: view.available ? closuresHubDescription(view.report) : CLOSURES_UNAVAILABLE_DESCRIPTION,
    type: "article",
    index: view.available,
    brand: false,
  })
}

export default async function ClosuresHubPage() {
  const view = await getClosuresReport()
  if (!view.available) return <ClosuresUnavailable path={CLOSURES_HUB_PATH} crumb="Closures" title={TITLE} />
  const now = new Date()
  const report = view.report
  const weekAnswer = closuresWeekParagraph(report)
  const currentMonth = nycCalendarDay(now).slice(0, 7)
  const currentSummary = monthSummary(report, currentMonth)
  const window = recentClosureWindow(report.recordDay)
  const recent = eventsInWindow(report.events, window.start, window.end)
  const faqs = closureFaqs(report, now)
  const ninety = closuresNinetyDaySummary(report)
  const ninetyAnswer = closuresNinetyDayAnswer(report)
  const cite = `How to cite: Eat Real Food NYC. "${TITLE}." Record date ${report.recordDateLabel} (${report.recordDate}). NYC Open Data dataset ${DOHMH_DATASET_ID}. https://www.eatrealfoodnyc.com${CLOSURES_HUB_PATH}`
  return (
    <OriginalResearch
      path={CLOSURES_HUB_PATH}
      crumb="Closures"
      title={TITLE}
      lead={<p className="dek mt-4">{weekAnswer}</p>}
      jsonLd={[
        ...researchJsonLd({
          path: CLOSURES_HUB_PATH,
          title: TITLE,
          description: weekAnswer,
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
        {closureFreshnessLine(report, view.stale)}
      </p>
      <section id="last-90-days" className="mt-8 scroll-mt-24">
        <h2 className="h2-serif">How many NYC restaurants did the Health Department close in the last 90 days?</h2>
        <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
          {ninetyAnswer} Look up a published listing grade on{" "}
          <Link href="/nyc/grade-lookup" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC restaurant grade lookup
          </Link>
          .
        </p>
        <BoroughCountTable
          rows={ninety.byBorough}
          caption={`Closure events and restaurants by borough, ${dayLabel(ninety.start)} through ${dayLabel(ninety.end)}`}
          hrefFor={(name) => ((BOROUGHS as readonly string[]).includes(name) ? closureBoroughPath(name) : null)}
        />
      </section>
      <OwnerPartnerCtaBar source="closures_hub" />
      <h2 id="last-7-days" className="h2-serif mt-8 scroll-mt-24">
        Closed in the last 7 days
      </h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Closure dates from {dayLabel(window.start)} through {dayLabel(window.end)}, the seven days ending on the record date. {recent.length.toLocaleString("en-US")} closure {recent.length === 1 ? "event" : "events"}. A name links to its directory page when this site publishes that restaurant.
      </p>
      {recent.length > 0 ? (
        <ClosureEventTable events={recent} caption={`Restaurants closed from ${dayLabel(window.start)} through ${dayLabel(window.end)}`} />
      ) : (
        <p className="mt-4 text-base leading-relaxed">No closure events in that window.</p>
      )}
      <h2 id="by-borough" className="h2-serif mt-12 scroll-mt-24">
        {monthLabel(currentMonth)} by borough
      </h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        {coverageSentence(report, currentMonth, now)} {currentSummary.events.toLocaleString("en-US")} closure {currentSummary.events === 1 ? "event" : "events"} and {currentSummary.restaurants.toLocaleString("en-US")} {currentSummary.restaurants === 1 ? "restaurant" : "restaurants"}.
      </p>
      <BoroughCountTable
        rows={currentSummary.byBorough}
        caption={`${monthLabel(currentMonth)} closure events and restaurants by borough`}
        hrefFor={(name) => ((BOROUGHS as readonly string[]).includes(name) ? closureBoroughPath(name) : null)}
      />
      <ul className="mt-4 space-y-2 text-base leading-relaxed">
        {BOROUGHS.map((borough) => (
          <li key={borough}>
            <Link href={closureBoroughPath(borough)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              Restaurants closed by the Health Department in {spokenBorough(borough)}
            </Link>
          </li>
        ))}
      </ul>
      <h2 id="months" className="h2-serif mt-12 scroll-mt-24">
        Monthly pages
      </h2>
      <ul className="mt-4 space-y-2 text-base leading-relaxed">
        {[...closureMonthsThrough(now)].reverse().map((item) => {
          const summary = monthSummary(report, item)
          return (
            <li key={item}>
              <Link href={closureMonthPath(item)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                NYC restaurant closures, {monthLabel(item)}
              </Link>
              <span className="tabular">
                {" "}
                · {summary.events.toLocaleString("en-US")} {summary.events === 1 ? "event" : "events"}
              </span>
            </li>
          )
        })}
      </ul>
      <h2 className="h2-serif mt-12">Method</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          Source file: DOHMH New York City Restaurant Inspection Results, Socrata id {DOHMH_DATASET_ID}. The closure actions are the two strings in the city file: “Establishment Closed by DOHMH…” and “Establishment re-closed by DOHMH.” A reopening is “Establishment re-opened by DOHMH.” This series starts in {report.seriesStart}. The same file still has {report.before2025Events.toLocaleString("en-US")} earlier closure events on {report.before2025Restaurants.toLocaleString("en-US")} restaurants; those rows are in the extract and are not in the tables.
        </p>
        <p>
          The open-data file includes restaurants in active status on the extract date. A restaurant that was closed and later left the active file is absent. Counts for earlier months are what the current active file still shows, not a complete historical census. {FOOD_SAFETY_SENTENCE}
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
        <a href={CLOSURES_CSV_PATH} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          Download the restaurant-level CSV
        </a>
        . Free to cite, link to this page. It is licensed{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          CC BY 4.0
        </a>
        . Attribute the NYC Department of Health and Mental Hygiene via NYC Open Data dataset {DOHMH_DATASET_ID}, and Eat Real Food NYC for this aggregation. The city file has its own terms. {FOOD_SAFETY_SENTENCE}
      </p>
      <p className="mt-3 text-base leading-relaxed">{cite}</p>
    </OriginalResearch>
  )
}
