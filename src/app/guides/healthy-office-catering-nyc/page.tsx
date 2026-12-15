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
import { boroughToSlug, formatDietaryTag, neighborhoodToSlug } from "@/lib/utils"
import { getOfficeCateringData } from "@/lib/cluster-guides-db"
import { countPhrase, OFFICE_DISTRICTS, OFFICE_PER_DISTRICT, type OfficeCateringData } from "@/lib/cluster-guides"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("healthy-office-catering-nyc")!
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

const CATERING_RULE =
  "This directory has no catering flag. A restaurant on these lists may or may not cater, and each one decides for itself."

function leadAnswer(data: OfficeCateringData): string {
  if (data.total === 0) {
    return "None of the eight business districts on this page has a published listing with a current NYC DOHMH Grade A right now."
  }
  const busiest = [...data.districts].sort((a, b) => b.total - a.total)[0]
  return `${countPhrase(data.total, "published restaurant holds", "published restaurants hold")} a current NYC DOHMH Grade A across eight NYC business districts. ${busiest.neighborhood} has the most, with ${busiest.total.toLocaleString("en-US")}.`
}

export default async function HealthyOfficeCateringGuide() {
  const [data, siteStats] = await Promise.all([getOfficeCateringData(), getSiteStats()])
  const asOf = dataAsOfSentence(siteStats.dataAsOfLabel)
  const lead = leadAnswer(data)

  const faqs = [
    {
      question: "Where can I find healthy office catering in NYC?",
      answer: `${lead} Each district below lists up to ${OFFICE_PER_DISTRICT} of them, highest Google rating first. ${asOf}`,
    },
    {
      question: "Do these restaurants cater?",
      answer: `${CATERING_RULE} The catering request form on this site saves your request and may share it with restaurants. No payment is collected there.`,
    },
    {
      question: "How do I plan for mixed diets at work?",
      answer: "Each district shows how many of its Grade A listings carry the vegan, vegetarian, gluten-free, halal, kosher, and dairy-free tags. A tag means the restaurant identifies that way or has substantial dedicated menu coverage. Confirm allergies with the restaurant before you order.",
    },
    {
      question: "Does Grade A mean the food is healthy?",
      answer: `No. ${FOOD_SAFETY_SENTENCE} The letter comes from the restaurant's latest NYC DOHMH inspection, matched from NYC Open Data dataset 43nn-pn8j.`,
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
        name: "Grade A restaurants in NYC business districts",
        description: `${data.top.length} published restaurants with a current NYC DOHMH Grade A in eight NYC business districts, highest Google rating first.`,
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
        answerHeading="Where can I find healthy office catering in NYC?"
        subtitle={lead}
        note={asOf}
        stats={[
          { stat: data.total.toLocaleString("en-US"), label: "Grade A listings in these districts" },
          { stat: OFFICE_DISTRICTS.length.toLocaleString("en-US"), label: "Business districts" },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#by-district", label: "Grade A picks by district" },
            { href: "#how-it-works", label: "How a catering request works" },
            { href: "#sources", label: "Sources" },
            { href: "#for-restaurants", label: "For restaurants" },
            { href: "#faq", label: "Frequently asked questions" },
          ]}
        />

        <section id="by-district" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Which Grade A restaurants are near NYC offices?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            Each district lists up to {OFFICE_PER_DISTRICT} published restaurants with a current Grade A, highest Google rating first. The grade and inspection date are the current record matched from{" "}
            <a href={DOHMH_INSPECTION_DATASET_URL} className={linkClass} rel="noopener">NYC Open Data dataset 43nn-pn8j</a>. {asOf}
          </p>
          <div className="mt-10 space-y-12">
            {data.districts.map((district) => {
              const hubPath = `/nyc/${boroughToSlug(district.borough)}/${neighborhoodToSlug(district.neighborhood)}/healthy-restaurants`
              const tagged = district.dietCounts.filter((entry) => entry.count > 0)
              return (
                <section key={district.neighborhood} aria-labelledby={`office-${neighborhoodToSlug(district.neighborhood)}`}>
                  <h3 id={`office-${neighborhoodToSlug(district.neighborhood)}`} className="text-2xl font-bold" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
                    {district.total > 0 ? (
                      <Link href={hubPath} className="underline-offset-4 hover:underline" style={{ color: "var(--color-jade)" }}>
                        Healthy restaurants in {district.neighborhood}
                      </Link>
                    ) : (
                      <>Healthy restaurants in {district.neighborhood}</>
                    )}
                  </h3>
                  <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }} data-source={DOHMH_INSPECTION_DATASET_URL}>
                    {district.total === 0
                      ? `No published listing in ${district.neighborhood} holds a current Grade A right now.`
                      : `${countPhrase(district.total, "Grade A listing", "Grade A listings")} in ${district.neighborhood}, ${district.borough}.${
                          tagged.length > 0
                            ? ` Tagged: ${tagged.map((entry) => `${formatDietaryTag(entry.tag)} ${entry.count}`).join(", ")}.`
                            : " None carries a vegan, vegetarian, gluten-free, halal, kosher, or dairy-free tag."
                        }`}
                  </p>
                  {district.shown.length > 0 ? (
                    <div className="mt-3 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                      <table className="w-full text-left text-sm">
                        <caption className="sr-only">Grade A restaurants in {district.neighborhood}</caption>
                        <thead>
                          <tr style={{ color: "var(--color-muted)" }}>
                            <th className="px-4 py-3 font-medium">Name</th>
                            <th className="px-4 py-3 font-medium">Type</th>
                            <th className="px-4 py-3 font-medium">Grade</th>
                            <th className="px-4 py-3 font-medium">Inspection date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {district.shown.map((row) => (
                            <tr key={row.slug} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                              <td className="px-4 py-3">
                                <Link href={`/restaurants/${row.slug}`} className={linkClass}>{row.name}</Link>
                              </td>
                              <td className="px-4 py-3">{row.type ?? "Not on file"}</td>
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
              )
            })}
          </div>
          <p className="mt-10 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            For a December event, the{" "}
            <Link href="/catering/holiday-party-catering-nyc" className={linkClass}>holiday party catering page</Link>{" "}
            groups Grade A kitchens by borough. To compare other parts of the city, see{" "}
            <Link href="/guides/best-healthy-neighborhoods-nyc" className={linkClass}>the best healthy neighborhoods in NYC</Link>.
          </p>
        </section>

        <section id="how-it-works" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">How does a catering request work here?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {CATERING_RULE} To ask for office catering, send the date, headcount, neighborhood, and dietary needs through the{" "}
            <Link href="/catering" className={linkClass}>catering request form</Link>. We save the request and may share it with restaurants. No payment is collected there, and no booking is made.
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

        <section id="for-restaurants" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Is your restaurant set up for office catering?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            Restaurant owners can read how partner listings work, including price and terms, on the{" "}
            <Link href="/partner-with-us" className={linkClass}>partner with us</Link>{" "}
            page. A partner listing does not change a restaurant&apos;s grade, dietary tags, or place in these lists.
          </p>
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
