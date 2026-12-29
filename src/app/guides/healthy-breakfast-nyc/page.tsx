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
import GuideReportNote from "@/components/guide-report-note"
import { BREAKFAST_NEIGHBORHOOD_TABLE_LIMIT, getBreakfastGuideData, type BreakfastBorough, type BreakfastGuideData, type BreakfastNeighborhood } from "@/lib/breakfast-guide"
import { breakfastSnippetPlaces } from "@/lib/breakfast-hours"
import { pageMeta } from "@/lib/page-meta"
import { breakfastGuideDescription, breakfastGuideTitle } from "@/lib/seo-titles"
import { buildArticleSchema, buildHubItemList } from "@/lib/schema"
import { presentGrade } from "@/lib/grade-display"
import { boroughToSlug, neighborhoodToSlug } from "@/lib/utils"
import { getBuiltNeighborhoodHubs, hubKey } from "@/lib/neighborhood-hubs"
import { formatLongDate } from "@/lib/inspection-dates"
import { ClaimListingCta } from "@/components/product-ctas"
import { displayListingName } from "@/lib/listing-display-name"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import { getProductionSiteStats, getSiteStats } from "@/lib/site-stats"
import { frozenCtrOutputPath } from "@/lib/frozen-ctr-pages"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("healthy-breakfast-nyc")!
const DOHMH_DATASET_URL = "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"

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

function nearMeLede(data: BreakfastGuideData): string {
  const open = `${countPhrase(data.gradeA, "Grade A restaurant in NYC opens", "Grade A restaurants in NYC open")} by 8 AM on weekdays, out of ${countPhrase(data.earlyOpeners, "published listing", "published listings")} open that early.`
  const places = breakfastSnippetPlaces(data)
  const borough = places.boroughName && places.boroughGradeA != null && places.boroughEarly != null
    ? `${places.boroughName} has the most: ${places.boroughGradeA.toLocaleString("en-US")} Grade A, out of ${places.boroughEarly.toLocaleString("en-US")} open by 8 AM.`
    : mostBoroughAnswer(data.boroughs)
  const neighborhoodWhere = places.neighborhoodName && places.neighborhoodBorough
    ? `${places.neighborhoodName} in ${boroughIn(places.neighborhoodBorough)}`
    : places.neighborhoodName
  const neighborhood = neighborhoodWhere && places.neighborhoodGradeA != null && places.neighborhoodEarly != null
    ? `${neighborhoodWhere} has the most of any neighborhood: ${places.neighborhoodGradeA.toLocaleString("en-US")} Grade A, out of ${places.neighborhoodEarly.toLocaleString("en-US")} open by 8 AM.`
    : topNeighborhoodAnswer(data.neighborhoods)
  const dated = data.newestInspectionLabel
    ? `Newest inspection on file: ${data.newestInspectionLabel}.`
    : "No inspection date is stored for these listings."
  return `${open} ${borough} ${neighborhood} ${dated}`
}

/** Same calendar day as JSON-LD dateModified and the sitemap lastmod. */
function visibleUpdatedNote(): string {
  const day = guideContentDate(guide)
  return `Updated ${formatLongDate(new Date(`${day}T00:00:00Z`))}.`
}

function mostBoroughAnswer(boroughs: BreakfastBorough[]): string {
  const max = boroughs.reduce((highest, borough) => Math.max(highest, borough.gradeA), 0)
  if (max === 0) {
    return "No borough has a published Grade A restaurant that opens by 8 AM on weekdays."
  }
  const leaders = boroughs.filter((borough) => borough.gradeA === max)
  if (leaders.length === 1) {
    const leader = leaders[0]
    return `${boroughSubject(leader.borough)} has the most: ${countPhrase(leader.gradeA, "Grade A restaurant", "Grade A restaurants")} open by 8 AM on weekdays, out of ${countPhrase(leader.earlyOpeners, "early opener", "early openers")} there.`
  }
  return `${joinNames(leaders.map((borough) => boroughSubject(borough.borough)))} are tied for the most, with ${countPhrase(max, "Grade A restaurant", "Grade A restaurants")} that open by 8 AM on weekdays.`
}

function neighborhoodPlace(row: BreakfastNeighborhood): string {
  return `${row.neighborhood} in ${boroughIn(row.borough)}`
}

function topNeighborhoodAnswer(rows: BreakfastNeighborhood[]): string {
  const graded = rows.filter((row) => row.gradeA > 0)
  if (graded.length === 0) {
    return "No neighborhood has a published Grade A restaurant that opens by 8 AM on weekdays."
  }
  const max = graded[0].gradeA
  const leaders = graded.filter((row) => row.gradeA === max)
  if (leaders.length === 1) {
    const leader = leaders[0]
    return `${neighborhoodPlace(leader)} has the most: ${countPhrase(leader.gradeA, "Grade A restaurant", "Grade A restaurants")} open by 8 AM on weekdays, out of ${countPhrase(leader.earlyOpeners, "early opener", "early openers")} there.`
  }
  const named = leaders.slice(0, 3).map(neighborhoodPlace)
  const extra = leaders.length - named.length
  const who = extra > 0 ? `${joinNames(named)}, and ${countPhrase(extra, "other neighborhood", "other neighborhoods")}` : joinNames(named)
  return `${who} are tied for the most, with ${countPhrase(max, "Grade A restaurant", "Grade A restaurants")} that open by 8 AM on weekdays.`
}

function neighborhoodHubHref(borough: string, neighborhood: string, hubs: Set<string>): string | null {
  if (!hubs.has(hubKey(borough, neighborhood))) return null
  return `/nyc/${boroughToSlug(borough)}/${neighborhoodToSlug(neighborhood)}/healthy-restaurants`
}

function newestStat(date: Date | null): { stat: string; label: string } {
  if (!date) return { stat: "None", label: "Newest inspection" }
  return {
    stat: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date),
    label: `Newest inspection, ${date.getUTCFullYear()}`,
  }
}

function breakfastMetaDescription(data: BreakfastGuideData): string {
  const places = breakfastSnippetPlaces(data)
  return breakfastGuideDescription({
    earlyOpeners: data.earlyOpeners,
    gradeA: data.gradeA,
    boroughName: places.boroughName,
    boroughGradeA: places.boroughGradeA,
    neighborhoodName: places.neighborhoodName,
    neighborhoodGradeA: places.neighborhoodGradeA,
    updatedLabel: visibleUpdatedNote(),
  })
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await getBreakfastGuideData()
  return pageMeta({
    path: `/guides/${guide.slug}`,
    title: breakfastGuideTitle(data.gradeA),
    description: breakfastMetaDescription(data),
    type: "article",
    brand: false,
  })
}

const linkClass = "font-medium text-jade underline underline-offset-2 hover:text-forest"

function BreakfastBoroughPicker({ boroughs }: { boroughs: BreakfastBorough[] }) {
  const links = boroughs.slice(0, 5)
  if (links.length < 3) return null
  return (
    <nav className="mb-12" aria-label="Grade A restaurants open by 8 AM, by borough">
      <h2 className="h2-serif">Grade A open by 8 AM, by borough</h2>
      <ul className="mt-4 flex flex-col gap-2">
        {links.map((borough) => (
          <li key={borough.borough}>
            <Link href={borough.href} className={linkClass}>
              {borough.borough === "Bronx" ? "The Bronx" : borough.borough}
              {": "}
              {borough.gradeA.toLocaleString("en-US")} Grade A open by 8 AM
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default async function HealthyBreakfastGuide() {
  const frozen = frozenCtrOutputPath("/guides/healthy-breakfast-nyc")
  const [data, hubs, nameCounts, siteStats] = await Promise.all([
    getBreakfastGuideData(),
    getBuiltNeighborhoodHubs(),
    getSharedDisplayNameCounts(),
    frozen ? getProductionSiteStats() : getSiteStats(),
  ])
  const spotName = (spot: { name: string; address: string | null }) => displayListingName(spot.name, spot.address, nameCounts)
  const description = breakfastMetaDescription(data)
  const gradedNeighborhoods = data.neighborhoods.filter((row) => row.gradeA > 0)
  const neighborhoodRows = gradedNeighborhoods.slice(0, BREAKFAST_NEIGHBORHOOD_TABLE_LIMIT)
  const gradeExplanation = presentGrade("A").explanation
  const gradeHref = "/guides/nyc-health-grades-explained"
  const nearMeAnswer = `${guide.title} means a published restaurant open by 8 AM on weekdays. ${countPhrase(data.gradeA, "published restaurant holds", "published restaurants hold")} a Grade A letter from NYC DOHMH Open Data, dataset 43nn-pn8j. ${mostBoroughAnswer(data.boroughs)} ${topNeighborhoodAnswer(data.neighborhoods)} Open by 8 AM is the hours stored on the listing, not a field in the inspection file.`
  const bestAnswer = `This page does not rank taste. It lists ${countPhrase(data.gradeA, "published restaurant", "published restaurants")} open by 8 AM on weekdays that hold Grade A in NYC DOHMH dataset 43nn-pn8j. Each borough shows up to 10 of them. Whole-foods, vegan, vegetarian, gluten-free, and dairy-free tags come first, then rating. Hours are the hours stored on the listing.`
  const faqs: Array<{ question: string; answer: string; answerNode?: ReactNode }> = [
    {
      question: "Where can I find a healthy breakfast near me in NYC?",
      answer: nearMeAnswer,
      answerNode: (
        <>
          {guide.title} means a published restaurant open by 8 AM on weekdays. {countPhrase(data.gradeA, "published restaurant holds", "published restaurants hold")} a Grade A letter from{" "}
          <a href={DOHMH_DATASET_URL} className={linkClass}>NYC DOHMH Open Data, dataset 43nn-pn8j</a>. {mostBoroughAnswer(data.boroughs)} {topNeighborhoodAnswer(data.neighborhoods)} Open by 8 AM is the hours stored on the listing, not a field in the inspection file.
        </>
      ),
    },
    {
      question: "What are the best healthy breakfast restaurants in NYC?",
      answer: bestAnswer,
    },
    {
      question: "How many NYC restaurants open by 8 AM hold Grade A?",
      answer: `${countPhrase(data.gradeA, "published restaurant opens", "published restaurants open")} by 8 AM on weekdays and ${data.gradeA === 1 ? "holds" : "hold"} Grade A. ${countPhrase(data.earlyOpeners, "published listing opens", "published listings open")} that early in total.`,
    },
    {
      question: "Which borough has the most Grade A restaurants open by 8 AM?",
      answer: mostBoroughAnswer(data.boroughs),
    },
    {
      question: "Which neighborhoods have the most Grade A restaurants open by 8 AM?",
      answer: topNeighborhoodAnswer(data.neighborhoods),
    },
    {
      question: "What does Grade A mean?",
      answer: `${gradeExplanation} NYC health grades explained (${siteUrl}${gradeHref}) covers how the city scores A, B, and C.`,
      answerNode: (
        <>
          {gradeExplanation}{" "}
          <Link href={gradeHref} className={linkClass}>
            NYC health grades explained
          </Link>{" "}
          covers how the city scores A, B, and C.
        </>
      ),
    },
  ]
  const inspection = newestStat(data.newestInspection)
  const article = {
    "@context": "https://schema.org",
    ...buildArticleSchema({
      title: guide.title,
      slug: guide.slug,
      description,
      publishedDate: guide.publishedDate,
      dateModified: guideContentDate(guide),
    }),
  }
  const itemList = data.listed.length > 0
    ? buildHubItemList({
        name: "Grade A restaurants open by 8 AM in NYC",
        description: `${data.listed.length} published Grade A restaurants that open by 8 AM on weekdays, up to 10 per borough.`,
        siteUrl,
        restaurants: data.listed.map((spot) => ({
          name: spotName(spot),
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
        heading={guide.title}
        ledeStyle="answer"
        subtitle={nearMeLede(data)}
        note={visibleUpdatedNote()}
        jumps={[
          { href: "#which-borough", label: "By borough: open by 8 AM and Grade A" },
          { href: "#by-neighborhood", label: "By neighborhood: Grade A open by 8 AM" },
        ]}
        stats={[
          { stat: data.earlyOpeners.toLocaleString("en-US"), label: "Open by 8 AM on weekdays" },
          { stat: data.gradeA.toLocaleString("en-US"), label: "Grade A among them" },
          inspection,
          { stat: "5", label: "Boroughs" },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <BreakfastBoroughPicker boroughs={data.boroughs} />
        <GuideTOC
          items={[
            { href: "#which-borough", label: "By borough: open by 8 AM and Grade A" },
            { href: "#by-neighborhood", label: "By neighborhood: Grade A open by 8 AM" },
            { href: "#by-borough", label: "Grade A restaurants by borough" },
            { href: "#what-to-look-for", label: "What to look for" },
            { href: "#faq", label: "Frequently asked questions" },
          ]}
        />

        <section id="how-many-grade-a" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">How many NYC restaurants open by 8 AM hold Grade A?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {countPhrase(data.gradeA, "published restaurant opens", "published restaurants open")} by 8 AM on weekdays and {data.gradeA === 1 ? "holds" : "hold"} Grade A. {countPhrase(data.earlyOpeners, "published listing opens", "published listings open")} that early in total.
          </p>
        </section>
        <section id="which-borough" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Which borough has the most Grade A restaurants open by 8 AM?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>{mostBoroughAnswer(data.boroughs)}</p>
          <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Grade A restaurants open by 8 AM on weekdays, by borough</caption>
              <thead>
                <tr style={{ color: "var(--color-muted)" }}>
                  <th className="px-4 py-3 font-medium">Borough</th>
                  <th className="px-4 py-3 font-medium">Open by 8 AM</th>
                  <th className="px-4 py-3 font-medium">Grade A</th>
                </tr>
              </thead>
              <tbody>
                {data.boroughs.map((borough) => (
                  <tr key={borough.borough} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <td className="px-4 py-3">
                      <Link href={borough.href} className={linkClass}>{borough.borough}</Link>
                    </td>
                    <td className="px-4 py-3 tabular">{borough.earlyOpeners.toLocaleString("en-US")}</td>
                    <td className="px-4 py-3 tabular">{borough.gradeA.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section id="by-neighborhood" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Grade A places open by 8 AM, by neighborhood</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {topNeighborhoodAnswer(data.neighborhoods)} The counts are the same published restaurants as the borough table: open by 8 AM on every weekday, with a Grade A letter from{" "}
            <a href={DOHMH_DATASET_URL} className={linkClass}>NYC DOHMH Open Data dataset 43nn-pn8j</a>. Hours are the hours stored on the listing.
          </p>
          {neighborhoodRows.length === 0 ? (
            <p className="mt-4 text-base" style={{ color: "var(--color-text)" }}>
              No published Grade A restaurant with a neighborhood on file is open by 8 AM on weekdays.
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm" style={{ color: "var(--color-muted)" }}>
                {neighborhoodRows.length === gradedNeighborhoods.length
                  ? `All ${countPhrase(neighborhoodRows.length, "neighborhood", "neighborhoods")} with at least one Grade A restaurant open by 8 AM on weekdays.`
                  : `Showing ${neighborhoodRows.length} of ${gradedNeighborhoods.length.toLocaleString("en-US")} neighborhoods with at least one Grade A restaurant open by 8 AM on weekdays.`}
              </p>
              <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Top neighborhoods by Grade A restaurants open by 8 AM on weekdays</caption>
                  <thead>
                    <tr style={{ color: "var(--color-muted)" }}>
                      <th className="px-4 py-3 font-medium">Neighborhood</th>
                      <th className="px-4 py-3 font-medium">Borough</th>
                      <th className="px-4 py-3 font-medium">Open by 8 AM</th>
                      <th className="px-4 py-3 font-medium">Grade A</th>
                    </tr>
                  </thead>
                  <tbody>
                    {neighborhoodRows.map((row) => {
                      const href = neighborhoodHubHref(row.borough, row.neighborhood, hubs)
                      return (
                        <tr key={`${row.borough}-${row.neighborhood}`} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                          <td className="px-4 py-3">
                            {href ? <Link href={href} className={linkClass}>{row.neighborhood}</Link> : row.neighborhood}
                          </td>
                          <td className="px-4 py-3">
                            <Link href={`/nyc/${boroughToSlug(row.borough)}/healthy-restaurants`} className={linkClass}>{row.borough}</Link>
                          </td>
                          <td className="px-4 py-3 tabular">{row.earlyOpeners.toLocaleString("en-US")}</td>
                          <td className="px-4 py-3 tabular">{row.gradeA.toLocaleString("en-US")}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {data.gradeAWithoutNeighborhood > 0 ? (
            <p className="mt-4 text-sm" style={{ color: "var(--color-muted)" }}>
              {countPhrase(data.gradeAWithoutNeighborhood, "Grade A early opener has", "Grade A early openers have")} a borough and no neighborhood on file, so {data.gradeAWithoutNeighborhood === 1 ? "it is" : "they are"} in the borough table and not in a neighborhood row.
            </p>
          ) : null}
        </section>
        <section id="what-counts" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">What time counts as open for breakfast?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            Open by 8:00 AM means the stored hours cover 8:00 AM on Monday, Tuesday, Wednesday, Thursday, and Friday. A restaurant that opens at 6:00 AM and closes at 7:00 AM is not included. Open 24 hours is included.
          </p>
        </section>
        <section id="what-grade-a-means" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">What does Grade A mean on a breakfast listing?</h2>
          <p className="mt-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            {gradeExplanation}{" "}
            <Link href={gradeHref} className={linkClass}>NYC health grades explained</Link> covers how the city scores A, B, and C. The letter on each listing is the match to{" "}
            <a href={DOHMH_DATASET_URL} className={linkClass}>NYC DOHMH Open Data dataset 43nn-pn8j</a>.
          </p>
        </section>

        <section id="by-borough" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">Grade A breakfast spots by borough</h2>
          <p className="dek mt-4">
            Counts include every published operational restaurant that is open by 8:00 AM every weekday. Open 24 hours counts. A missing weekday does not. Each borough then lists up to 10 Grade A restaurants from that count.{" "}
            <Link href="/healthy-restaurants/whole-foods" className={linkClass}>Whole-foods</Link>,{" "}
            <Link href="/healthy-restaurants/vegan" className={linkClass}>vegan</Link>,{" "}
            <Link href="/healthy-restaurants/vegetarian" className={linkClass}>vegetarian</Link>,{" "}
            <Link href="/healthy-restaurants/gluten-free" className={linkClass}>gluten-free</Link>, and{" "}
            <Link href="/healthy-restaurants/dairy-free" className={linkClass}>dairy-free</Link>{" "}
            tags come first, then rating. The hours, grade, score, and inspection date are the values stored on the listing.
          </p>

          <div className="mt-10 space-y-12">
            {data.boroughs.map((borough) => (
              <section key={borough.borough} aria-labelledby={`breakfast-${boroughToSlug(borough.borough)}`}>
                <h3 id={`breakfast-${boroughToSlug(borough.borough)}`} className="text-2xl font-bold" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
                  <Link href={borough.href} className="underline-offset-4 hover:underline" style={{ color: "var(--color-jade)" }}>
                    Healthy restaurants in {boroughIn(borough.borough)}
                  </Link>
                </h3>
                <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
                  {countPhrase(borough.earlyOpeners, "listing opens", "listings open")} by 8 AM on weekdays. {countPhrase(borough.gradeA, "holds", "hold")} Grade A.
                </p>
                {borough.shown.length === 0 ? (
                  <p className="mt-4 text-base" style={{ color: "var(--color-text)" }}>
                    {borough.earlyOpeners === 0
                      ? `No published listing in ${boroughIn(borough.borough)} is open by 8 AM on weekdays.`
                      : `None of the early openers in ${boroughIn(borough.borough)} hold Grade A.`}
                  </p>
                ) : (
                  <>
                    <p className="mt-3 text-sm" style={{ color: "var(--color-muted)" }}>
                      {borough.shown.length === borough.gradeA
                        ? `All ${countPhrase(borough.gradeA, "Grade A restaurant", "Grade A restaurants")} open by 8 AM on weekdays in ${boroughIn(borough.borough)}.`
                        : `Showing ${borough.shown.length} of ${borough.gradeA.toLocaleString("en-US")} Grade A restaurants. Tags come first, then rating.`}
                    </p>
                    <ul className="mt-3 divide-y" style={{ borderColor: "var(--hairline)" }}>
                      {borough.shown.map((spot) => (
                        <li key={spot.slug} className="flex gap-3 border-b py-4" style={{ borderColor: "var(--hairline)" }}>
                          <span className="plaque shrink-0" data-grade="A" aria-label="NYC Department of Health inspection grade A">
                            <span aria-hidden="true">A</span>
                          </span>
                          <div className="min-w-0">
                            <Link href={`/restaurants/${spot.slug}`} className="font-semibold underline-offset-4 hover:underline" style={{ color: "var(--color-jade)" }}>
                              {spotName(spot)}
                            </Link>
                            <p className="mt-1 text-sm" style={{ color: "var(--color-text)" }} title={spot.weekdayOpenDetail}>
                              {spot.neighborhood ?? "Neighborhood not on file"}
                              {" · "}
                              {spot.weekdayOpenLabel === "Open 24 hours" ? "Open 24 hours" : `Weekdays ${spot.weekdayOpenLabel}`}
                            </p>
                            <p className="mt-1 text-sm tabular" style={{ color: "var(--color-muted)" }}>
                              Grade A
                              {" · "}
                              {spot.inspectionScore != null ? `Score ${spot.inspectionScore}` : "Score not on file"}
                              {" · "}
                              Inspected {spot.inspectionDateLabel}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            ))}
          </div>
          {data.unassignedEarlyOpeners > 0 ? (
            <p className="mt-8 text-sm" style={{ color: "var(--color-muted)" }}>
              {countPhrase(data.unassignedEarlyOpeners, "published early opener has", "published early openers have")} no borough on file and {data.unassignedEarlyOpeners === 1 ? "is" : "are"} not listed under a borough.
              {data.unassignedGradeA > 0 ? ` ${countPhrase(data.unassignedGradeA, "of them holds", "of them hold")} Grade A.` : ""}
            </p>
          ) : null}
        </section>

        <section id="what-to-look-for" className="mb-16 scroll-mt-24">
          <h2 className="h2-serif">What to look for</h2>
          <div className="mt-4 space-y-4 text-lg leading-relaxed" style={{ color: "var(--color-text)" }}>
            <p>
              Open by 8:00 AM means the stored hours cover 8:00 AM on Monday, Tuesday, Wednesday, Thursday, and Friday. A restaurant that opens at 6:00 AM and closes at 7:00 AM is not included. Open 24 hours is included.
            </p>
            <p>
              {gradeExplanation} The score and date on each row are the NYC Health Department record matched to that listing.{" "}
              <Link href={gradeHref} className={linkClass}>NYC health grades explained</Link> is the longer account of how A, B, and C are scored.
            </p>
            <p>
              A dietary tag is on a listing only when the restaurant identifies that way or has substantial menu coverage. A restaurant without a tag is not labeled healthy by inference.
            </p>
            <p>
              Bagel shops are counted on their own page. See{" "}
              <Link href="/guides/best-bagels-nyc" className={linkClass}>best bagels in NYC</Link>
              , ranked by the latest inspection grade for city cuisine Bagels/Pretzels or a name containing bagel.
            </p>
          </div>
        </section>

        <GuideReportNote recordDate={siteStats.dataAsOfLabel}>
          An early opening time is not an inspection result. The share of letter-graded restaurants that hold an A is in the
        </GuideReportNote>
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

        <p className="text-lg" style={{ color: "var(--color-text)" }}>
          <ClaimListingCta source="breakfast_guide">
            Own a Grade A breakfast spot? Claim your free listing
          </ClaimListingCta>
        </p>
      </div>
      <AboutThisData variant="guide" productionCounts={frozen} />
    </GuideLayout>
  )
}
