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
  BATH_BEACH_NTA,
  BATH_STREET_LABEL,
  BROOKLYN_HUB,
  CONEY_OUTSIDE_NTA,
  CONEY_STREET_LABEL,
  DERA,
  DERA_SLUG,
  DOHMH_DATASET_ID,
  DOHMH_DATASET_URL,
  DOHMH_FILE_ROWS,
  DOHMH_NEWEST_INSPECTION_LABEL,
  DOHMH_RECORD_DATE,
  DOHMH_RECORD_DATE_LABEL,
  FLATBUSH_HUB,
  FLATBUSH_NTA,
  JACKSON_HEIGHTS_HUB,
  JACKSON_HEIGHTS_NTA,
  NYC_HEALTH_GRADING_URL,
  PAKISTANI_BATH_COUNT,
  PAKISTANI_BOROUGHS,
  PAKISTANI_BOROUGH_ONLY,
  PAKISTANI_BROOKLYN_COUNT,
  PAKISTANI_BROOKLYN_GRADE_A_COUNT,
  PAKISTANI_CONEY_COUNT,
  PAKISTANI_CONEY_IN_FLATBUSH,
  PAKISTANI_DESCRIPTION,
  PAKISTANI_ESTABLISHMENT_COUNT,
  PAKISTANI_EXCEPTIONS,
  PAKISTANI_FAQS,
  PAKISTANI_GRADE_A_COUNT,
  PAKISTANI_INSPECTED_COUNT,
  PAKISTANI_INTRO,
  PAKISTANI_LINKED_COUNT,
  PAKISTANI_NOTABLE_MIN,
  PAKISTANI_NOTABLE_NTAS,
  PAKISTANI_NOT_YET_INSPECTED_COUNT,
  PAKISTANI_PATH,
  PAKISTANI_PLACEHOLDER_ROW_COUNT,
  PAKISTANI_PULLED_ON_LABEL,
  PAKISTANI_QUEENS_COUNT,
  PAKISTANI_ROW_COUNT,
  PAKISTANI_TITLE,
  PAKISTANI_UNMATCHED,
  QUEENS_HUB,
  articleSchema,
  camisUrl,
  faqPageSchema,
  organizationSchema,
  restaurantHref,
} from "@/data/pakistani-restaurants-nyc"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("pakistani-restaurants-nyc")!

export const metadata: Metadata = {
  title: PAKISTANI_TITLE,
  description: PAKISTANI_DESCRIPTION,
  alternates: { canonical: getCanonicalUrl(PAKISTANI_PATH) },
  robots: { index: true, follow: true },
  openGraph: {
    title: PAKISTANI_TITLE,
    description: PAKISTANI_DESCRIPTION,
    type: "article",
    url: `${siteUrl}${PAKISTANI_PATH}`,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: PAKISTANI_TITLE }],
  },
}

function countPhrase(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}

export default function PakistaniRestaurantsNyc() {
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
        subtitle={`${PAKISTANI_BROOKLYN_COUNT.toLocaleString("en-US")} of ${PAKISTANI_ESTABLISHMENT_COUNT.toLocaleString("en-US")} Pakistani restaurants in the NYC inspection file are in Brooklyn. ${PAKISTANI_CONEY_COUNT.toLocaleString("en-US")} are on ${CONEY_STREET_LABEL}. ${PAKISTANI_GRADE_A_COUNT.toLocaleString("en-US")} hold a Grade A. ${JACKSON_HEIGHTS_NTA.name} has ${JACKSON_HEIGHTS_NTA.count.toLocaleString("en-US")}. Each borough table ranks Grade A first, then the lowest score.`}
        stats={[
          { label: "Establishments", stat: PAKISTANI_ESTABLISHMENT_COUNT.toLocaleString("en-US") },
          { label: "Inspected", stat: PAKISTANI_INSPECTED_COUNT.toLocaleString("en-US") },
          { label: "Grade A", stat: PAKISTANI_GRADE_A_COUNT.toLocaleString("en-US") },
          { label: "Record date", stat: DOHMH_RECORD_DATE_LABEL },
        ]}
        note={`Dataset record_date ${DOHMH_RECORD_DATE_LABEL}, stored as ${DOHMH_RECORD_DATE}. Newest inspection_date in the file: ${DOHMH_NEWEST_INSPECTION_LABEL}. Inspected counts skip the January 1, 1900 placeholder. Source: NYC DOHMH Open Data dataset ${DOHMH_DATASET_ID}.`}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#how-many", label: "How many, and how many hold an A" },
            { href: "#neighborhoods", label: "Neighborhoods by NTA" },
            { href: "#dera", label: "Dera in Jackson Heights" },
            ...PAKISTANI_BOROUGHS.map((group) => ({ href: `#${boroughToSlug(group.borough)}`, label: group.borough })),
            { href: "#method", label: "Method and source" },
            { href: "#faq", label: "FAQ" },
          ]}
        />

        <section id="how-many" className="mb-16 scroll-mt-24">
          <h2 className="mb-4 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How many Pakistani restaurants are in the city file?
          </h2>
          <p className="text-lg leading-relaxed text-gray-700">{PAKISTANI_INTRO}</p>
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
            <Link href={QUEENS_HUB} className="font-semibold text-jade hover:text-forest">
              Healthy restaurants in Queens
            </Link>{" "}
            is the borough hub for Dera. The neighborhood page is{" "}
            <Link href={JACKSON_HEIGHTS_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Jackson Heights
            </Link>
            . The same inspection-file method is on{" "}
            <Link href="/guides/turkish-restaurants-nyc" className="font-semibold text-jade hover:text-forest">
              Turkish restaurants NYC
            </Link>
            ,{" "}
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
            {FLATBUSH_NTA.name} ({FLATBUSH_NTA.code}) has {FLATBUSH_NTA.count.toLocaleString("en-US")}.{" "}
            {JACKSON_HEIGHTS_NTA.name} ({JACKSON_HEIGHTS_NTA.code}) and {BATH_BEACH_NTA.name} ({BATH_BEACH_NTA.code}) each
            have {JACKSON_HEIGHTS_NTA.count.toLocaleString("en-US")}. {PAKISTANI_CONEY_COUNT.toLocaleString("en-US")}{" "}
            establishments list the street {CONEY_STREET_LABEL}. {PAKISTANI_CONEY_IN_FLATBUSH.toLocaleString("en-US")} of
            those {PAKISTANI_CONEY_COUNT.toLocaleString("en-US")} are in {FLATBUSH_NTA.name}. The other is in{" "}
            {CONEY_OUTSIDE_NTA.name} ({CONEY_OUTSIDE_NTA.code}). The directory page for Flatbush is{" "}
            <Link href={FLATBUSH_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Flatbush
            </Link>
            . The directory page for Jackson Heights is{" "}
            <Link href={JACKSON_HEIGHTS_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Jackson Heights
            </Link>
            . Rows below are the NTAs with at least {PAKISTANI_NOTABLE_MIN} of these establishments. {FOOD_SAFETY_SENTENCE}
          </p>
          <div className="overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Neighborhood tabulation areas with at least {PAKISTANI_NOTABLE_MIN} establishments whose cuisine
                description is Pakistani, with Grade A counts.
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
                {PAKISTANI_NOTABLE_NTAS.map((row) => (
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

        <section id="dera" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Dera in Jackson Heights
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
            <Link href={`#camis-${DERA.camis}`} className="font-semibold text-jade hover:text-forest">
              {DERA.name}
            </Link>{" "}
            in {DERA.place} scored {DERA.score} on {DERA.inspectionDateLabel}. The letter on that inspection is{" "}
            {DERA.gradeCode}. A score of {DERA.score} is inside the Grade A band. The address on the city record is{" "}
            {DERA.address}. CAMIS {DERA.camis}. The city DBA is {DERA.officialDba}. {DERA.factualLine} Jackson Heights (
            {JACKSON_HEIGHTS_NTA.code}) has {JACKSON_HEIGHTS_NTA.count.toLocaleString("en-US")} of these establishments,
            and {JACKSON_HEIGHTS_NTA.gradeA.toLocaleString("en-US")} hold a Grade A. The December 1, 2026 YouTube Short
            describes that record. A grade is a sanitary score, not a taste score.
          </p>
          <p className="mb-5 text-sm leading-relaxed text-gray-600">
            <a href={camisUrl(DERA.camis)} className="font-semibold text-jade hover:text-forest">
              DOHMH inspection record
            </a>
            {" · "}
            <Link href={restaurantHref(DERA_SLUG)} className="font-semibold text-jade hover:text-forest">
              Dera Restaurant listing
            </Link>
            {" · "}
            <Link href={JACKSON_HEIGHTS_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Jackson Heights
            </Link>
            {" · "}
            <Link href={QUEENS_HUB} className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Queens
            </Link>
          </p>
          <GuideYoutubeShort
            slug={DERA_SLUG}
            restaurantName="Dera Restaurant"
            inspectionDateIso={DERA.inspectionDate ?? ""}
            inspectionDateLabel={DERA.inspectionDateLabel ?? ""}
          />
        </section>

        {PAKISTANI_BOROUGHS.map((group) => (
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
                  {PAKISTANI_CONEY_COUNT.toLocaleString("en-US")} list the street {CONEY_STREET_LABEL}. {FLATBUSH_NTA.name}{" "}
                  ({FLATBUSH_NTA.code}) has {FLATBUSH_NTA.count.toLocaleString("en-US")} of these{" "}
                  {PAKISTANI_BROOKLYN_COUNT.toLocaleString("en-US")}, and {FLATBUSH_NTA.gradeA.toLocaleString("en-US")} of
                  those hold a Grade A. {PAKISTANI_BROOKLYN_GRADE_A_COUNT.toLocaleString("en-US")} of the Brooklyn rows
                  hold a Grade A. {PAKISTANI_BATH_COUNT.toLocaleString("en-US")} list the street {BATH_STREET_LABEL}, and
                  all {PAKISTANI_BATH_COUNT.toLocaleString("en-US")} are in {BATH_BEACH_NTA.name} ({BATH_BEACH_NTA.code}).
                </>
              ) : null}
              {group.borough === "Queens" ? (
                <>
                  {" "}
                  {JACKSON_HEIGHTS_NTA.name} ({JACKSON_HEIGHTS_NTA.code}) has{" "}
                  {JACKSON_HEIGHTS_NTA.count.toLocaleString("en-US")} of these {PAKISTANI_QUEENS_COUNT.toLocaleString("en-US")},
                  and {JACKSON_HEIGHTS_NTA.gradeA.toLocaleString("en-US")} of those hold a Grade A.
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
                  {group.borough} establishments with cuisine description Pakistani, ranked by latest inspection grade,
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
            {PAKISTANI_PULLED_ON_LABEL}, America/New_York. The dataset record_date is {DOHMH_RECORD_DATE_LABEL}, stored as{" "}
            {DOHMH_RECORD_DATE}. The newest inspection_date in the file is {DOHMH_NEWEST_INSPECTION_LABEL}. The file had{" "}
            {DOHMH_FILE_ROWS.toLocaleString("en-US")} rows. The Pakistani extract is {PAKISTANI_ROW_COUNT.toLocaleString("en-US")}{" "}
            rows and {PAKISTANI_ESTABLISHMENT_COUNT.toLocaleString("en-US")} distinct CAMIS values, filtered where
            cuisine_description is Pakistani. Every row in the extract has cuisine description Pakistani.
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            One establishment is one CAMIS. Rows dated before 1901 are the January 1, 1900 placeholder. An establishment
            whose only dates are that placeholder is not yet inspected, and those dates are left out of the inspected
            count. This extract has {PAKISTANI_PLACEHOLDER_ROW_COUNT.toLocaleString("en-US")} placeholder rows.{" "}
            {countPhrase(PAKISTANI_NOT_YET_INSPECTED_COUNT, "establishment is", "establishments are")} in that group.{" "}
            {countPhrase(PAKISTANI_INSPECTED_COUNT, "establishment has", "establishments have")} an inspection date after
            the placeholder. For every inspected establishment, the row in the table is the newest inspection date that
            has a grade code or a score. Violation lines on that date are one inspection. A blank grade beside a letter
            is not a second grade. Z and P are shown as Grade Pending. N and a blank letter are shown as Not Yet Graded.
            A later visit with a score and no letter is not replaced by an older letter. An administrative row with
            neither a grade nor a score is skipped. A pre-permit non-operational inspection and a closure action that is
            still in the active file stay in the count. The Turkish restaurants page keeps every CAMIS in its cuisine
            extract the same way.
          </p>
          {PAKISTANI_EXCEPTIONS.length > 0 ? (
            <ul className="mb-5 list-disc space-y-2 pl-5 text-base leading-relaxed text-gray-700">
              {PAKISTANI_EXCEPTIONS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            Inside each borough, Grade A rows are first, then the lowest score, then the newer inspection date, then
            the name. Place is the published listing neighborhood when a listing is linked. Otherwise it is the 2010
            Neighborhood Tabulation Area name from our neighborhood file, plus the borough.{" "}
            {PAKISTANI_BOROUGH_ONLY.length === 0
              ? "Every row has a neighborhood."
              : PAKISTANI_BOROUGH_ONLY.length === 1
                ? `${PAKISTANI_BOROUGH_ONLY[0].name} has no NTA code on the city record, so the place is the borough only.`
                : `${PAKISTANI_BOROUGH_ONLY.map((row) => row.name).join(", ")} have no NTA code on the city record, so the place is the borough only.`}
          </p>
          <p className="mb-5 text-base leading-relaxed text-gray-700">
            {PAKISTANI_LINKED_COUNT.toLocaleString("en-US")} names link to a published, operational listing. The match was
            checked on {PAKISTANI_PULLED_ON_LABEL}. A name links when the normalized listing name and the building number
            agree with one CAMIS in the same borough. A listing name that adds words after the city DBA can still match.
            A shared phone number does not. Dera Restaurant at 72-09 Broadway is the one published listing at that
            address. The city DBA on that CAMIS is DERA. It is the{" "}
            <Link href={restaurantHref(DERA_SLUG)} className="font-semibold text-jade hover:text-forest">
              Dera Restaurant listing
            </Link>
            . The factual line for a linked name is the directory type, neighborhood, rating, and review count. This
            page does not add dishes, prices, hours, or quotes.
          </p>
          {PAKISTANI_UNMATCHED.length > 0 ? (
            <p className="mb-5 text-base leading-relaxed text-gray-700">
              {PAKISTANI_UNMATCHED.length === 1
                ? "1 published listing with Pakistani in the name or type did not match a city Pakistani CAMIS on name and building number, so it is not in the tables: "
                : `${PAKISTANI_UNMATCHED.length.toLocaleString("en-US")} published listings with Pakistani in the name or type did not match a city Pakistani CAMIS on name and building number, so they are not in the tables: `}
              {PAKISTANI_UNMATCHED.map((listing, index) => (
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
            {PAKISTANI_FAQS.map((faq, index) => (
              <FAQItem
                key={faq.question}
                question={faq.question}
                answer={faq.answer}
                isLast={index === PAKISTANI_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <GuideCTA
          heading="Browse Brooklyn and Jackson Heights"
          body="The tables are every establishment with cuisine description Pakistani in the city inspection file. The directory publishes a subset, and a name is linked only when the listing matched."
          primaryLabel="Healthy restaurants in Brooklyn"
          primaryHref={BROOKLYN_HUB}
          secondaryLabel="Healthy restaurants in Jackson Heights"
          secondaryHref={JACKSON_HEIGHTS_HUB}
        />
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
