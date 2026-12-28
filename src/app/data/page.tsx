import Link from "next/link"
import { prisma } from "@/lib/db"
import { pageMeta } from "@/lib/page-meta"
import { DATA_SAMPLE_LIMIT, dohmhSourceLine, presentSampleFact } from "@/lib/data-sample"
import { loadNewestInspectionAt } from "@/lib/data-sample-query"
import { formatLongDate } from "@/lib/inspection-dates"
import { UpdatedWebPage } from "@/components/updated-webpage"
import { HIGH_SCORE } from "@/lib/compliance-csv"
import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"
import { getPublishedDirectoryCounts } from "@/lib/directory-stats"
import { cityRecordsScreenedPhrase, dataAsOfSentence, getSiteStats } from "@/lib/site-stats"
import { ExplainerAudio } from "@/components/explainer-audio"
import { gradeABoroughPath } from "@/lib/grade-a"
import { DATA_WEEKLY_TITLE, dataWeeklyFaqs } from "@/lib/money-pages"
import BreadcrumbJsonLd from "@/components/breadcrumb-jsonld"
import DataProductCta, { DataEmailContentsCta, DataHeroCta } from "@/components/data-product-cta"
import { emailContentsCopy } from "@/lib/data-email-copy"
import DataSampleForm from "@/components/data-sample-form"
import FAQSchema from "@/components/faq-schema"
import { DATA_PRODUCT, DOHMH_DATASET, NEIGHBORHOOD_INSPECTION_REPORT } from "@/config/data-product"
import { dataHeroCopy } from "@/lib/data-hero"
import { dataPageIndex } from "@/lib/data-pages"
import InlinePartnerPricing from "@/components/inline-partner-pricing"
import InspectionRefreshStamp from "@/components/inspection-refresh-stamp"
import NewlyGradedASection from "@/components/newly-graded-a"

export const revalidate = 86400

const BOROUGHS = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"]

export const metadata = pageMeta({
  path: "/data",
  title: DATA_WEEKLY_TITLE,
  description:
    "A Monday email with two CSVs: NYC inspection leads and new openings. $79 a month or $790 a year. Built from DOHMH dataset 43nn-pn8j.",
})

type SampleRow = {
  label: string
  name: string
  place: string
  grade: string
  score: string
}

export default async function DataProductPage({
  searchParams,
}: {
  searchParams: Promise<{ subscribed?: string; purchased?: string }>
}) {
  const { subscribed, purchased } = await searchParams
  const subscriptionConfirmed = subscribed === "1"
  const reportConfirmed = purchased === "1"
  const [pending, highScore, closed, notInspected, pendingRows, highRows, uninspectedRows, newestInspectionAt, counts, stats] =
    await Promise.all([
    prisma.restaurant.count({ where: { inspection_grade: { in: ["Z", "P"] } } }),
    prisma.restaurant.count({ where: { inspection_score: { gte: HIGH_SCORE } } }),
    prisma.restaurant.count({ where: { NOT: { business_status: "OPERATIONAL" } } }),
    prisma.restaurant.count({
      where: {
        is_published: true,
        inspection_date: null,
        OR: [{ inspection_grade: null }, { inspection_grade: "" }, { inspection_grade: "N" }],
      },
    }),
    prisma.restaurant.findMany({
      where: { is_published: true, inspection_grade: { in: ["Z", "P"] } },
      select: { name: true, borough: true, neighborhood: true, inspection_grade: true, inspection_score: true },
      orderBy: { inspection_score: "desc" },
      take: 3,
    }),
    prisma.restaurant.findMany({
      where: { is_published: true, inspection_score: { gte: HIGH_SCORE } },
      select: { name: true, borough: true, neighborhood: true, inspection_grade: true, inspection_score: true },
      orderBy: { inspection_score: "desc" },
      take: 3,
    }),
    prisma.restaurant.findMany({
      where: {
        is_published: true,
        inspection_date: null,
        OR: [{ inspection_grade: null }, { inspection_grade: "" }, { inspection_grade: "N" }],
      },
      select: { name: true, borough: true, neighborhood: true, inspection_grade: true, inspection_score: true },
      take: 3,
    }),
    loadNewestInspectionAt(),
    getPublishedDirectoryCounts(),
    getSiteStats(),
  ])
  const newestInspectionLabel = newestInspectionAt ? formatLongDate(newestInspectionAt) : null
  const faqs = dataWeeklyFaqs()
  const hero = dataHeroCopy({
    pending,
    highScore,
    closed,
    notInspected,
    rowsAsOfLabel: newestInspectionLabel,
  })
  const dataIntro = dataSectionIntro(stats)
  const emailBlock = emailContentsCopy({ pending, highScore, closed, notInspected, sampleLimit: DATA_SAMPLE_LIMIT })

  const rows: SampleRow[] = [
    ...pendingRows.map((row) => toSample(row, "Grade pending")),
    ...highRows.map((row) => toSample(row, "High score")),
    ...uninspectedRows.map((row) => toSample(row, "Not yet inspected")),
  ]

  return (
    <div style={{ backgroundColor: "var(--color-cream)" }}>
      <BreadcrumbJsonLd items={[{ name: "Data", path: "/data" }]} />
      <FAQSchema faqs={faqs} />
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-3xl px-6 pb-8 pt-8 sm:pb-10 sm:pt-10">
          <p className="eyebrow">{DATA_PRODUCT.name}</p>
          <h1 className="display-2 mt-3">{hero.heading}</h1>
          <p className="dek mt-4">{hero.subhead}</p>
          <InspectionRefreshStamp path="/data" />
          <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            {DATA_PRODUCT.name} emails two CSVs every Monday: inspection leads in one file and new openings in the other. A free {DATA_SAMPLE_LIMIT}-row sample is on this page, with no card.
          </p>
          <DataHeroCta label={hero.ctaLabel} />
          <div className="mt-4 space-y-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            {dataIntro.map((paragraph) => (
              <p key={paragraph.slice(0, 40)}>{paragraph}</p>
            ))}
          </div>
          <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            The dated extracts are the{" "}
            <a href="/data/nyc-clean-kitchen-index" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>NYC Clean Kitchen Index</a>
            , the{" "}
            <a href="/data/nyc-restaurant-health-grade-report" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>Fall 2026 inspection report</a>
            , the{" "}
            <a href="/data/nyc-restaurant-score-13-cliff" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>score 13 cliff</a>
            ,{" "}
            <a href="/data/not-yet-inspected-restaurants-nyc" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>restaurants not yet inspected</a>
            , the{" "}
            <a href="/data/nyc-restaurant-closures" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>NYC restaurant closures</a>
            , the{" "}
            <a href="/data/nyc-restaurant-pest-report" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>NYC Restaurant Pest Report 2026</a>
            , and the{" "}
            <a href="/data/best-rated-restaurants" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>best-rated ranking</a>
            . Each of those pages links back to this section. Look up one restaurant on the{" "}
            <Link href="/nyc/grade-lookup" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              NYC inspection grade lookup
            </Link>
            .
          </p>
          <section
            className="mt-8 border p-5"
            style={{ borderColor: "var(--hairline-strong)", backgroundColor: "#fff" }}
            aria-labelledby="clean-kitchen-index"
          >
            <p className="eyebrow">Quarterly research</p>
            <h2 id="clean-kitchen-index" className="mt-2 text-xl font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
              NYC Clean Kitchen Index
            </h2>
            <p className="mt-2 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
              Consecutive Grade A streaks, critical-violation-free rates by neighborhood and cuisine, and zip code inspection rates. Computed from published listings joined to NYC Open Data 43nn-pn8j. Grade A is a food-safety grade, not a health claim.
            </p>
            <a
              href="/data/nyc-clean-kitchen-index"
              className="mt-4 inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
            >
              Open the NYC Clean Kitchen Index
            </a>
          </section>
          <NewlyGradedASection />
          <ExplainerAudio page="data" transcript={[...dataIntro, "The dated extracts are the NYC Clean Kitchen Index, the Fall 2026 inspection report, the score 13 cliff, restaurants not yet inspected, NYC restaurant closures, the NYC Restaurant Pest Report 2026, and the best-rated ranking. Each of those pages links back to this section."].join("\n\n")} />
          <p className="dek mt-4">
            A Grade Pending sign, a score at the Grade C line, a closure, or a restaurant that has not been inspected yet is the week a vendor can still help. By the time that restaurant is in a directory roundup, the week is gone.
          </p>
          <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            The letters in those files are{" "}
            <Link href="/guides/nyc-health-grades-explained" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              NYC restaurant grades
            </Link>
            : A, B, and C, plus Grade Pending when the letter for the cycle is not final.
          </p>
          <p className="mt-4 text-base leading-relaxed">
            {DATA_PRODUCT.name} is the Monday list of those restaurants. ${DATA_PRODUCT.priceMonthlyUsd} a month or ${DATA_PRODUCT.priceYearlyUsd} a year. Each email has two CSVs: inspection leads (Grade Pending, {HIGH_SCORE} or more violation points, or closed) and published listings not yet inspected.
          </p>
          <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            This database currently has {countLabel(pending, "grade-pending row", "grade-pending rows")}, {countLabel(highScore, "high-score row", "high-score rows")}, and {countLabel(closed, "non-operational row", "non-operational rows")}. Published listings not yet inspected: {countLabel(notInspected, "row", "rows")}. The public directory lists {counts.restaurants.toLocaleString("en-US")} published listings, {counts.gradeA.toLocaleString("en-US")} with Grade A.
            {newestInspectionLabel ? ` Rows as of ${newestInspectionLabel}.` : ""} Source NYC Open Data {DOHMH_DATASET.id}.
          </p>
          {newestInspectionAt ? <UpdatedWebPage date={newestInspectionAt} urlPath="/data" /> : null}
          {subscriptionConfirmed ? (
            <p
              role="status"
              className="mt-6 border px-5 py-4 text-base leading-relaxed"
              style={{ borderColor: "var(--color-jade)", backgroundColor: "#fff", color: "var(--color-forest)" }}
            >
              Thanks. Your subscription is confirmed.
            </p>
          ) : null}
          {reportConfirmed ? (
            <p
              role="status"
              className="mt-6 border px-5 py-4 text-base leading-relaxed"
              style={{ borderColor: "var(--color-jade)", backgroundColor: "#fff", color: "var(--color-forest)" }}
            >
              Thanks. Your neighborhood inspection report is confirmed. We will email the Excel file to the address you used at checkout.
            </p>
          ) : null}
          <DataProductCta />
          <section
            className="mt-8 border p-5"
            style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}
            aria-labelledby="neighborhood-report"
          >
            <p className="eyebrow">One-time report</p>
            <h2 id="neighborhood-report" className="mt-2 text-xl font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
              {NEIGHBORHOOD_INSPECTION_REPORT.name}
            </h2>
            <p className="mt-2 text-3xl font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
              ${NEIGHBORHOOD_INSPECTION_REPORT.priceUsd}
            </p>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
              One Excel file, paid once. This is separate from {DATA_PRODUCT.name} at ${DATA_PRODUCT.priceMonthlyUsd} a month or ${DATA_PRODUCT.priceYearlyUsd} a year.
            </p>
            <a
              href={NEIGHBORHOOD_INSPECTION_REPORT.stripePaymentLink}
              className="mt-4 inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
            >
              Buy the report
            </a>
          </section>
          <InlinePartnerPricing
            showComplianceWeekly
            lead={`${DATA_PRODUCT.name} stays $${DATA_PRODUCT.priceMonthlyUsd} a month or $${DATA_PRODUCT.priceYearlyUsd} a year. Restaurant owners can also buy a labeled Partner placement.`}
          />
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-6 pt-8">
        <div id="free-sample" className="scroll-mt-24">
          <DataSampleForm source="data_page_top" variant="full" idPrefix="data-sample-top" />
        </div>
        <p className="mt-8 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
          See {DATA_SAMPLE_LIMIT} real rows free first, no card needed. If you subscribe, cancel anytime by email to{" "}
          <a
            href={`mailto:${PARTNER_INQUIRY_EMAIL}`}
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            {PARTNER_INQUIRY_EMAIL}
          </a>
          .
        </p>
      </div>
      <article className="mx-auto max-w-3xl px-6 py-12">
        <section aria-labelledby="what-in-email">
          <h2 id="what-in-email" className="h2-serif">Which restaurants are on this week&apos;s list?</h2>
          <p className="dek mt-3">{emailBlock.subhead}</p>
          <div className="mt-4 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            {emailBlock.outcome.map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <section className="border p-5" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
              <h3 className="font-bold" style={{ fontFamily: "var(--font-display)" }}>{emailBlock.leadsTitle}</h3>
              <div className="mt-2 space-y-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
                {emailBlock.leads.map((sentence) => (
                  <p key={sentence}>{sentence}</p>
                ))}
              </div>
            </section>
            <section className="border p-5" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
              <h3 className="font-bold" style={{ fontFamily: "var(--font-display)" }}>{emailBlock.openingsTitle}</h3>
              <div className="mt-2 space-y-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
                {emailBlock.openings.map((sentence) => (
                  <p key={sentence}>{sentence}</p>
                ))}
              </div>
            </section>
          </div>
          <p className="mt-6 text-base leading-relaxed">{emailBlock.cta}</p>
          <DataEmailContentsCta />
        </section>

        <h2 className="h2-serif mt-12">Redacted sample</h2>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
          These rows are from the live directory. The name is reduced to its first letter. Street addresses are omitted.
        </p>
        <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr style={{ color: "var(--color-muted)" }}>
                <th className="px-3 py-2 font-medium">Lead</th>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Place</th>
                <th className="px-3 py-2 font-medium">Grade</th>
                <th className="px-3 py-2 font-medium">Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.label}-${index}`} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                  <td className="px-3 py-2">{row.label}</td>
                  <td className="px-3 py-2">{row.name}</td>
                  <td className="px-3 py-2">{row.place}</td>
                  <td className="px-3 py-2">{row.grade}</td>
                  <td className="px-3 py-2 tabular">{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-8">
          <DataSampleForm source="data_page_bottom" variant="compact" idPrefix="data-sample-bottom" />
        </div>

        <h2 className="h2-serif mt-12">Source</h2>
        <p className="mt-3 text-sm leading-relaxed">
          {dohmhSourceLine(newestInspectionLabel)}{" "}
          <a href={DOHMH_DATASET.url} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC Open Data
          </a>
          . This extract was modified: names are redacted, addresses are removed, rows are filtered to this directory, and Z and P are labeled Grade Pending rather than printed as letters.
        </p>

        <nav aria-label="Data pages" className="mt-12">
          <h2 className="h2-serif">Data pages</h2>
          <ul className="mt-4 space-y-4 text-base leading-relaxed">
            {dataPageIndex().map((page) => (
              <li key={page.href}>
                <Link href={page.href} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                  {page.title}
                </Link>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>{page.summary}</p>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Related directory pages" className="mt-12">
          <h2 className="h2-serif">Related pages</h2>
          <ul className="mt-4 space-y-2 text-base leading-relaxed">
            <li>
              <Link href="/about/our-data" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                How the directory sources inspection data
              </Link>
            </li>
            <li>
              <Link href="/guides/nyc-health-grades-explained" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                how NYC restaurant grades work
              </Link>
            </li>
            <li>
              <Link href="/data/nyc-restaurant-health-grade-report" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                NYC restaurant health grade report
              </Link>
            </li>
            <li>
              <Link href="/data/best-rated-restaurants" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                Best-rated restaurants
              </Link>
            </li>
            {BOROUGHS.map((borough) => (
              <li key={borough}>
                <Link href={gradeABoroughPath(borough)} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                  Grade A restaurants in {borough}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section className="mt-12" aria-labelledby="data-faq">
          <h2 id="data-faq" className="h2-serif">Questions about the email</h2>
          <div className="mt-6 space-y-6">
            {faqs.map((faq) => (
              <div key={faq.question}>
                <h3 className="text-lg font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>{faq.question}</h3>
                <p className="mt-2 text-base leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  )
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}

function dataSectionIntro(stats: Awaited<ReturnType<typeof getSiteStats>>): string[] {
  const opening = "The reports linked from this page are dated extracts of NYC Department of Health and Mental Hygiene inspections, matched to the published directory. The Monday email on this page is a separate product that uses the same inspection file."
  if (stats.source !== "live") {
    return [
      opening,
      "Published-directory counts are not available for this render. Each report below quotes the record date of the extract it was built from.",
    ]
  }
  return [
    opening,
    `The published directory lists ${stats.publishedListings.toLocaleString("en-US")} operational restaurants, ${stats.gradeAListings.toLocaleString("en-US")} of them with a matched Grade A, in ${stats.neighborhoods.toLocaleString("en-US")} neighborhoods. ${cityRecordsScreenedPhrase(stats.restaurantsTracked, stats.publishedListings)}. ${dataAsOfSentence(stats.dataAsOfLabel)} Grade A is a food-safety grade, not a health claim.`,
  ]
}

function toSample(
  row: { name: string; borough: string | null; neighborhood: string | null; inspection_grade: string | null; inspection_score: number | null },
  label: string
): SampleRow {
  const fact = presentSampleFact(row, true)
  return { label, name: fact.name, place: fact.place, grade: fact.grade, score: emptySampleScore(fact.score) }
}

function emptySampleScore(score: string): string {
  return score === "\u2014" ? "None" : score
}
