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
  CLINTON_NTA,
  DOHMH_DATASET_ID,
  DOHMH_DATASET_URL,
  DOHMH_FILE_ROWS,
  DOHMH_NEWEST_INSPECTION_LABEL,
  DOHMH_RECORD_DATE,
  DOHMH_RECORD_DATE_LABEL,
  GREAT_KILLS_HUB,
  GREAT_KILLS_NTA,
  NYC_HEALTH_GRADING_URL,
  RIVA,
  RIVA_SLUG,
  SHEEPSHEAD_HUB,
  SHEEPSHEAD_NTA,
  STATEN_ISLAND_HUB,
  TURKISH_BOROUGHS,
  TURKISH_BOROUGH_ONLY,
  TURKISH_BROOKLYN_COUNT,
  TURKISH_BROOKLYN_GRADE_A_COUNT,
  TURKISH_DESCRIPTION,
  TURKISH_ESTABLISHMENT_COUNT,
  TURKISH_EXCEPTIONS,
  TURKISH_FAQS,
  TURKISH_GRADE_A_COUNT,
  TURKISH_GREAT_KILLS_COUNT,
  TURKISH_GREAT_KILLS_GRADE_A_COUNT,
  TURKISH_INSPECTED_COUNT,
  TURKISH_INTRO,
  TURKISH_LINKED_COUNT,
  TURKISH_NOTABLE_MIN,
  TURKISH_NOTABLE_NTAS,
  TURKISH_NOT_YET_INSPECTED_COUNT,
  TURKISH_PATH,
  TURKISH_PLACEHOLDER_ROW_COUNT,
  TURKISH_PULLED_ON_LABEL,
  TURKISH_ROW_COUNT,
  TURKISH_TITLE,
  TURKISH_UNMATCHED,
  articleSchema,
  camisUrl,
  faqPageSchema,
  organizationSchema,
  restaurantHref,
} from "@/data/turkish-restaurants-nyc"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("turkish-restaurants-nyc")!

export const metadata: Metadata = {
  title: TURKISH_TITLE,
  description: TURKISH_DESCRIPTION,
  alternates: { canonical: getCanonicalUrl(TURKISH_PATH) },
  robots: { index: true, follow: true },
  openGraph: {
    title: TURKISH_TITLE,
    description: TURKISH_DESCRIPTION,
    type: "article",
    url: `${siteUrl}${TURKISH_PATH}`,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: TURKISH_TITLE }],
  },
}

function countPhrase(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}

export default function TurkishRestaurantsNyc() {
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
        subtitle={`${TURKISH_BROOKLYN_COUNT.toLocaleString("en-US")} of ${TURKISH_ESTABLISHMENT_COUNT.toLocaleString("en-US")} Turkish restaurants in the NYC inspection file are in Brooklyn. ${TURKISH_GRADE_A_COUNT.toLocaleString("en-US")} hold a Grade A. ${CLINTON_NTA.name} and ${SHEEPSHEAD_NTA.name} each have ${CLINTON_NTA.count.toLocaleString("en-US")}. Each borough table ranks Grade A first, then the lowest score.`}
        stats={[
          { label: "Establishments", stat: TURKISH_ESTABLISHMENT_COUNT.toLocaleString("en-US") },
          { label: "Inspected", stat: TURKISH_INSPECTED_COUNT.toLocaleString("en-US") },
          { label: "Grade A", stat: TURKISH_GRADE_A_COUNT.toLocaleString("en-US") },
          { label: "Record date", stat: DOHMH_RECORD_DATE_LABEL },
        ]}
        note={`Dataset record_date ${DOHMH_RECORD_DATE_LABEL}, stored as ${DOHMH_RECORD_DATE}. Newest inspection_date in the file: ${DOHMH_NEWEST_INSPECTION_LABEL}. Inspected counts skip the January 1, 1900 placeholder. Source: NYC DOHMH Open Data dataset ${DOHMH_DATASET_ID}.`}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#how-many", label: "How many, and how many hold an A" },
            { href: "#neighborhoods", label: "Neighborhoods by NTA" },
            { href: "#riva", label: "Riva in Great Kills" },
            ...TURKISH_BOROUGHS.map((group) => ({ href: `#${boroughToSlug(group.borough)}`, label: group.borough })),
            { href: "#method", label: "Method and source" },
            { href: "#faq", label: "FAQ" },
          ]}
        />

        <section id="how-many" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How many Turkish restaurants are in the city file?
          </h2>
          <p className="text-lg leading-relaxed text-gray-700">{TURKISH_INTRO}</p>
          <p className="mt-6 text-base leading-relaxed text-gray-700">
            Letter grades and scores come from the{" "}
            <a href={DOHMH_DATASET_URL} className="font-semibold text-jade hover:text-forest">
              NYC Department of Health and Mental Hygiene Restaurant Inspection Results
            </a>{" "}
            (dataset {DOHMH_DATASET_ID}). The dataset record_date on this pull is {DOHMH_RECORD_DATE_LABEL}, stored as{" "}
            {DOHMH_RECORD_DATE}. The newest inspection_date in that file is {DOHMH_NEWEST_INSPECTION_LABEL}. The city
            explains the letters on its{" "}
            <a href={NYC_HEALTH_GRADING_URL} className="font-semibold text-jade hover:text-forest">
              letter-grading page
            </a>
            . For the same rules on this site, see{" "}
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
            is the borough with the most of these establishments.{" "}
            <Link href={STATEN_ISLAND_HUB} className="font-semibold text-jade hover:text-forest">
              Healthy restaurants in Staten Island
            </Link>{" "}
            is the borough hub for Riva. The same inspection-file method is on{" "}
            <Link href="/guides/polish-restaurants-nyc" className="font-semibold text-jade hover:text-forest">
              Polish restaurants NYC
            </Link>
            ,{" "}
            <Link href="/guides/peruvian-restaurants-nyc" className="font-semibold text-jade hover:text-forest">
              Peruvian restaurants NYC
            </Link>
            , and{" "}
            <Link href="/guides/ethiopian-restaurants-nyc" className="font-semibold text-jade hover:text-forest">
              Ethiopian restaurants NYC
            </Link>
            .
          </p>
        </section>

        <section id="neighborhoods" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Neighborhoods by NTA
          </h2>
          <p className="mb-8 text-base leading-relaxed text-gray-700">
            Place in the borough tables is the published listing neighborhood when a listing is linked. This table uses
            the 2010 Neighborhood Tabulation Area on the city row. An NTA can be wider than a directory neighborhood.{" "}
            {CLINTON_NTA.name} ({CLINTON_NTA.code}) and {SHEEPSHEAD_NTA.name} ({SHEEPSHEAD_NTA.code}) each have{" "}
            {CLINTON_NTA.count.toLocaleString("en-US")}. {SHEEPSHEAD_NTA.gradeA.toLocaleString("en-US")} of the{" "}
            {SHEEPSHEAD_NTA.count.toLocaleString("en-US")} in {SHEEPSHEAD_NTA.name} hold a Grade A. The directory page
            for that part of Brooklyn is{" "}
            <Link href={SHEEPSHEAD_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Sheepshead Bay
            </Link>
            . Rows below are the NTAs with at least {TURKISH_NOTABLE_MIN} of these establishments. {FOOD_SAFETY_SENTENCE}
          </p>
          <div className="overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Neighborhood tabulation areas with at least {TURKISH_NOTABLE_MIN} establishments whose cuisine
                description is Turkish, with Grade A counts.
              </caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Neighborhood
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    NTA
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Borough
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Establishments
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Grade A
                  </th>
                </tr>
              </thead>
              <tbody>
                {TURKISH_NOTABLE_NTAS.map((row) => (
                  <tr key={row.code} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <th scope="row" className="px-3 py-3 font-semibold text-forest">
                      {row.name}
                    </th>
                    <td className="px-3 py-3 text-gray-700">{row.code}</td>
                    <td className="px-3 py-3 text-gray-700">{row.borough}</td>
                    <td className="px-3 py-3 tabular text-gray-700">{row.count}</td>
                    <td className="px-3 py-3 tabular text-gray-700">{row.gradeA}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="riva" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Riva in Great Kills
          </h2>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            An inspection score is a total of violation points. A score of 0 to 13 is the Grade A band. A score of 13 is
            the last point of the A band. A score of 14 starts the B band. {FOOD_SAFETY_SENTENCE} The letter rules are
            on the{" "}
            <a href={NYC_HEALTH_GRADING_URL} className="font-semibold text-jade hover:text-forest">
              NYC Health letter-grading page
            </a>{" "}
            and in{" "}
            <Link href="/guides/nyc-health-grades-explained" className="font-semibold text-jade hover:text-forest">
              NYC restaurant grades
            </Link>
            .
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            <Link href={`#camis-${RIVA.camis}`} className="font-semibold text-jade hover:text-forest">
              {RIVA.name}
            </Link>{" "}
            in {RIVA.place} scored {RIVA.score} on {RIVA.inspectionDateLabel}. The letter on that inspection is{" "}
            {RIVA.gradeCode}. A score of {RIVA.score} is inside the Grade A band. The address on the city record is{" "}
            {RIVA.address}. CAMIS {RIVA.camis}. The city DBA is {RIVA.officialDba}. {RIVA.factualLine} Great Kills (
            {GREAT_KILLS_NTA.code}) has {TURKISH_GREAT_KILLS_COUNT.toLocaleString("en-US")} of these establishments, and{" "}
            {TURKISH_GREAT_KILLS_GRADE_A_COUNT.toLocaleString("en-US")} hold a Grade A. The November 30, 2026 YouTube
            Short describes that record. A grade is a sanitary score, not a taste score.
          </p>
          <p className="mb-5 text-sm leading-relaxed text-gray-600">
            <a href={camisUrl(RIVA.camis)} className="font-semibold text-jade hover:text-forest">
              DOHMH inspection record
            </a>
            {" · "}
            <Link href={restaurantHref(RIVA_SLUG)} className="font-semibold text-jade hover:text-forest">
              Riva Mediterranean & Turkish Cuisine listing
            </Link>
            {" · "}
            <Link href={GREAT_KILLS_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Great Kills
            </Link>
          </p>
          <GuideYoutubeShort
            slug={RIVA_SLUG}
            restaurantName="Riva Mediterranean & Turkish Cuisine"
            inspectionDateIso={RIVA.inspectionDate ?? ""}
            inspectionDateLabel={RIVA.inspectionDateLabel ?? ""}
          />
        </section>

        {TURKISH_BOROUGHS.map((group) => (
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
                  {SHEEPSHEAD_NTA.name} ({SHEEPSHEAD_NTA.code}) has {SHEEPSHEAD_NTA.count.toLocaleString("en-US")} of
                  these {TURKISH_BROOKLYN_COUNT.toLocaleString("en-US")}, and {SHEEPSHEAD_NTA.gradeA.toLocaleString("en-US")}{" "}
                  of those hold a Grade A. {TURKISH_BROOKLYN_GRADE_A_COUNT.toLocaleString("en-US")} of the Brooklyn rows
                  hold a Grade A.
                </>
              ) : null}
              {group.borough === "Staten Island" ? (
                <>
                  {" "}
                  Great Kills ({GREAT_KILLS_NTA.code}) has {TURKISH_GREAT_KILLS_COUNT.toLocaleString("en-US")}, and{" "}
                  {TURKISH_GREAT_KILLS_GRADE_A_COUNT.toLocaleString("en-US")} of those hold a Grade A.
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
                  {group.borough} establishments with cuisine description Turkish, ranked by latest inspection grade,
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
            {TURKISH_PULLED_ON_LABEL}, America/New_York. The dataset record_date is {DOHMH_RECORD_DATE_LABEL}, stored as{" "}
            {DOHMH_RECORD_DATE}. The newest inspection_date in the file is {DOHMH_NEWEST_INSPECTION_LABEL}. The file had{" "}
            {DOHMH_FILE_ROWS.toLocaleString("en-US")} rows. The Turkish extract is {TURKISH_ROW_COUNT.toLocaleString("en-US")}{" "}
            rows and {TURKISH_ESTABLISHMENT_COUNT.toLocaleString("en-US")} distinct CAMIS values, filtered where
            cuisine_description is Turkish. Every row in the extract has cuisine description Turkish.
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            One establishment is one CAMIS. Rows dated before 1901 are the January 1, 1900 placeholder. An establishment
            whose only dates are that placeholder is not yet inspected, and those dates are left out of the inspected
            count. This extract has {TURKISH_PLACEHOLDER_ROW_COUNT.toLocaleString("en-US")} placeholder rows.{" "}
            {countPhrase(TURKISH_NOT_YET_INSPECTED_COUNT, "establishment is", "establishments are")} in that group.{" "}
            {countPhrase(TURKISH_INSPECTED_COUNT, "establishment has", "establishments have")} an inspection date after
            the placeholder. For every inspected establishment, the row in the table is the newest inspection date that
            has a grade code or a score. Violation lines on that date are one inspection. A blank grade beside a letter
            is not a second grade. Z and P are shown as Grade Pending. N and a blank letter are shown as Not Yet Graded.
            A later visit with a score and no letter is not replaced by an older letter. An administrative row with
            neither a grade nor a score is skipped. A pre-permit non-operational inspection and a closure action that is
            still in the active file stay in the count. The Polish restaurants page keeps every CAMIS in its cuisine
            extract the same way.
          </p>
          {TURKISH_EXCEPTIONS.length > 0 ? (
            <ul className="mb-5 list-disc space-y-2 pl-5 text-base leading-relaxed text-gray-700">
              {TURKISH_EXCEPTIONS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            Inside each borough, Grade A rows are first, then the lowest score, then the newer inspection date, then
            the name. Place is the published listing neighborhood when a listing is linked. Otherwise it is the 2010
            Neighborhood Tabulation Area name from our neighborhood file, plus the borough.{" "}
            {TURKISH_BOROUGH_ONLY.length === 0
              ? "Every row has a neighborhood."
              : TURKISH_BOROUGH_ONLY.length === 1
                ? `${TURKISH_BOROUGH_ONLY[0].name} has no NTA code on the city record, so the place is the borough only.`
                : `${TURKISH_BOROUGH_ONLY.map((row) => row.name).join(", ")} have no NTA code on the city record, so the place is the borough only.`}
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            {TURKISH_LINKED_COUNT.toLocaleString("en-US")} names link to a published, operational listing. The match was
            checked on {TURKISH_PULLED_ON_LABEL}. A name links when the normalized listing name and the building number
            agree with one CAMIS in the same borough. A listing name that adds words after the city DBA can still match.
            A shared phone number does not. Riva Mediterranean & Turkish Cuisine at 4318 Amboy Road is the one published
            listing at that address. The city DBA on that CAMIS is RIVA CAFE NYC. It is the{" "}
            <Link href={restaurantHref(RIVA_SLUG)} className="font-semibold text-jade hover:text-forest">
              Riva Mediterranean & Turkish Cuisine listing
            </Link>
            . The factual line for a linked name is the directory type, neighborhood, rating, and review count. This
            page does not add dishes, prices, hours, or quotes.
          </p>
          {TURKISH_UNMATCHED.length > 0 ? (
            <p className="mb-5 text-base leading-relaxed text-gray-700">
              {TURKISH_UNMATCHED.length === 1
                ? "1 published listing with Turkish in the name or type did not match a city Turkish CAMIS on name and building number, so it is not in the tables: "
                : `${TURKISH_UNMATCHED.length.toLocaleString("en-US")} published listings with Turkish in the name or type did not match a city Turkish CAMIS on name and building number, so they are not in the tables: `}
              {TURKISH_UNMATCHED.map((listing, index) => (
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
            . Letter cutoffs are on the{" "}
            <a href={NYC_HEALTH_GRADING_URL} className="font-semibold text-jade hover:text-forest">
              NYC Health letter-grading page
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
            {TURKISH_FAQS.map((faq, index) => (
              <FAQItem
                key={faq.question}
                question={faq.question}
                answer={faq.answer}
                isLast={index === TURKISH_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <GuideCTA
          heading="Browse Brooklyn and Staten Island"
          body="The tables are every establishment with cuisine description Turkish in the city inspection file. The directory publishes a subset, and a name is linked only when the listing matched."
          primaryLabel="Healthy restaurants in Brooklyn"
          primaryHref={BROOKLYN_HUB}
          secondaryLabel="Healthy restaurants in Staten Island"
          secondaryHref={STATEN_ISLAND_HUB}
        />
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
