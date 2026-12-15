import type { Metadata } from "next"
import Link from "next/link"
import { guideContentDate } from "@/lib/content-date"
import FAQSchema from "@/components/faq-schema"
import FAQItem from "@/components/faq-item"
import { getGuideBySlug } from "@/config/guides"
import GuideLayout from "@/components/guide-layout"
import GuideHero from "@/components/guide-hero"
import GuideTOC from "@/components/guide-toc"
import AboutThisData from "@/components/about-this-data"
import EvidenceFigure from "@/components/evidence-figure"
import { pageMeta } from "@/lib/page-meta"
import { buildArticleSchema, buildHubItemList, DOHMH_INSPECTION_DATASET_URL } from "@/lib/schema"
import { dataAsOfSentence, getSiteStats } from "@/lib/site-stats"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { boroughToSlug } from "@/lib/utils"
import { getProteinGuideData } from "@/lib/cluster-guides-db"
import { countPhrase, PROTEIN_PER_BOROUGH, PROTEIN_RULE, type ProteinGuideData } from "@/lib/cluster-guides"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("high-protein-meals-nyc")!
const NYC_HEALTH_GRADES_URL = "https://www.nyc.gov/site/doh/services/restaurant-grades.page"

export const revalidate = 86400

export const metadata: Metadata = pageMeta({
  path: `/guides/${guide.slug}`,
  title: guide.metaTitle,
  description: guide.description,
  type: "article",
  brand: false,
})

const linkClass = "font-medium text-jade underline underline-offset-2 hover:text-forest"

function boroughIn(borough: string): string {
  return borough === "Bronx" ? "the Bronx" : borough
}

function leadAnswer(data: ProteinGuideData): string {
  if (data.total === 0) {
    return "No published listing with a protein-forward type holds a current NYC DOHMH Grade A right now."
  }
  const busiest = [...data.boroughs].sort((a, b) => b.total - a.total)[0]
  return `${countPhrase(data.total, "published restaurant with a protein-forward menu type holds", "published restaurants with a protein-forward menu type hold")} a current NYC DOHMH Grade A. ${busiest.borough === "Bronx" ? "The Bronx" : busiest.borough} has the most, with ${busiest.total.toLocaleString("en-US")}.`
}

export default async function HighProteinMealsGuide() {
  const [data, siteStats] = await Promise.all([getProteinGuideData(), getSiteStats()])
  const asOf = dataAsOfSentence(siteStats.dataAsOfLabel)
  const lead = leadAnswer(data)
  const topTypes = data.byType.slice(0, 3).map((entry) => `${entry.label.toLowerCase()} (${entry.count.toLocaleString("en-US")})`)

  const faqs = [
    {
      question: "Where can I find high protein meals in NYC?",
      answer: `${lead} The tables on this page list up to ${PROTEIN_PER_BOROUGH} per borough, highest Google rating first. ${asOf}`,
    },
    {
      question: "What counts as a protein-forward restaurant here?",
      answer: `${PROTEIN_RULE} The type comes from the listing, not from a nutrition count, so this page does not give grams of protein for any dish.`,
    },
    {
      question: "Does Grade A mean the food is healthy?",
      answer: `No. ${FOOD_SAFETY_SENTENCE} The letter comes from the restaurant's latest NYC DOHMH inspection, matched from NYC Open Data dataset 43nn-pn8j.`,
    },
    {
      question: "How often does this list change?",
      answer: "The page rebuilds daily from published listings. A restaurant drops off when its current grade is no longer A, when a newer inspection is pending a grade, or when the listing is unpublished.",
    },
  ]

  const article = {
    "@context": "https://schema.org",
    ...buildArticleSchema({
      title: guide.title,
      slug: guide.slug,
      description: guide.description,
      publishedDate: guide.publishedDate,
      dateModified: guideContentDate(guide),
    }),
  }
  const itemList = data.top.length > 0
    ? buildHubItemList({
        name: "Grade A protein-forward restaurants in NYC",
        description: `${data.top.length} published restaurants with a protein-forward menu type and a current NYC DOHMH Grade A, highest Google rating first.`,
        siteUrl,
        restaurants: data.top.map((row) => ({ name: row.name, slug: row.slug, rating: row.rating, reviews: row.reviews })),
      })
    : null

  return (
    <GuideLayout guide={guide}>
      <FAQSchema faqs={faqs} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }} />
      {itemList ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
      ) : null}

      <GuideHero
        guide={guide}
        answerHeading="Where can I find high protein meals in NYC?"
        subtitle={lead}
        note={asOf}
        stats={[
          { stat: data.total.toLocaleString("en-US"), label: "Grade A protein-forward listings" },
          { stat: data.byType.length.toLocaleString("en-US"), label: "Menu types counted" },
          { stat: "5", label: "Boroughs" },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#by-borough", label: "Grade A picks by borough" },
            { href: "#what-counts", label: "What counts as protein-forward" },
            { href: "#sources", label: "Sources" },
            { href: "#faq", label: "Frequently asked questions" },
          ]}
        />

        <section id="by-borough" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Which Grade A restaurants serve protein-forward menus?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            Each borough lists up to {PROTEIN_PER_BOROUGH} published restaurants, highest Google rating first. The grade and inspection date are the current record matched from{" "}
            <a href={DOHMH_INSPECTION_DATASET_URL} className={linkClass} rel="noopener">NYC Open Data dataset 43nn-pn8j</a>. {asOf}
          </p>
          <div className="mt-10 space-y-12">
            {data.boroughs.map((borough) => (
              <section key={borough.borough} aria-labelledby={`protein-${boroughToSlug(borough.borough)}`}>
                <h3 id={`protein-${boroughToSlug(borough.borough)}`} className="text-2xl font-bold" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
                  <Link href={`/nyc/${boroughToSlug(borough.borough)}/healthy-restaurants`} className="underline-offset-4 hover:underline" style={{ color: "var(--color-jade)" }}>
                    Healthy restaurants in {boroughIn(borough.borough)}
                  </Link>
                </h3>
                <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }} data-source={DOHMH_INSPECTION_DATASET_URL}>
                  {borough.total === 0
                    ? `No published protein-forward listing in ${boroughIn(borough.borough)} holds a current Grade A.`
                    : `${countPhrase(borough.total, "listing qualifies", "listings qualify")}. Showing ${borough.shown.length}.`}
                </p>
                {borough.shown.length > 0 ? (
                  <div className="mt-3 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">Grade A protein-forward restaurants in {borough.borough}</caption>
                      <thead>
                        <tr style={{ color: "var(--color-muted)" }}>
                          <th className="px-4 py-3 font-medium">Name</th>
                          <th className="px-4 py-3 font-medium">Neighborhood</th>
                          <th className="px-4 py-3 font-medium">Type</th>
                          <th className="px-4 py-3 font-medium">Grade</th>
                          <th className="px-4 py-3 font-medium">Inspection date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {borough.shown.map((row) => (
                          <tr key={row.slug} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                            <td className="px-4 py-3">
                              <Link href={`/restaurants/${row.slug}`} className={linkClass}>{row.name}</Link>
                            </td>
                            <td className="px-4 py-3">{row.neighborhood ?? "Not on file"}</td>
                            <td className="px-4 py-3">{row.type ?? "Tagged"}</td>
                            <td className="px-4 py-3">A</td>
                            <td className="px-4 py-3">
                              <time dateTime={row.inspectedIso}>{row.inspectedOn}</time>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>
            ))}
          </div>
        </section>

        <section id="what-counts" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">What counts as a protein-forward restaurant?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {PROTEIN_RULE} The type is the category on the listing. It is not a nutrition count, so this page gives no grams of protein for any dish.
          </p>
          {topTypes.length > 0 ? (
            <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }} data-source={DOHMH_INSPECTION_DATASET_URL}>
              The most common types on this list are {topTypes.join(", ")}.
            </p>
          ) : null}
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            For fish and shellfish, the{" "}
            <Link href="/guides/seafood-healthy-restaurants-nyc" className={linkClass}>healthy seafood guide</Link>{" "}
            goes further. Every published listing, protein-forward or not, is on the{" "}
            <Link href="/healthy-restaurants" className={linkClass}>healthy restaurants in NYC</Link>{" "}
            page, and{" "}
            <Link href="/guides/best-healthy-neighborhoods-nyc" className={linkClass}>the best healthy neighborhoods in NYC</Link>{" "}
            compares Grade A shares by neighborhood.
          </p>
        </section>

        <section id="sources" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Where do the grades come from?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            Grades come from the{" "}
            <a href={DOHMH_INSPECTION_DATASET_URL} className={linkClass} rel="noopener">DOHMH New York City Restaurant Inspection Results dataset on NYC Open Data</a>
            . The city explains its letter grades on the{" "}
            <a href={NYC_HEALTH_GRADES_URL} className={linkClass} rel="noopener">NYC Health restaurant grades page</a>. {FOOD_SAFETY_SENTENCE}
          </p>
          <EvidenceFigure
            src="/evidence/nyc-health-abceats-inspections-page-2026-12-15.webp"
            alt="NYC Health Food Establishment Inspections page, with the ABCEats lookup tool and the note that inspections are unannounced and happen at least once a year"
            caption="Our screenshot of the NYC Health Food Establishment Inspections page, which says the Health Department inspects restaurants unannounced at least once a year"
            sourceUrl={NYC_HEALTH_GRADES_URL}
            capturedOn="2026-12-15"
            width={970}
            height={630}
          />
        </section>

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Frequently asked questions</h2>
          <div className="mt-8 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {faqs.map((faq, index) => (
              <FAQItem key={faq.question} question={faq.question} answer={faq.answer} isLast={index === faqs.length - 1} />
            ))}
          </div>
        </section>
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
