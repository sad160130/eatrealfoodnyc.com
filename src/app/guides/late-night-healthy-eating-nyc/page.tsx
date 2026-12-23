import type { Metadata } from "next"
import { guideContentDate } from "@/lib/content-date"
import type { ReactNode } from "react"
import Link from "next/link"
import FAQSchema from "@/components/faq-schema"
import FAQItem from "@/components/faq-item"
import { getGuideBySlug } from "@/config/guides"
import GuideLayout from "@/components/guide-layout"
import GuideHero from "@/components/guide-hero"
import GuideTOC from "@/components/guide-toc"
import AboutThisData from "@/components/about-this-data"
import GuideOwnerOffers from "@/components/guide-owner-offers"
import { getLateNightGuideData, LATE_HOURS_RULE, type LateBorough, type LateNightGuideData } from "@/lib/late-night-guide"
import { pageMeta } from "@/lib/page-meta"
import { lateNightGuideDescription, lateNightGuideLede, lateNightGuideTitle } from "@/lib/seo-titles"
import { buildArticleSchema, buildHubItemList, DOHMH_INSPECTION_DATASET_URL } from "@/lib/schema"
import { dataAsOfSentence, getSiteStats } from "@/lib/site-stats"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { boroughToSlug } from "@/lib/utils"
import { PARTNER_TIERS } from "@/config/partner-tiers"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("late-night-healthy-eating-nyc")!

export const revalidate = 86400

function countPhrase(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}

function boroughIn(borough: string): string {
  return borough === "Bronx" ? "the Bronx" : borough
}

function boroughSubject(borough: string): string {
  return borough === "Bronx" ? "The Bronx" : borough
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ""
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
}

function mostBoroughAnswer(boroughs: LateBorough[]): string {
  const max = boroughs.reduce((highest, borough) => Math.max(highest, borough.openLate), 0)
  if (max === 0) return "No borough has a published listing open past 10pm."
  const leaders = boroughs.filter((borough) => borough.openLate === max)
  if (leaders.length === 1) {
    const leader = leaders[0]
    return `${boroughSubject(leader.borough)} has the most: ${countPhrase(leader.openLate, "published listing is", "published listings are")} open past 10pm, and ${leader.gradeA.toLocaleString("en-US")} of them ${leader.gradeA === 1 ? "holds" : "hold"} a matched Grade A.`
  }
  return `${joinNames(leaders.map((borough) => boroughSubject(borough.borough)))} are tied for the most, with ${countPhrase(max, "published listing", "published listings")} open past 10pm.`
}

function countAnswer(data: LateNightGuideData): string {
  return `${countPhrase(data.openLate, "published listing is", "published listings are")} open past 10pm on at least one day. ${countPhrase(data.gradeA, "of them holds", "of them hold")} a matched Grade A.`
}

function boroughAnchor(borough: string): string {
  return `late-${boroughToSlug(borough)}`
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await getLateNightGuideData()
  return pageMeta({
    path: `/guides/${guide.slug}`,
    title: lateNightGuideTitle(),
    description: lateNightGuideDescription({
      openLate: data.openLate,
      gradeA: data.gradeA,
    }),
    type: "article",
    brand: false,
  })
}

const linkClass = "font-medium text-jade underline underline-offset-2 hover:text-forest"

function LateNightBoroughJumps({ boroughs }: { boroughs: LateBorough[] }) {
  return (
    <nav aria-label="Jump to a borough" className="mt-6">
      <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Jump to a borough</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {boroughs.map((borough) => (
          <li key={borough.borough}>
            <a
              href={`#${boroughAnchor(borough.borough)}`}
              className="inline-flex items-center border px-3 py-2 text-sm font-semibold"
              style={{
                backgroundColor: "#FFFFFF",
                borderColor: "var(--hairline)",
                borderRadius: "3px",
                color: "var(--color-jade)",
              }}
            >
              {boroughSubject(borough.borough)}
              <span className="ml-2 tabular font-medium" style={{ color: "var(--color-muted)" }}>
                {borough.gradeA.toLocaleString("en-US")} Grade A
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function LateNightQuickPicks({ data }: { data: LateNightGuideData }) {
  return (
    <section id="quick-picks" className="mt-8" aria-labelledby="quick-picks-heading">
      <h2 id="quick-picks-heading" className="h2-serif">Quick Late-Night Grade A Picks (Open Past 10 PM)</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
        {countAnswer(data)} Each row is the highest-rated published Grade A listing open past 10pm in that borough, taken from the same live rows as the tables below. Closing time is the latest stored close among the days that qualify.
      </p>
      <ul className="mt-4 divide-y border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        {data.boroughs.map((borough) => {
          const pick = borough.shown[0]
          return (
            <li key={borough.borough} className="px-4 py-3 text-sm" style={{ borderColor: "var(--hairline)" }}>
              <p className="font-semibold" style={{ color: "var(--color-forest)" }}>
                {boroughSubject(borough.borough)}
                {": "}
                {countPhrase(borough.gradeA, "Grade A listing", "Grade A listings")} open past 10pm
              </p>
              {pick ? (
                <p className="mt-1" style={{ color: "var(--color-text)" }}>
                  <Link href={`/restaurants/${pick.slug}`} className={linkClass}>{pick.name}</Link>
                  {pick.neighborhood ? `, ${pick.neighborhood}` : ""}
                  {". Closes "}
                  {pick.closeLabel}
                  {"."}
                </p>
              ) : (
                <p className="mt-1" style={{ color: "var(--color-text)" }}>
                  {borough.openLate === 0
                    ? `No published listing in ${boroughIn(borough.borough)} is open past 10pm.`
                    : `None of the late listings in ${boroughIn(borough.borough)} hold Grade A.`}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function LateNightOwnerCta() {
  const [featured, spotlight, neighborhood] = PARTNER_TIERS
  return (
    <aside
      id="for-owners"
      aria-label="For restaurant owners"
      className="mb-16 scroll-mt-24 rounded-2xl border px-5 py-5"
      style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}
    >
      <p className="eyebrow">For restaurant owners</p>
      <h2 className="h2-serif mt-3">Hold Grade A and stay open past 10pm?</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
        Diners use this page to find healthy restaurants open late. If your kitchen holds a current Grade A, you can claim the free badge. Paid placements are labeled, and payment does not change a grade.
      </p>
      <ul className="mt-4 space-y-2 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
        <li>
          <Link href="/badge" className="font-semibold text-jade hover:text-forest">
            Free Grade A badge
          </Link>
          {". Embed it when the restaurant currently holds Grade A."}
        </li>
        <li>
          <Link href="/partner-with-us" className="font-semibold text-jade hover:text-forest">
            Partner with us
          </Link>
          {`: ${featured.name} $${featured.priceMonthlyUsd}/mo, ${spotlight.name} $${spotlight.priceMonthlyUsd}/mo, ${neighborhood.name} $${neighborhood.priceMonthlyUsd}/mo.`}
        </li>
      </ul>
    </aside>
  )
}

export default async function LateNightGuide() {
  const [data, siteStats] = await Promise.all([getLateNightGuideData(), getSiteStats()])
  const title = lateNightGuideTitle()
  const description = lateNightGuideDescription({
    openLate: data.openLate,
    gradeA: data.gradeA,
  })
  const asOf = dataAsOfSentence(siteStats.dataAsOfLabel)
  const gradeHref = "/guides/nyc-health-grades-explained"
  const countText = countAnswer(data)
  const boroughText = mostBoroughAnswer(data.boroughs)
  const gradeAnswer = `${FOOD_SAFETY_SENTENCE} The letter on each row is the match to NYC DOHMH Open Data dataset 43nn-pn8j. NYC health grades explained (${siteUrl}${gradeHref}) covers how the city scores A, B, and C.`
  const hoursAnswer = `${LATE_HOURS_RULE} ${countText} Hours are the working hours stored on the published listing, not a live promise that the kitchen is open.`
  const faqs: Array<{ question: string; answer: string; answerNode?: ReactNode }> = [
    {
      question: "How many healthy restaurants are open late in NYC?",
      answer: `${countText} ${LATE_HOURS_RULE} ${asOf}`,
    },
    {
      question: "Which borough has the most healthy food open late?",
      answer: boroughText,
    },
    {
      question: "What time counts as open past 10pm?",
      answer: hoursAnswer,
    },
    {
      question: "How many Grade A restaurants are open past 10pm?",
      answer: `${data.gradeA.toLocaleString("en-US")} of the ${data.openLate.toLocaleString("en-US")} published listings open past 10pm ${data.gradeA === 1 ? "holds" : "hold"} a matched Grade A. ${FOOD_SAFETY_SENTENCE}`,
    },
    {
      question: "What does Grade A mean?",
      answer: gradeAnswer,
      answerNode: (
        <>
          {FOOD_SAFETY_SENTENCE} The letter on each row is the match to{" "}
          <a href={DOHMH_INSPECTION_DATASET_URL} className={linkClass}>NYC DOHMH Open Data dataset 43nn-pn8j</a>.{" "}
          <Link href={gradeHref} className={linkClass}>NYC health grades explained</Link> covers how the city scores A, B, and C.
        </>
      ),
    },
    {
      question: "How can I find healthy food open now?",
      answer: "The open-now filter on search uses the same stored working hours and shows places open at the time you search. This page lists places open past 10pm on at least one day. It does not say which kitchen is open at this minute.",
    },
  ]
  const article = {
    "@context": "https://schema.org",
    ...buildArticleSchema({
      title,
      slug: guide.slug,
      description,
      publishedDate: guide.publishedDate,
      dateModified: guideContentDate(guide),
    }),
  }
  const itemList = data.listed.length > 0
    ? buildHubItemList({
        name: "Grade A restaurants open past 10pm in NYC",
        description: `${data.listed.length} published Grade A restaurants open past 10pm, up to 10 per borough, highest rating first.`,
        siteUrl,
        restaurants: data.listed.map((spot) => ({
          name: spot.name,
          slug: spot.slug,
          rating: spot.rating,
          reviews: spot.reviews,
        })),
      })
    : null

  return (
    <GuideLayout guide={guide}>
      <FAQSchema faqs={faqs.map(({ question, answer }) => ({ question, answer }))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }} />
      {itemList ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
      ) : null}

      <GuideHero
        guide={guide}
        heading={title}
        subtitle={lateNightGuideLede({ openLate: data.openLate, gradeA: data.gradeA })}
        note={asOf}
        afterAnswer={
          <>
            <LateNightBoroughJumps boroughs={data.boroughs} />
            <LateNightQuickPicks data={data} />
          </>
        }
        stats={[
          { stat: data.openLate.toLocaleString("en-US"), label: "Open past 10pm" },
          { stat: data.gradeA.toLocaleString("en-US"), label: "Grade A among them" },
          { stat: "5", label: "Boroughs" },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <LateNightOwnerCta />

        <GuideTOC
          items={[
            { href: "#quick-picks", label: "Quick Grade A picks" },
            { href: "#for-owners", label: "For restaurant owners" },
            { href: "#how-many", label: "How many are open past 10pm" },
            { href: "#by-borough", label: "By borough" },
            { href: "#grade-a", label: "Grade A places" },
            { href: "#what-counts", label: "What time counts" },
            { href: "#faq", label: "Frequently asked questions" },
          ]}
        />

        <section id="how-many" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">How many published listings are open past 10pm?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {countText} {LATE_HOURS_RULE}
          </p>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {asOf} Hours are the working hours stored on the published listing. The grade and inspection date are the matched record from{" "}
            <a href={DOHMH_INSPECTION_DATASET_URL} className={linkClass}>NYC Open Data dataset 43nn-pn8j</a>. {FOOD_SAFETY_SENTENCE}
          </p>
          <GuideOwnerOffers />
        </section>

        <section id="by-borough" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Which borough has the most places open past 10pm?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>{boroughText}</p>
          <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Published listings open past 10pm, by borough</caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th className="px-4 py-3 font-medium">Borough</th>
                  <th className="px-4 py-3 font-medium">Open past 10pm</th>
                  <th className="px-4 py-3 font-medium">Grade A</th>
                </tr>
              </thead>
              <tbody>
                {data.boroughs.map((borough) => (
                  <tr key={borough.borough} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <td className="px-4 py-3">
                      <Link href={borough.href} className={linkClass}>{borough.borough}</Link>
                    </td>
                    <td className="px-4 py-3 tabular">{borough.openLate.toLocaleString("en-US")}</td>
                    <td className="px-4 py-3 tabular">{borough.gradeA.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.unassignedOpenLate > 0 ? (
            <p className="mt-4 text-sm" style={{ color: "var(--color-muted)" }}>
              {countPhrase(data.unassignedOpenLate, "published late listing has", "published late listings have")} no borough on file and {data.unassignedOpenLate === 1 ? "is" : "are"} not in the table.
              {data.unassignedGradeA > 0 ? ` ${countPhrase(data.unassignedGradeA, "of them holds", "of them hold")} Grade A.` : ""}
            </p>
          ) : null}
        </section>

        <section id="grade-a" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Grade A places open past 10pm</h2>
          <p className="dek mt-4">
            Each borough lists up to 10 published restaurants that are open past 10pm and hold Grade A, highest rating first. Closing time is the latest close among the days that qualify. {LATE_HOURS_RULE} {FOOD_SAFETY_SENTENCE}
          </p>
          <div className="mt-10 space-y-12">
            {data.boroughs.map((borough) => (
              <section key={borough.borough} aria-labelledby={boroughAnchor(borough.borough)}>
                <h3 id={boroughAnchor(borough.borough)} className="scroll-mt-24 text-2xl font-bold" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
                  <Link href={borough.href} className="underline-offset-4 hover:underline" style={{ color: "var(--color-jade)" }}>
                    Healthy restaurants in {boroughIn(borough.borough)}
                  </Link>
                </h3>
                <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
                  {countPhrase(borough.openLate, "listing is", "listings are")} open past 10pm. {countPhrase(borough.gradeA, "holds", "hold")} Grade A.
                </p>
                {borough.shown.length === 0 ? (
                  <p className="mt-4 text-base" style={{ color: "var(--color-text)" }}>
                    {borough.openLate === 0
                      ? `No published listing in ${boroughIn(borough.borough)} is open past 10pm.`
                      : `None of the late listings in ${boroughIn(borough.borough)} hold Grade A.`}
                  </p>
                ) : (
                  <>
                    <p className="mt-3 text-sm" style={{ color: "var(--color-muted)" }}>
                      {borough.shown.length === borough.gradeA
                        ? `All ${countPhrase(borough.gradeA, "Grade A restaurant", "Grade A restaurants")} open past 10pm in ${boroughIn(borough.borough)}.`
                        : `Showing ${borough.shown.length} of ${borough.gradeA.toLocaleString("en-US")} Grade A restaurants, highest rating first.`}
                    </p>
                    <div className="mt-3 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                      <table className="w-full text-left text-sm">
                        <caption className="sr-only">Grade A restaurants open past 10pm in {borough.borough}</caption>
                        <thead>
                          <tr style={{ color: "var(--color-muted)" }}>
                            <th className="px-4 py-3 font-medium">Name</th>
                            <th className="px-4 py-3 font-medium">Neighborhood</th>
                            <th className="px-4 py-3 font-medium">Closing time</th>
                            <th className="px-4 py-3 font-medium">Grade</th>
                            <th className="px-4 py-3 font-medium">Inspection date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {borough.shown.map((spot) => (
                            <tr key={spot.slug} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                              <td className="px-4 py-3">
                                <Link href={`/restaurants/${spot.slug}`} className={linkClass}>{spot.name}</Link>
                              </td>
                              <td className="px-4 py-3">{spot.neighborhood ?? "Neighborhood not on file"}</td>
                              <td className="px-4 py-3">
                                {spot.closeLabel}
                                <span className="sr-only">. {spot.closeDetail}</span>
                              </td>
                              <td className="px-4 py-3">A</td>
                              <td className="px-4 py-3">{spot.inspectionDateLabel}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            ))}
          </div>
        </section>

        <section id="what-counts" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">What time counts as open past 10pm?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {hoursAnswer} The morning side of the same directory is{" "}
            <Link href="/guides/healthy-breakfast-nyc" className={linkClass}>healthy breakfast near me</Link>
            : published restaurants open by 8 AM on weekdays. To see what is open at the moment you search, use the open-now filter on{" "}
            <Link href="/search?open=true" className={linkClass}>search</Link>.
          </p>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            Closing time does not change the inspection rules. The citywide Grade A share is in the{" "}
            <Link href="/data/nyc-restaurant-health-grade-report" className={linkClass}>NYC restaurant inspection report</Link>. {FOOD_SAFETY_SENTENCE} {asOf}
          </p>
        </section>

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Frequently asked questions</h2>
          <div className="mt-8 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {faqs.map((faq, index) => (
              <FAQItem
                key={faq.question}
                question={faq.question}
                answer={faq.answerNode ?? faq.answer}
                isLast={index === faqs.length - 1}
              />
            ))}
          </div>
        </section>
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
