import type { Metadata } from "next"
import { guideContentDate } from "@/lib/content-date"
import Link from "next/link"
import FAQItem from "@/components/faq-item"
import { getCanonicalUrl } from "@/config/seo"
import { getGuideBySlug } from "@/config/guides"
import GuideLayout from "@/components/guide-layout"
import GuideHero from "@/components/guide-hero"
import GuideTOC from "@/components/guide-toc"
import GuideCTA from "@/components/guide-cta"
import AboutThisData from "@/components/about-this-data"
import GuideYoutubeShort from "@/components/guide-youtube-short"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { boroughToSlug } from "@/lib/utils"
import {
  BROOKLYN_HUB,
  DOHMH_DATASET_ID,
  DOHMH_DATASET_URL,
  DOHMH_FILE_ROWS,
  DOHMH_NEWEST_INSPECTION_LABEL,
  DOHMH_RECORD_DATE,
  DOHMH_RECORD_DATE_LABEL,
  GREENPOINT_HUB,
  POLISH_BOROUGHS,
  POLISH_BOROUGH_ONLY,
  POLISH_DESCRIPTION,
  POLISH_ESTABLISHMENT_COUNT,
  POLISH_EXCEPTIONS,
  POLISH_FAQS,
  POLISH_GRADE_A_COUNT,
  POLISH_GREENPOINT_COUNT,
  POLISH_GREENPOINT_GRADE_A_COUNT,
  POLISH_INSPECTED_COUNT,
  POLISH_INTRO,
  POLISH_LINKED_COUNT,
  POLISH_NOT_YET_INSPECTED_COUNT,
  POLISH_PATH,
  POLISH_PLACEHOLDER_ROW_COUNT,
  POLISH_PULLED_ON_LABEL,
  POLISH_ROW_COUNT,
  POLISH_TITLE,
  POLISH_UNMATCHED,
  RETRO,
  RETRO_SLUG,
  articleSchema,
  camisUrl,
  faqPageSchema,
  organizationSchema,
  restaurantHref,
} from "@/data/polish-restaurants-nyc"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("polish-restaurants-nyc")!

export const metadata: Metadata = {
  title: POLISH_TITLE,
  description: POLISH_DESCRIPTION,
  alternates: { canonical: getCanonicalUrl(POLISH_PATH) },
  robots: { index: true, follow: true },
  openGraph: {
    title: POLISH_TITLE,
    description: POLISH_DESCRIPTION,
    type: "article",
    url: `${siteUrl}${POLISH_PATH}`,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: POLISH_TITLE }],
  },
}

function countPhrase(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}

export default function PolishRestaurantsNyc() {
  return (
    <GuideLayout guide={guide}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([articleSchema(siteUrl, guideContentDate(guide)), faqPageSchema(), organizationSchema(siteUrl)]),
        }}
      />

      <GuideHero
        guide={guide}
        subtitle={`${POLISH_GREENPOINT_COUNT.toLocaleString("en-US")} of ${POLISH_ESTABLISHMENT_COUNT.toLocaleString("en-US")} Polish restaurants in the NYC inspection file are in Greenpoint. ${POLISH_GRADE_A_COUNT.toLocaleString("en-US")} hold a Grade A. Each borough table ranks Grade A first, then the lowest score.`}
        stats={[
          { label: "Establishments", stat: POLISH_ESTABLISHMENT_COUNT.toLocaleString("en-US") },
          { label: "Inspected", stat: POLISH_INSPECTED_COUNT.toLocaleString("en-US") },
          { label: "Grade A", stat: POLISH_GRADE_A_COUNT.toLocaleString("en-US") },
          { label: "Record date", stat: DOHMH_RECORD_DATE_LABEL },
        ]}
        note={`Dataset record_date ${DOHMH_RECORD_DATE_LABEL}, stored as ${DOHMH_RECORD_DATE}. Newest inspection_date in the file: ${DOHMH_NEWEST_INSPECTION_LABEL}. Inspected counts skip the January 1, 1900 placeholder. Source: NYC DOHMH Open Data dataset ${DOHMH_DATASET_ID}.`}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#how-many", label: "How many, and how many hold an A" },
            { href: "#retro-polish", label: "Retro Polish in Greenpoint" },
            ...POLISH_BOROUGHS.map((group) => ({ href: `#${boroughToSlug(group.borough)}`, label: group.borough })),
            { href: "#method", label: "Method and source" },
            { href: "#faq", label: "FAQ" },
          ]}
        />

        <section id="how-many" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How many Polish restaurants are in the city file?
          </h2>
          <p className="text-lg leading-relaxed text-gray-700">{POLISH_INTRO}</p>
          <p className="mt-6 text-base leading-relaxed text-gray-700">
            Letter grades and scores come from the{" "}
            <a href={DOHMH_DATASET_URL} className="font-semibold text-jade hover:text-forest">
              NYC Department of Health and Mental Hygiene Restaurant Inspection Results
            </a>{" "}
            (dataset {DOHMH_DATASET_ID}). The dataset record_date on this pull is {DOHMH_RECORD_DATE_LABEL}, stored as{" "}
            {DOHMH_RECORD_DATE}. The newest inspection_date in that file is {DOHMH_NEWEST_INSPECTION_LABEL}. For the
            rules behind A, B, C, and Grade Pending, see{" "}
            <Link href="/guides/nyc-health-grades-explained" className="font-semibold text-jade hover:text-forest">
              NYC restaurant grades
            </Link>
            . The citywide count of scores 12, 13, and 14 is in{" "}
            <Link href="/data/nyc-restaurant-score-13-cliff" className="font-semibold text-jade hover:text-forest">
              the score 13 cliff
            </Link>
            . Borough rates are in the{" "}
            <Link href="/data/nyc-restaurant-health-grade-report" className="font-semibold text-jade hover:text-forest">
              NYC restaurant health grade report
            </Link>
            .{" "}
            <Link href={BROOKLYN_HUB} className="font-semibold text-jade hover:text-forest">
              Healthy restaurants in Brooklyn
            </Link>{" "}
            is the borough hub. The neighborhood page is{" "}
            <Link href={GREENPOINT_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Greenpoint
            </Link>
            . The same inspection-file method is on{" "}
            <Link href="/guides/peruvian-restaurants-nyc" className="font-semibold text-jade hover:text-forest">
              Peruvian restaurants NYC
            </Link>{" "}
            and{" "}
            <Link href="/guides/ethiopian-restaurants-nyc" className="font-semibold text-jade hover:text-forest">
              Ethiopian restaurants NYC
            </Link>
            .
          </p>
        </section>

        <section id="retro-polish" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Retro Polish in Greenpoint
          </h2>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            An inspection score is a total of violation points. A score of 0 to 13 is the Grade A band. A score of 13 is
            the last point of the A band. A score of 14 starts the B band. {FOOD_SAFETY_SENTENCE} The letter rules are
            in{" "}
            <Link href="/guides/nyc-health-grades-explained" className="font-semibold text-jade hover:text-forest">
              NYC restaurant grades
            </Link>
            .
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            <Link href={`#camis-${RETRO.camis}`} className="font-semibold text-jade hover:text-forest">
              {RETRO.name}
            </Link>{" "}
            in {RETRO.place} scored {RETRO.score} on {RETRO.inspectionDateLabel}. The letter on that inspection is{" "}
            {RETRO.gradeCode}. The address on the city record is {RETRO.address}. CAMIS {RETRO.camis}. {RETRO.factualLine}{" "}
            The November 29, 2026 YouTube Short describes that record. A grade is a sanitary score, not a taste score.
          </p>
          <p className="mb-5 text-sm leading-relaxed text-gray-600">
            <a href={camisUrl(RETRO.camis)} className="font-semibold text-jade hover:text-forest">
              DOHMH inspection record
            </a>
            {" · "}
            <Link href={restaurantHref(RETRO_SLUG)} className="font-semibold text-jade hover:text-forest">
              Retro Polish Restaurant and Wine Bar listing
            </Link>
            {" · "}
            <Link href={GREENPOINT_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Greenpoint
            </Link>
          </p>
          <GuideYoutubeShort
            slug={RETRO_SLUG}
            restaurantName="Retro Polish Restaurant and Wine Bar"
            inspectionDateIso={RETRO.inspectionDate ?? ""}
            inspectionDateLabel={RETRO.inspectionDateLabel ?? ""}
          />
        </section>

        {POLISH_BOROUGHS.map((group) => (
          <section key={group.borough} id={boroughToSlug(group.borough)} className="mb-16 scroll-mt-24">
            <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
              {group.borough}
            </h2>
            <p className="mb-8 text-base leading-relaxed text-gray-700">
              {group.borough} has {group.restaurants.length.toLocaleString("en-US")} of these establishments.{" "}
              {group.gradeA.toLocaleString("en-US")} hold a Grade A. {group.inspected.toLocaleString("en-US")} have an
              inspection date after the January 1, 1900 placeholder. Within {group.borough}, Grade A is first, then the
              lowest score, then the newer inspection date.
              {group.borough === "Brooklyn" ? (
                <>
                  {" "}
                  {POLISH_GREENPOINT_COUNT.toLocaleString("en-US")} of these {group.restaurants.length.toLocaleString("en-US")} are
                  in Greenpoint, and {POLISH_GREENPOINT_GRADE_A_COUNT.toLocaleString("en-US")} of those hold a Grade A.
                </>
              ) : null}{" "}
              {FOOD_SAFETY_SENTENCE} Browse{" "}
              <Link href={group.href} className="font-semibold text-jade hover:text-forest">
                healthy restaurants in {group.borough === "Bronx" ? "the Bronx" : group.borough}
              </Link>
              .
            </p>
            <div className="overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  {group.borough} establishments with cuisine description Polish, ranked by latest inspection grade,
                  then lowest score.
                </caption>
                <thead>
                  <tr style={{ color: "var(--color-muted)" }}>
                    <th scope="col" className="px-3 py-2 font-medium">
                      #
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Name
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Neighborhood
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Grade
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Score
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Inspected
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {group.restaurants.map((row) => (
                    <tr key={row.camis} id={`camis-${row.camis}`} className="border-t scroll-mt-24" style={{ borderColor: "var(--hairline)" }}>
                      <td className="px-3 py-3 tabular text-gray-700">{row.rank}</td>
                      <th scope="row" className="px-3 py-3 font-semibold text-forest">
                        {row.slug ? (
                          <Link href={restaurantHref(row.slug)} className="hover:text-jade">
                            {row.name}
                          </Link>
                        ) : (
                          row.name
                        )}
                      </th>
                      <td className="px-3 py-3 text-gray-700">{row.neighborhood ?? "None"}</td>
                      <td className="px-3 py-3 text-gray-700">{row.gradeLabel}</td>
                      <td className="px-3 py-3 tabular text-gray-700">{row.score == null ? "None" : row.score}</td>
                      <td className="px-3 py-3 text-gray-700">
                        {row.inspectionDate && row.inspectionDateLabel ? (
                          <time dateTime={row.inspectionDate}>{row.inspectionDateLabel}</time>
                        ) : (
                          "None"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <section id="method" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Method and source
          </h2>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            Source file: NYC DOHMH Restaurant Inspection Results, Socrata id {DOHMH_DATASET_ID}. Pulled{" "}
            {POLISH_PULLED_ON_LABEL}, America/New_York. The dataset record_date is {DOHMH_RECORD_DATE_LABEL}, stored as{" "}
            {DOHMH_RECORD_DATE}. The newest inspection_date in the file is {DOHMH_NEWEST_INSPECTION_LABEL}. The file had{" "}
            {DOHMH_FILE_ROWS.toLocaleString("en-US")} rows. The Polish extract is {POLISH_ROW_COUNT.toLocaleString("en-US")}{" "}
            rows and {POLISH_ESTABLISHMENT_COUNT.toLocaleString("en-US")} distinct CAMIS values, filtered where
            cuisine_description contains Polish. Every row in the extract has cuisine description Polish.
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            One establishment is one CAMIS. Rows dated before 1901 are the January 1, 1900 placeholder. An establishment
            whose only dates are that placeholder is not yet inspected, and those dates are left out of the inspected
            count. This extract has {POLISH_PLACEHOLDER_ROW_COUNT.toLocaleString("en-US")} placeholder rows.{" "}
            {countPhrase(POLISH_NOT_YET_INSPECTED_COUNT, "establishment is", "establishments are")} in that group.{" "}
            {countPhrase(POLISH_INSPECTED_COUNT, "establishment has", "establishments have")} an inspection date after
            the placeholder. For every inspected establishment, the row in the table is the newest inspection date that
            has a grade code or a score. Violation lines on that date are one inspection. A blank grade beside a letter
            is not a second grade. Z and P are shown as Grade Pending. N and a blank letter are shown as Not Yet Graded.
            A later visit with a score and no letter is not replaced by an older letter. An administrative row with
            neither a grade nor a score is skipped.
          </p>
          {POLISH_EXCEPTIONS.length > 0 ? (
            <ul className="mb-5 list-disc space-y-2 pl-5 text-base leading-relaxed text-gray-700">
              {POLISH_EXCEPTIONS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            Inside each borough, Grade A rows are first, then the lowest score, then the newer inspection date, then
            the name. Place is the published listing neighborhood when a listing is linked. Otherwise it is the 2010
            Neighborhood Tabulation Area name from our neighborhood file, plus the borough.{" "}
            {POLISH_BOROUGH_ONLY.length === 0
              ? "Every row has a neighborhood."
              : POLISH_BOROUGH_ONLY.length === 1
                ? `${POLISH_BOROUGH_ONLY[0].name} has no NTA code on the city record, so the place is the borough only.`
                : `${POLISH_BOROUGH_ONLY.map((row) => row.name).join(", ")} have no NTA code on the city record, so the place is the borough only.`}
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            {POLISH_LINKED_COUNT.toLocaleString("en-US")} names link to a published, operational listing that matched
            that CAMIS on normalized name and building number in the same borough. The match was checked on{" "}
            {POLISH_PULLED_ON_LABEL}. A listing name that adds words after the city DBA can still match. A shared phone
            number does not. Retro Polish Restaurant and Wine Bar at 853 Manhattan Avenue is the{" "}
            <Link href={restaurantHref(RETRO_SLUG)} className="font-semibold text-jade hover:text-forest">
              Retro Polish Restaurant and Wine Bar listing
            </Link>
            . The factual line for a linked name is the directory type, neighborhood, rating, and review count. This
            page does not add dishes, prices, hours, or quotes.
          </p>
          {POLISH_UNMATCHED.length > 0 ? (
            <p className="mb-5 text-base leading-relaxed text-gray-700">
              {POLISH_UNMATCHED.length === 1
                ? "1 published listing with Polish in the name or type did not match a city Polish CAMIS on name and building number, so it is not in the tables: "
                : `${POLISH_UNMATCHED.length.toLocaleString("en-US")} published listings with Polish in the name or type did not match a city Polish CAMIS on name and building number, so they are not in the tables: `}
              {POLISH_UNMATCHED.map((listing, index) => (
                <span key={listing.slug}>
                  {index > 0 ? ", " : ""}
                  <Link href={restaurantHref(listing.slug)} className="font-semibold text-jade hover:text-forest">
                    {listing.name}
                  </Link>
                </span>
              ))}
              .
            </p>
          ) : null}
          <p className="text-base leading-relaxed text-gray-700">
            The city file is public at the{" "}
            <a href={DOHMH_DATASET_URL} className="font-semibold text-jade hover:text-forest">
              NYC Open Data dataset {DOHMH_DATASET_ID}
            </a>
            . Method notes for the directory are on{" "}
            <Link href="/about/our-data" className="font-semibold text-jade hover:text-forest">
              About our data
            </Link>
            .
          </p>
        </section>

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Frequently asked questions
          </h2>
          <div className="space-y-0 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {POLISH_FAQS.map((faq, index) => (
              <FAQItem
                key={faq.question}
                question={faq.question}
                answer={faq.answer}
                isLast={index === POLISH_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <GuideCTA
          heading="Browse Brooklyn and Greenpoint"
          body="The tables are every establishment with cuisine description Polish in the city inspection file. The directory publishes a subset, and a name is linked only when the listing matched."
          primaryLabel="Healthy restaurants in Brooklyn"
          primaryHref={BROOKLYN_HUB}
          secondaryLabel="Healthy restaurants in Greenpoint"
          secondaryHref={GREENPOINT_HUB}
        />
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
