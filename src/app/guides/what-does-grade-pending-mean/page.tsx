import { guideAuthors } from "@/lib/founders"
import type { Metadata } from "next"
import Link from "next/link"
import FAQSchema from "@/components/faq-schema"
import FAQItem from "@/components/faq-item"
import AboutThisData from "@/components/about-this-data"
import DataCallout from "@/components/data-callout"
import GuideCTA from "@/components/guide-cta"
import GuideHero from "@/components/guide-hero"
import GuideLayout from "@/components/guide-layout"
import GuideTOC from "@/components/guide-toc"
import { getGuideBySlug } from "@/config/guides"
import { getCanonicalUrl } from "@/config/seo"
import {
  ABCEATS_URL,
  GRADE_PENDING_CC_BY_URL,
  GRADE_PENDING_CSV_PATH,
  GRADE_PENDING_FAQS,
  GRADE_PENDING_GUIDE_H1,
  GRADE_PENDING_GUIDE_LEDE,
  GRADE_PENDING_GUIDE_PATH,
  GRADE_PENDING_LISTINGS_UNAVAILABLE,
  GRADE_PENDING_OPEN_DATA_UNAVAILABLE,
  HEALTH_CODE_PDF,
  HEALTH_CODE_RULES,
  OATH_GUIDE_PDF,
  OPEN_DATA_DATASET_URL,
  gradePendingDatasetJsonLd,
} from "@/content/grade-pending-guide"
import { guideContentDate } from "@/lib/content-date"
import {
  GRADE_PENDING_BOROUGHS,
  getGradePendingOpenData,
  getPublishedGradePending,
  gradePendingBoroughRows,
  latestCompleteMonth,
  monthIsPartial,
  partialMonthNote,
  type GradePendingListing,
  type GradePendingOpenData,
  type PublishedGradePending,
} from "@/lib/grade-pending-open-data"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { pageMeta } from "@/lib/page-meta"
import { GRADE_PENDING_GUIDE_DESCRIPTION, GRADE_PENDING_GUIDE_TITLE } from "@/lib/seo-titles"

const guide = getGuideBySlug("what-does-grade-pending-mean")!
const linkClass = "font-semibold text-jade hover:text-forest"

export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const meta = pageMeta({
    path: GRADE_PENDING_GUIDE_PATH,
    title: GRADE_PENDING_GUIDE_TITLE,
    description: GRADE_PENDING_GUIDE_DESCRIPTION,
    type: "article",
    brand: false,
  })
  return {
    ...meta,
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" as const },
    },
  }
}

function count(value: number): string {
  return value.toLocaleString("en-US")
}

function listingPlace(listing: GradePendingListing): string | null {
  if (listing.neighborhood && listing.borough) return `${listing.neighborhood}, ${listing.borough}`
  return listing.neighborhood || listing.borough
}

function heroStats(openData: GradePendingOpenData | null, published: PublishedGradePending | null) {
  const stats = [
    { stat: "14+", label: "Reinspection points for a B or C" },
    { stat: "Z", label: "Grade Pending in the city file" },
  ]
  const complete = openData ? latestCompleteMonth(openData) : null
  if (complete) {
    stats.push({ stat: count(complete.restaurants), label: `Grade Z restaurants, ${complete.label}` })
  }
  if (published) {
    stats.push({ stat: count(published.total), label: "Published listings with Grade Pending" })
  }
  return stats.slice(0, 4)
}

export default async function GradePendingGuidePage() {
  const [openData, published] = await Promise.all([getGradePendingOpenData(), getPublishedGradePending()])
  const pageUrl = getCanonicalUrl(GRADE_PENDING_GUIDE_PATH)
  const dateModified = guideContentDate(guide)
  const partial = openData ? partialMonthNote(openData) : null
  const complete = openData ? latestCompleteMonth(openData) : null
  const boroughRows = openData ? gradePendingBoroughRows(openData) : null
  const note = !openData
    ? GRADE_PENDING_OPEN_DATA_UNAVAILABLE
    : openData.stale
      ? `The city file did not respond. These counts are the last saved file, record date ${openData.recordDateLabel}. The table counts distinct restaurants with a grade Z row.`
      : `City file record date ${openData.recordDateLabel}. The table counts distinct restaurants with a grade Z row.`

  const calloutPoints = [
    ...(complete
      ? [{ stat: count(complete.restaurants), label: `Distinct restaurants with a grade Z row in ${complete.label}` }]
      : []),
    ...(published
      ? [{ stat: count(published.total), label: "Published listings currently showing Grade Pending" }]
      : []),
  ]

  return (
    <GuideLayout guide={guide}>
      <FAQSchema faqs={GRADE_PENDING_FAQS} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: GRADE_PENDING_GUIDE_H1,
            description: GRADE_PENDING_GUIDE_DESCRIPTION,
            author: guideAuthors(),
            publisher: {
              "@type": "Organization",
              name: "Eat Real Food NYC",
              url: "https://www.eatrealfoodnyc.com",
            },
            datePublished: guide.publishedDate,
            dateModified,
            mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
          }),
        }}
      />
      {openData && boroughRows && boroughRows.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(gradePendingDatasetJsonLd(openData, pageUrl, dateModified)),
          }}
        />
      ) : null}

      <GuideHero guide={guide} heading={GRADE_PENDING_GUIDE_H1} subtitle={GRADE_PENDING_GUIDE_LEDE} note={note} stats={heroStats(openData, published)} />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#definition", label: "The definition" },
            { href: "#steps", label: "What happens, step by step" },
            { href: "#compared", label: "Grade Pending, Not Yet Graded, and closed" },
            { href: "#should-you-eat", label: "Should you eat there?" },
            { href: "#monthly-counts", label: "How many restaurants have a grade Z row" },
            { href: "#by-borough", label: "Grade Z restaurants by borough" },
            { href: "#published-listings", label: "Published listings with Grade Pending" },
            { href: "#faq", label: "Frequently asked questions" },
          ]}
        />

        <section id="definition" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            The definition
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            The rule is <a href={HEALTH_CODE_RULES} className={linkClass}>24 RCNY §23-07(c) and (d)</a>. The same chapter is in the{" "}
            <a href={HEALTH_CODE_PDF} className={linkClass}>Health Code Chapter 23 PDF</a>. The hearing steps are in the{" "}
            <a href={OATH_GUIDE_PDF} className={linkClass}>OATH Health Tribunal guide</a>.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            A Grade Pending sign usually means the reinspection scored in B or C territory and the result is being contested. It is not a label for a new restaurant.
          </p>
          <p className="text-lg leading-relaxed text-gray-700">
            The letter grades are in{" "}
            <Link href="/guides/nyc-health-grades-explained" className={linkClass}>
              NYC restaurant grades explained
            </Link>
            . The visit that produces the score is in{" "}
            <Link href="/guides/nyc-restaurant-inspection-process" className={linkClass}>
              how the NYC restaurant inspection process works
            </Link>
            .
          </p>
        </section>

        <section id="steps" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            What happens, step by step
          </h2>
          <h3 className="mb-2 text-xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Initial inspection
          </h3>
          <p className="mb-6 text-lg leading-relaxed text-gray-700">
            A score of 14 or more on the initial inspection gives no grade. The restaurant keeps its prior cycle card. If it never had one, it posts nothing until the reinspection.
          </p>
          <h3 className="mb-2 text-xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Reinspection
          </h3>
          <p className="mb-6 text-lg leading-relaxed text-gray-700">
            If the reinspection scores 14 or more and the restaurant is not closed, the Health Department hands it two cards. One is the letter grade for that score. A score of 14 to 27 is a B. A score of 28 or more is a C. The other card says Grade Pending. The restaurant may post Grade Pending only until it has had its chance to be heard at the OATH Health Tribunal.
          </p>
          <h3 className="mb-2 text-xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Health Tribunal
          </h3>
          <p className="text-lg leading-relaxed text-gray-700">
            After the hearing, if the grade does not change, the restaurant must post the reinspection grade card. If the score changes enough to change the grade, the Health Department issues a new card. If the restaurant skips the hearing, it posts the reinspection grade on the hearing date. A granted adjournment lets it keep Grade Pending until the adjourned date.
          </p>
        </section>

        <section id="compared" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Grade Pending, Not Yet Graded, and closed
          </h2>
          <p className="mb-6 text-lg leading-relaxed text-gray-700">
            These are not the same thing. The codes below are the GRADE column in{" "}
            <a href={OPEN_DATA_DATASET_URL} className={linkClass}>
              NYC Open Data dataset 43nn-pn8j
            </a>
            . The wording is from that dataset&apos;s data dictionary.
          </p>
          <div className="my-6 overflow-hidden border" style={{ borderColor: "var(--hairline)", borderRadius: "4px", backgroundColor: "#fff" }}>
            <table className="w-full text-sm">
              <caption className="sr-only">Grade Pending compared with Not Yet Graded, a closure, and letter grades</caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th className="px-4 py-3 text-left font-medium">What you see</th>
                  <th className="px-4 py-3 text-left font-medium">What it means</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Grade Pending (Z)", "Grade Pending. The reinspection scored 14 or more, the restaurant was not closed, and the result can still be contested."],
                  ["Grade Pending (P)", "Grade Pending issued on re-opening following an initial inspection that resulted in a closure."],
                  ["Not Yet Graded (N)", "The city has not posted a letter yet. It is not a passing grade, and it is not Grade Pending."],
                  ["Closed", "An action, not a letter in the window. A closure is not a Grade Pending sign."],
                ].map((row) => (
                  <tr key={row[0]} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <td className="px-4 py-3 font-bold text-jade" style={{ fontFamily: "Georgia, serif" }}>{row[0]}</td>
                    <td className="px-4 py-3 text-gray-700">{row[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-lg leading-relaxed text-gray-700">
            A, B, and C are the letter grades. Z and P are not letters in the window. {FOOD_SAFETY_SENTENCE}
          </p>
        </section>

        <section id="should-you-eat" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Should you eat at a Grade Pending restaurant?
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            The sign means the reinspection scored 14 or more. It does not say the restaurant is closed. It does not say the meal is safe or unsafe.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Look up the score and the violations on{" "}
            <a href={ABCEATS_URL} className={linkClass}>
              ABCEats
            </a>{" "}
            before you decide. {FOOD_SAFETY_SENTENCE} Grade Pending is not a Grade A.
          </p>
        </section>

        <section id="monthly-counts" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How many restaurants have a grade Z row
          </h2>
          {openData ? (
            <>
              <p className="mb-4 text-lg leading-relaxed text-gray-700">
                Each number is a distinct CAMIS with at least one grade Z row in that month. The file&apos;s record date is {openData.recordDateLabel} ({openData.recordDate}).{openData.stale ? " The city file did not respond on this refresh, so this is the last saved file." : ""} A restaurant can be counted in more than one month. Only establishments still in the active file are included. This is not a count of signs in windows on one day.
              </p>
              {openData.months.length > 0 ? (
                <div className="my-6 overflow-hidden border" style={{ borderColor: "var(--hairline)", borderRadius: "4px", backgroundColor: "#fff" }}>
                  <table className="w-full text-sm">
                    <caption className="sr-only">
                      Distinct restaurants with a grade Z row by month in {openData.year}. Record date {openData.recordDateLabel}.
                    </caption>
                    <thead>
                      <tr style={{ color: "var(--color-muted)" }}>
                        <th className="px-4 py-3 text-left font-medium">Month</th>
                        <th className="px-4 py-3 text-right font-medium">Restaurants</th>
                      </tr>
                    </thead>
                    <tbody>
                      {openData.months.map((month) => (
                        <tr key={month.month} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                          <td className="px-4 py-3 text-gray-700">
                            {month.label}
                            {monthIsPartial(month.month, openData.newestInspectionDay) ? " (partial)" : ""}
                          </td>
                          <td className="px-4 py-3 text-right tabular font-semibold text-forest">{count(month.restaurants)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mb-4 text-lg leading-relaxed text-gray-700">
                  This file has no grade Z rows in {openData.year}.
                </p>
              )}
              {partial ? <p className="text-lg leading-relaxed text-gray-700">{partial}</p> : null}
              {boroughRows && boroughRows.length > 0 ? (
                <>
                  <h3 id="by-borough" className="mb-2 mt-10 scroll-mt-24 text-xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
                    By borough
                  </h3>
                  <p className="mb-4 text-lg leading-relaxed text-gray-700">
                    The same grade Z rows, split by the borough on the city file. Each cell is a distinct CAMIS. The citywide column is the monthly count above. The five boroughs add up to it.
                  </p>
                  <div className="my-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", borderRadius: "4px", backgroundColor: "#fff" }}>
                    <table className="w-full min-w-[44rem] text-sm">
                      <caption className="sr-only">
                        Distinct restaurants with a grade Z row by month and borough in {openData.year}. The citywide column equals the five boroughs. Record date {openData.recordDateLabel}.
                      </caption>
                      <thead>
                        <tr style={{ color: "var(--color-muted)" }}>
                          <th className="px-4 py-3 text-left font-medium">Month</th>
                          {GRADE_PENDING_BOROUGHS.map((borough) => (
                            <th key={borough} className="whitespace-nowrap px-4 py-3 text-right font-medium">{borough}</th>
                          ))}
                          <th className="px-4 py-3 text-right font-medium">Citywide</th>
                        </tr>
                      </thead>
                      <tbody>
                        {boroughRows.map((month) => (
                          <tr key={month.month} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                            <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                              {month.label}
                              {monthIsPartial(month.month, openData.newestInspectionDay) ? " (partial)" : ""}
                            </td>
                            {GRADE_PENDING_BOROUGHS.map((borough) => (
                              <td key={borough} className="px-4 py-3 text-right tabular text-forest">{count(month.byBorough[borough])}</td>
                            ))}
                            <td className="px-4 py-3 text-right tabular font-semibold text-forest">{count(month.restaurants)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-lg leading-relaxed text-gray-700">
                    <a href={GRADE_PENDING_CSV_PATH} className={linkClass}>Download the borough counts (CSV)</a>.{" "}
                    Eat Real Food NYC, based on NYC DOHMH data,{" "}
                    <a href={GRADE_PENDING_CC_BY_URL} className={linkClass}>CC BY 4.0</a>.
                  </p>
                </>
              ) : null}
            </>
          ) : (
            <p className="text-lg leading-relaxed text-gray-700">{GRADE_PENDING_OPEN_DATA_UNAVAILABLE}</p>
          )}
          {calloutPoints.length > 0 ? (
            <DataCallout
              heading="Counts from this render"
              dataPoints={calloutPoints}
              sourceNote={
                openData
                  ? `NYC DOHMH Open Data dataset ${openData.datasetId}. Record date ${openData.recordDateLabel}. Published-listing counts are this directory, not the citywide file.`
                  : "Published listings in this directory with inspection grade Z or P. NYC DOHMH grades."
              }
            />
          ) : null}
        </section>

        <section id="published-listings" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Published listings with Grade Pending
          </h2>
          {published ? (
            published.total === 0 ? (
              <p className="text-lg leading-relaxed text-gray-700">
                None of the published listings currently store a Z or P grade. There is no list to show.
              </p>
            ) : (
              <>
                <p className="mb-4 text-lg leading-relaxed text-gray-700">
                  {count(published.total)} published {published.total === 1 ? "listing stores" : "listings store"} Grade Pending right now. Z and P are both shown as Grade Pending.{" "}
                  {published.total > published.listings.length
                    ? `${count(published.listings.length)} of them are linked below, alphabetically by name.`
                    : "They are listed alphabetically by name."}
                </p>
                <ul className="space-y-2">
                  {published.listings.map((listing) => {
                    const place = listingPlace(listing)
                    return (
                      <li key={listing.slug} className="text-lg leading-relaxed text-gray-700">
                        <Link href={`/restaurants/${listing.slug}`} className={linkClass}>
                          {listing.name}
                          {place ? ` in ${place}` : ""}
                        </Link>
                        {listing.inspectionDateLabel ? ` — inspected ${listing.inspectionDateLabel}` : " — no inspection date on file"}
                        {` (${listing.code})`}
                      </li>
                    )
                  })}
                </ul>
              </>
            )
          ) : (
            <p className="text-lg leading-relaxed text-gray-700">{GRADE_PENDING_LISTINGS_UNAVAILABLE}</p>
          )}
        </section>

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Frequently asked questions
          </h2>
          <div className="space-y-0 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {GRADE_PENDING_FAQS.map((faq, index) => (
              <FAQItem
                key={faq.question}
                question={faq.question}
                answer={faq.answer}
                isLast={index === GRADE_PENDING_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <section className="mb-16 scroll-mt-24" aria-labelledby="grade-pending-sources">
          <h2 id="grade-pending-sources" className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Sources
          </h2>
          <ol className="list-decimal space-y-3 pl-5 text-base leading-relaxed text-gray-700">
            <li>
              <a href={HEALTH_CODE_RULES} className={linkClass}>24 RCNY §23-07</a>, including subsections (c) and (d)
            </li>
            <li>
              <a href={HEALTH_CODE_PDF} className={linkClass}>NYC Health Code Chapter 23 (PDF)</a>
            </li>
            <li>
              <a href={OATH_GUIDE_PDF} className={linkClass}>OATH, Small Business DOHMH guide (PDF)</a>
            </li>
            <li>
              <a href={OPEN_DATA_DATASET_URL} className={linkClass}>NYC Open Data, DOHMH New York City Restaurant Inspection Results</a>. GRADE column: N = Not Yet Graded, Z = Grade Pending, P = Grade Pending issued on re-opening following an initial inspection that resulted in a closure.
            </li>
            <li>
              <a href={ABCEATS_URL} className={linkClass}>ABCEats restaurant inspection search</a>
            </li>
          </ol>
        </section>

        <GuideCTA
          heading="Get the free weekly email"
          body="Grade A Eats This Week lists published restaurants whose current NYC inspection grade is A. The email is free. Grade A is a food-safety grade, not a health claim."
          primaryLabel="Grade A Eats This Week"
          primaryHref="/newsletter"
        />
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
