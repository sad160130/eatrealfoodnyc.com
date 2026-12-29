import type { Metadata } from "next"
import Link from "next/link"
import { OriginalResearch, ResearchDownload, researchJsonLd } from "@/components/original-research"
import { pageMeta } from "@/lib/page-meta"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { loadCleanKitchenIndex } from "@/lib/clean-kitchen-index-load"
import {
  CLEAN_KITCHEN_CSV_PATH,
  CLEAN_KITCHEN_DATASET_ID,
  CLEAN_KITCHEN_DATASET_URL,
  CLEAN_KITCHEN_PATH,
  CLEAN_KITCHEN_TITLE,
  CRITICAL_DEFINITION,
  MIN_SAMPLE,
  STREAK_DEFINITION,
  cleanKitchenAnswer,
  cleanKitchenDescription,
  cleanKitchenFaqs,
  cleanKitchenStamp,
  type CleanKitchenIndex,
  type RateRow,
  type ZipRateRow,
} from "@/lib/clean-kitchen-index"

// Same 24-hour window as both CSV routes and the shared loader cache key.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const index = await loadCleanKitchenIndex()
  return pageMeta({
    path: CLEAN_KITCHEN_PATH,
    title: CLEAN_KITCHEN_TITLE,
    description: cleanKitchenDescription(index),
    type: "article",
    brand: false,
  })
}

const fmt = (value: number) => value.toLocaleString("en-US")

function PlaceLink({ href, label }: { href: string | null; label: string }) {
  if (!href) return label
  return (
    <Link href={href} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
      {label}
    </Link>
  )
}

function RateTable({
  caption,
  rows,
  nameHeader,
}: {
  caption: string
  rows: RateRow[]
  nameHeader: string
}) {
  return (
    <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">{nameHeader}</th>
            <th scope="col" className="px-3 py-2 font-medium">Rate</th>
            <th scope="col" className="px-3 py-2 font-medium">Zero critical</th>
            <th scope="col" className="px-3 py-2 font-medium">Latest inspections</th>
            <th scope="col" className="px-3 py-2 font-medium">Borough</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t" style={{ borderColor: "var(--hairline)" }}>
              <th scope="row" className="px-3 py-2 font-medium">
                <PlaceLink href={row.href} label={row.label} />
              </th>
              <td className="px-3 py-2 tabular">{row.share}%</td>
              <td className="px-3 py-2 tabular">{fmt(row.numerator)}</td>
              <td className="px-3 py-2 tabular">{fmt(row.n)}</td>
              <td className="px-3 py-2">{row.borough ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ZipTable({ caption, rows }: { caption: string; rows: ZipRateRow[] }) {
  return (
    <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">Zip code</th>
            <th scope="col" className="px-3 py-2 font-medium">Rate</th>
            <th scope="col" className="px-3 py-2 font-medium">Count</th>
            <th scope="col" className="px-3 py-2 font-medium">Sample</th>
            <th scope="col" className="px-3 py-2 font-medium">Place</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${caption}-${row.zip}`} className="border-t" style={{ borderColor: "var(--hairline)" }}>
              <th scope="row" className="px-3 py-2 font-medium tabular">
                <PlaceLink href={row.href} label={row.zip} />
              </th>
              <td className="px-3 py-2 tabular">{row.share}%</td>
              <td className="px-3 py-2 tabular">{fmt(row.numerator)}</td>
              <td className="px-3 py-2 tabular">{fmt(row.n)}</td>
              <td className="px-3 py-2">
                {row.neighborhood && row.borough ? `${row.neighborhood}, ${row.borough}` : "NYC"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Unavailable({ index }: { index: CleanKitchenIndex }) {
  return (
    <>
      <p className="text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        {index.unavailableReason} The tables below stay empty until the published directory query succeeds. No placeholder rates are shown.
      </p>
      <p className="mt-4 text-sm" style={{ color: "var(--color-muted)" }}>
        {cleanKitchenStamp(index)} Source: NYC DOHMH dataset {CLEAN_KITCHEN_DATASET_ID}.
      </p>
    </>
  )
}

export default async function CleanKitchenIndexPage() {
  const index = await loadCleanKitchenIndex()
  const answer = cleanKitchenAnswer(index)
  const faqs = cleanKitchenFaqs(index)
  const description = cleanKitchenDescription(index)
  const jsonLd = [
    ...researchJsonLd({
      path: CLEAN_KITCHEN_PATH,
      title: CLEAN_KITCHEN_TITLE,
      description,
      datePublished: index.computedOn,
      dateModified: index.dataAsOf ?? index.computedOn,
      csvPath: CLEAN_KITCHEN_CSV_PATH,
      datasetUrl: CLEAN_KITCHEN_DATASET_URL,
      datasetId: CLEAN_KITCHEN_DATASET_ID,
      includeDatePublished: true,
      spatialCoverage: { "@type": "Place", name: "New York City" },
      temporalCoverage: index.historyOldest && index.historyNewest
        ? `${index.historyOldest}/${index.historyNewest}`
        : undefined,
      variableMeasured: [
        {
          "@type": "PropertyValue",
          name: "Grade A streak length",
          description: STREAK_DEFINITION,
        },
        {
          "@type": "PropertyValue",
          name: "Critical-violation-free rate",
          description: CRITICAL_DEFINITION,
        },
      ],
      distributionName: "NYC Clean Kitchen Index aggregate tables",
    }),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: CLEAN_KITCHEN_TITLE,
      url: `https://www.eatrealfoodnyc.com${CLEAN_KITCHEN_PATH}`,
      dateModified: index.dataAsOf ?? index.computedOn,
      isPartOf: { "@id": "https://www.eatrealfoodnyc.com/#website" },
      about: "NYC DOHMH Grade A streaks, critical-violation-free rates, and zip code inspection rates",
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ]

  return (
    <OriginalResearch
      path={CLEAN_KITCHEN_PATH}
      crumb="Clean Kitchen Index"
      title={CLEAN_KITCHEN_TITLE}
      lead={
        <p className="mt-5 border px-5 py-4 text-base leading-relaxed" style={{ borderColor: "var(--hairline-strong)", backgroundColor: "#fff" }}>
          {answer}
        </p>
      }
      jsonLd={jsonLd}
    >
      {!index.available ? (
        <Unavailable index={index} />
      ) : (
        <>
          <p className="text-sm" style={{ color: "var(--color-muted)" }}>
            {cleanKitchenStamp(index)}
            {" "}NYC Open Data dataset 43nn-pn8j
            {index.historyRecordDate ? `, inspection history record date ${index.historyRecordDate}` : ""}.
            {" "}History source: {index.historySource}.
            {index.historyOldest && index.historyNewest
              ? ` Inspection dates in the joined history run from ${index.historyOldest} through ${index.historyNewest}.`
              : ""}
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [fmt(index.published), "published listings"],
              [fmt(index.streakEligible), "complete histories"],
              [fmt(index.criticalFree), "latest inspections with zero critical violations"],
              [index.letterGraded > 0 ? `${((index.gradeA / index.letterGraded) * 100).toFixed(1)}%` : "None", "letter-graded listings with Grade A"],
            ].map(([value, label]) => (
              <div key={label} className="border px-3 py-3" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                <dt className="text-xs" style={{ color: "var(--color-muted)" }}>{label}</dt>
                <dd className="tabular mt-1 text-2xl font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>{value}</dd>
              </div>
            ))}
          </dl>

          <h2 id="streaks" className="h2-serif mt-12 scroll-mt-24">Grade A streak lengths</h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            {STREAK_DEFINITION} {fmt(index.withHistory)} of {fmt(index.withCamis)} published listings with a CAMIS have inspection history in this render. {fmt(index.streakEligible)} histories are complete enough to score.
          </p>
          <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Distribution of consecutive Grade A streak lengths</caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th scope="col" className="px-3 py-2 font-medium">Streak length</th>
                  <th scope="col" className="px-3 py-2 font-medium">Restaurants</th>
                </tr>
              </thead>
              <tbody>
                {index.streakDistribution.map((row) => (
                  <tr key={row.streak} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <th scope="row" className="px-3 py-2 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <span className="plaque" aria-hidden="true">A</span>
                        {row.streak}
                      </span>
                    </th>
                    <td className="px-3 py-2 tabular">{fmt(row.restaurants)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            Published restaurants with the longest current Grade A streaks
          </h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            Ranked by streak length, then name. Each name links to the directory listing.
          </p>
          <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Published restaurants ranked by consecutive Grade A streak length</caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th scope="col" className="px-3 py-2 font-medium">Restaurant</th>
                  <th scope="col" className="px-3 py-2 font-medium">Streak</th>
                  <th scope="col" className="px-3 py-2 font-medium">Neighborhood</th>
                  <th scope="col" className="px-3 py-2 font-medium">Newest history date</th>
                </tr>
              </thead>
              <tbody>
                {index.topStreakRestaurants.map((row) => (
                  <tr key={row.slug} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <th scope="row" className="px-3 py-2 font-medium">
                      <PlaceLink href={row.href} label={row.name} />
                    </th>
                    <td className="px-3 py-2 tabular">{row.streak}</td>
                    <td className="px-3 py-2">
                      {row.neighborhood ? (
                        <PlaceLink href={row.neighborhoodHref} label={row.neighborhood} />
                      ) : (
                        row.borough ?? ""
                      )}
                    </td>
                    <td className="px-3 py-2 tabular">{row.latestDate ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            Neighborhoods by mean Grade A streak
          </h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            Neighborhoods with at least {MIN_SAMPLE} complete histories. Mean streak is the average consecutive Grade A count.
          </p>
          <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Neighborhoods ranked by mean Grade A streak length</caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th scope="col" className="px-3 py-2 font-medium">Neighborhood</th>
                  <th scope="col" className="px-3 py-2 font-medium">Mean streak</th>
                  <th scope="col" className="px-3 py-2 font-medium">Histories</th>
                  <th scope="col" className="px-3 py-2 font-medium">Streak of 2 or more</th>
                  <th scope="col" className="px-3 py-2 font-medium">Borough</th>
                </tr>
              </thead>
              <tbody>
                {index.streakNeighborhoods.map((row) => (
                  <tr key={`${row.borough}-${row.neighborhood}`} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <th scope="row" className="px-3 py-2 font-medium">
                      <PlaceLink href={row.href} label={row.neighborhood} />
                    </th>
                    <td className="px-3 py-2 tabular">{row.meanStreak}</td>
                    <td className="px-3 py-2 tabular">{fmt(row.n)}</td>
                    <td className="px-3 py-2 tabular">{fmt(row.streakAtLeast2)} ({row.shareAtLeast2}%)</td>
                    <td className="px-3 py-2">{row.borough}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 id="critical" className="h2-serif mt-12 scroll-mt-24">Critical-violation-free rates</h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            {CRITICAL_DEFINITION} Citywide, {fmt(index.criticalFree)} of {fmt(index.criticalKnown)} latest inspections with violation lines recorded zero critical violations. Rows below require n of at least {MIN_SAMPLE}.
          </p>

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            By neighborhood
          </h3>
          <RateTable
            caption="Critical-violation-free rate by neighborhood"
            rows={index.criticalNeighborhoods}
            nameHeader="Neighborhood"
          />

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            By cuisine
          </h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            Cuisine is the directory type field, with a trailing restaurant word removed when present.
          </p>
          <RateTable
            caption="Critical-violation-free rate by cuisine"
            rows={index.criticalCuisines}
            nameHeader="Cuisine"
          />

          <h2 id="zips" className="h2-serif mt-12 scroll-mt-24">NYC zip codes by Grade A rate and critical-violation-free rate</h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
            Zip codes come from the listing address. Grade A rate is the share of letter-graded published listings in that zip whose stored letter is A. Critical-violation-free rate uses the latest inspection definition above. Each ranked zip needs n of at least {MIN_SAMPLE}. The zip links to a neighborhood hub when that hub exists, otherwise to the{" "}
            <Link href="/nyc/grade-lookup" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              NYC inspection grade lookup
            </Link>
            .
          </p>

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            Highest Grade A rate
          </h3>
          <ZipTable caption="Zip codes with the highest Grade A rate" rows={index.zipGradeAHigh} />

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            Lowest Grade A rate
          </h3>
          <ZipTable caption="Zip codes with the lowest Grade A rate" rows={index.zipGradeALow} />

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            Highest critical-violation-free rate
          </h3>
          <ZipTable caption="Zip codes with the highest critical-violation-free rate" rows={index.zipCriticalHigh} />

          <h3 className="mt-8 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            Lowest critical-violation-free rate
          </h3>
          <ZipTable caption="Zip codes with the lowest critical-violation-free rate" rows={index.zipCriticalLow} />
        </>
      )}

      <h2 id="method" className="h2-serif mt-12 scroll-mt-24">Methodology</h2>
      <div className="mt-4 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          Listings come from the live Eat Real Food NYC Postgres table restaurants. A row is included when is_published is true and business_status is OPERATIONAL. Grade A rate uses inspection_grade. Cuisine uses type. Neighborhood uses neighborhood and borough. Zip code is the last five-digit token in address. There is no inspection-history table in Postgres.
        </p>
        <p>
          Inspection history and critical_flag values come from NYC Department of Health and Mental Hygiene dataset{" "}
          <a href={CLEAN_KITCHEN_DATASET_URL} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            {CLEAN_KITCHEN_DATASET_ID}
          </a>
          , joined on inspection_camis. Host kitchen permits are left out of streak and critical tables because the letter belongs to another permit. {STREAK_DEFINITION} {CRITICAL_DEFINITION}
        </p>
        <p>
          NYC Health letter grades are A for 0 to 13 points, B for 14 to 27 on a reinspection, and C for 28 or more. See{" "}
          <a href="https://www.nyc.gov/site/doh/services/restaurant-grades.page" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            NYC Health restaurant grades
          </a>
          {" "}and{" "}
          <a href="https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            letter-grade cutoffs
          </a>
          . {FOOD_SAFETY_SENTENCE}
        </p>
        <p>
          Sample-size floor: neighborhood, cuisine, and zip rows appear only when n is at least {MIN_SAMPLE}. {cleanKitchenStamp(index)}
          {index.dataAsOfLabel ? " That as-of date is the newest inspection_date on a published listing." : ""}
        </p>
      </div>

      <h2 id="faq" className="h2-serif mt-12 scroll-mt-24">Questions</h2>
      <div className="mt-4 space-y-5">
        {faqs.map((faq) => (
          <section key={faq.question}>
            <h3 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display)" }}>{faq.question}</h3>
            <p className="mt-2 text-base leading-relaxed">{faq.answer}</p>
          </section>
        ))}
      </div>

      <p className="mt-8">
        <a
          href={CLEAN_KITCHEN_CSV_PATH}
          className="inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
        >
          Download the aggregate CSV
        </a>
      </p>
      <ResearchDownload
        csvPath={CLEAN_KITCHEN_CSV_PATH}
        datasetId={CLEAN_KITCHEN_DATASET_ID}
        cite={`How to cite: Eat Real Food NYC. NYC Clean Kitchen Index. Computed ${index.computedOn}. Based on NYC Open Data dataset ${CLEAN_KITCHEN_DATASET_ID}. https://www.eatrealfoodnyc.com${CLEAN_KITCHEN_PATH}`}
        afterCsvLink={
          <>
            {" "}
            <a href="/data/nyc-clean-kitchen-index-2026-q4.pdf" className="underline underline-offset-4">
              Download the PDF companion
            </a>
          </>
        }
      />
    </OriginalResearch>
  )
}
