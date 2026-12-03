import type { Metadata } from "next"
import Link from "next/link"
import { getCanonicalUrl } from "@/config/seo"
import { pageMeta } from "@/lib/page-meta"
import AboutThisData from "@/components/about-this-data"
import FAQSchema from "@/components/faq-schema"
import { getPublishedDirectoryCounts } from "@/lib/directory-stats"
import { getDirectorySnapshot } from "@/lib/directory-snapshot"
import { dohmhRefreshSentence, DOHMH_REFRESH_CRON, DOHMH_REFRESH_PATH } from "@/lib/dohmh-cadence"
import { HOW_WE_MAKE_MONEY, REFRESH_SCHEDULE } from "@/lib/refresh-schedule"
import { formatLongDate } from "@/lib/inspection-dates"
import { dataAsOfSentence, getSiteStats, type SiteStats } from "@/lib/site-stats"
import { DOHMH_DATASET } from "@/config/data-product"
import { UpdatedWebPage } from "@/components/updated-webpage"
import { OUR_DATA_PAGE_DATE } from "@/lib/visible-dates"

export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const { restaurants } = await getPublishedDirectoryCounts()
  return pageMeta({
    path: "/about/our-data",
    title: "Our Data — NYC Restaurant Health Inspection Grades",
    description: `How Eat Real Food NYC sources, verifies, and scores ${restaurants.toLocaleString()} published restaurants using NYC Health Department data, Google Maps listings, and AI-assisted dietary tagging.`,
  })
}

export default async function OurDataPage() {
  const [snapshot, stats] = await Promise.all([getDirectorySnapshot(), getSiteStats()])
  const newest = snapshot.latestInspectionLabel
  const gradeCopy = `${dohmhRefreshSentence()}${newest ? ` The newest inspection date on a published listing is ${newest}.` : ""} Each listing shows the inspection date on the matched record. New listings are published weekly.`
  const faqs = ourDataFaqs(stats)
  return (
    <div className="min-h-screen pt-16" style={{ backgroundColor: "var(--color-cream)" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Eat Real Food NYC", item: getCanonicalUrl("/") },
              { "@type": "ListItem", position: 2, name: "About", item: getCanonicalUrl("/about") },
              { "@type": "ListItem", position: 3, name: "Our Data & Methodology" },
            ],
          }),
        }}
      />
      {/* Hero */}
      <div className="bg-forest px-6 py-20">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 flex items-center gap-2 text-xs uppercase tracking-widest text-white/50">
            <Link href="/" className="transition-colors hover:text-white">Home</Link>
            <span>/</span>
            <Link href="/about" className="transition-colors hover:text-white">About</Link>
            <span>/</span>
            <span className="text-white/80">Our Data</span>
          </div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-sage">METHODOLOGY</p>
          <h1 className="text-5xl font-bold leading-tight text-white" style={{ fontFamily: "Georgia, serif" }}>
            Our Data &<br />
            <span className="text-sage">Methodology</span>
          </h1>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed text-white/70">
            Every restaurant in our directory is backed by verifiable public data. Inspection grades come from the{" "}
            <a href="https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j" className="underline underline-offset-4">
              DOHMH New York City Restaurant Inspection Results
            </a>
            . Here is exactly where our data comes from, how we process it, and how we calculate our Health Score.
          </p>
          <UpdatedWebPage
            date={new Date(`${OUR_DATA_PAGE_DATE}T00:00:00.000Z`)}
            urlPath="/about/our-data"
            labelStyle={{ color: "rgba(255,255,255,0.7)" }}
          />
          <p className="mt-3 text-sm" style={{ color: "rgba(255,255,255,0.7)" }}>
            Reviewed by <Link href="/about" className="underline underline-offset-4">Snket Desai</Link>.
          </p>
        </div>
      </div>

      {/* Main content */}
      <div className="mx-auto max-w-4xl px-6 py-16">
        <FAQSchema faqs={faqs} />
        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">QUESTIONS</p>
          <div className="space-y-10">
            {faqs.map((faq) => (
              <div key={faq.question}>
                <h2 className="text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>{faq.question}</h2>
                <p className="mt-4 text-lg leading-relaxed text-gray-700">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-16">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Which fields does each source update?
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <caption className="px-4 py-3 text-left text-gray-700">
                Sources used on this page, the fields they supply, and how often those fields are refreshed.
              </caption>
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Fields</th>
                  <th className="px-4 py-3 font-medium">Update cadence</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <a href={DOHMH_DATASET.url} className="font-semibold text-jade underline underline-offset-4">
                      NYC DOHMH dataset {DOHMH_DATASET.id}
                    </a>
                  </td>
                  <td className="px-4 py-3">Inspection grade, score, and inspection date</td>
                  <td className="px-4 py-3">Every day at 7:00 AM ET. Cron {DOHMH_REFRESH_CRON} UTC calls {DOHMH_REFRESH_PATH}.</td>
                </tr>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-3">This directory</td>
                  <td className="px-4 py-3">Published flag and operational status</td>
                  <td className="px-4 py-3">New listings are published weekly. Directory pages cache for 24 hours.</td>
                </tr>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-3">Google Maps</td>
                  <td className="px-4 py-3">Rating, review count, and open or closed status</td>
                  <td className="px-4 py-3">Monthly.</td>
                </tr>
                <tr className="border-t border-gray-100">
                  <td className="px-4 py-3">Editorial review</td>
                  <td className="px-4 py-3">Dietary tags</td>
                  <td className="px-4 py-3">Quarterly, and before a tag is applied.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Data Sources */}
        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">DATA SOURCES</p>
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Where our data comes from
          </h2>
          <AboutThisData variant="full" />
        </section>

        {/* Health Score Formula */}
        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">SCORING SYSTEM</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How we calculate the Health Score
          </h2>
          <p className="mb-8 text-lg leading-relaxed text-gray-700">
            Every restaurant in our directory receives a Health Score from 0 to 100. This score is not a subjective
            editorial rating — it is a weighted composite derived from verifiable data points. Here is the exact formula:
          </p>
          <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <div className="space-y-4">
              {[
                { points: "40", label: "Inspection Grade", detail: "Grade A = 40 pts, Grade B = 25 pts, Grade C = 10 pts, No grade = 0 pts. This is the single most important factor because it reflects the official NYC Health Department assessment of food safety and sanitation." },
                { points: "20", label: "Dietary Diversity", detail: "Up to 20 points based on the number and relevance of dietary tags. Restaurants with verified certifications (halal, kosher) or dedicated dietary options (fully vegan, dedicated gluten-free kitchen) score higher than those with incidental compliance." },
                { points: "10", label: "Hidden Gem Bonus", detail: "10 points awarded to restaurants that qualify as hidden gems. This rewards high-quality restaurants that may not have mass-market visibility but deliver exceptional experiences." },
                { points: "10", label: "User Rating", detail: "Scaled from the Google Maps rating. A 5.0 rating = 10 pts, 4.0 = 6 pts, 3.0 = 2 pts, below 3.0 = 0 pts. Ratings are interpolated linearly within each bracket." },
                { points: "10", label: "Track Record", detail: "Up to 10 points based on the restaurant's inspection history over time. Restaurants that have maintained a Grade A across multiple inspection cycles receive the full 10 points. A single grade drop reduces this proportionally." },
              ].map((item) => (
                <div key={item.label} className="flex gap-4 rounded-xl border border-gray-50 bg-gray-50/50 p-4">
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-forest text-lg font-bold text-white">
                    {item.points}
                  </div>
                  <div>
                    <p className="font-semibold text-forest">{item.label}</p>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-xl bg-forest/5 p-4">
              <p className="text-center text-sm font-semibold text-forest">
                Maximum possible score: 40 + 20 + 10 + 10 + 10 = <span className="text-lg">100 points</span>
              </p>
            </div>
          </div>
        </section>

        {/* Hidden Gem Criteria */}
        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">HIDDEN GEMS</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How we identify hidden gems
          </h2>
          <p className="mb-6 text-lg leading-relaxed text-gray-700">
            Hidden gems are restaurants that deliver outstanding quality but have not yet achieved widespread
            recognition. We identify them algorithmically using three strict criteria — all three must be met:
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { criterion: "Rating of 4.5 or higher", detail: "The restaurant must have a Google Maps rating of at least 4.5 out of 5.0, indicating consistently excellent customer experiences." },
              { criterion: "Fewer than 200 reviews", detail: "The restaurant must have fewer than 200 Google Maps reviews, indicating it has not yet reached mass-market awareness." },
              { criterion: "Currently operational", detail: "The restaurant must be confirmed as currently operating. Closed or temporarily shuttered restaurants are excluded." },
            ].map((item) => (
              <div key={item.criterion} className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-sage/20 text-sm font-bold text-forest">
                  ✓
                </div>
                <h3 className="text-base font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>{item.criterion}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-16" id="refresh-schedule">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">REFRESH SCHEDULE</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Refresh schedule
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm leading-relaxed text-gray-700">
              Last full refresh: {formatLongDate(new Date(`${OUR_DATA_PAGE_DATE}T00:00:00.000Z`))}.
            </p>
            <dl className="mt-4 space-y-3">
              {REFRESH_SCHEDULE.map((row) => (
                <div key={row.item} className="grid gap-1 border-t border-gray-100 pt-3 sm:grid-cols-[14rem_1fr]">
                  <dt className="text-sm font-semibold text-forest">{row.item}</dt>
                  <dd className="text-sm leading-relaxed text-gray-700">{row.cadence}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Data Update Frequency */}
        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">DATA FRESHNESS</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How often we update our data
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="space-y-4">
              {[
                { frequency: "Daily", item: gradeCopy },
                { frequency: "Monthly", item: "Google Maps ratings, review counts, and business status (open or closed) are updated monthly." },
                { frequency: "Quarterly", item: "Dietary tags are reviewed quarterly, and before a tag is applied. A tag is added only when the restaurant identifies with that diet." },
                { frequency: "Corrections", item: "Owner and diner corrections are reviewed and applied within 48 hours to 7 days when the correction checks out." },
              ].map((item) => (
                <div key={item.frequency} className="flex gap-4">
                  <span className="flex-shrink-0 rounded-lg bg-sage/10 px-3 py-1 text-xs font-bold uppercase text-forest">
                    {item.frequency}
                  </span>
                  <p className="text-sm leading-relaxed text-gray-700">{item.item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="rounded-2xl bg-forest p-10 text-center">
          <h2 className="text-2xl font-bold text-white" style={{ fontFamily: "Georgia, serif" }}>
            Found an error in our data?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-base text-white/60">
            Our data is only as good as the sources we pull from and the processes we apply. If you spot an
            inaccuracy — a wrong grade, a missing dietary tag, a closed restaurant still listed — we want to know.
          </p>
          <Link
            href="/contact"
            className="mt-8 inline-block rounded-xl bg-sage px-8 py-4 font-semibold text-white transition-all hover:bg-white hover:text-forest"
          >
            Report a data issue →
          </Link>
        </section>
      </div>
    </div>
  )
}

function ourDataFaqs(stats: SiteStats): Array<{ question: string; answer: string }> {
  const published = stats.publishedListings.toLocaleString("en-US")
  const graded = stats.gradedListings.toLocaleString("en-US")
  const gradeA = stats.gradeAListings.toLocaleString("en-US")
  const asOf = dataAsOfSentence(stats.dataAsOfLabel)
  return [
    {
      question: "Where do the grades come from?",
      answer: `Inspection grades on this site come from the NYC Department of Health and Mental Hygiene restaurant inspection results, NYC Open Data dataset ${DOHMH_DATASET.id}. A published listing shows the grade, score, and inspection date on the matched record. Grade A is fewer than 14 points on the initial inspection or the reinspection. Grade B is 14 to 27 points on a reinspection. Grade C is 28 or more points on a reinspection.`,
    },
    {
      question: "How often is the data refreshed?",
      answer: `${dohmhRefreshSentence()} Directory pages cache for 24 hours. New listings are published weekly. ${asOf}`,
    },
    {
      question: "What's the difference between published and graded restaurants?",
      answer: `A published restaurant is an operational listing a diner can open. A graded restaurant is a published listing whose matched NYC DOHMH grade is A, B, or C. This directory currently has ${published} published listings, ${graded} with an A, B, or C, and ${gradeA} with Grade A. ${asOf} A listing without A, B, or C stays in the published count and is not called graded.`,
    },
    {
      question: "Why might a restaurant show Grade Pending or no grade?",
      answer: "Grade Pending is city code Z or P, and it is not an A, B, or C. A blank letter, or N in the city file, is Not Yet Graded, not a passing grade. Z means the letter for that inspection cycle is not final. P is a Grade Pending card issued on re-opening after a closure.",
    },
    {
      question: "How do you decide a restaurant is healthy/dietary-tagged?",
      answer: "A published listing is an operational restaurant with is_published set. A dietary tag is applied only when the restaurant identifies that way or has substantial dedicated menu coverage. A tag is not a health-inspection grade and not a certification this directory issues. The grade does not add a diet tag.",
    },
    HOW_WE_MAKE_MONEY,
  ]
}
