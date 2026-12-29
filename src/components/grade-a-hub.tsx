import Link from "next/link"
import { notFound } from "next/navigation"
import { prisma } from "@/lib/db"
import { pageMeta } from "@/lib/page-meta"
import { gradeAHubTitle, gradeAPageDescription, gradeAPagedTitle, shortGradeMonth } from "@/lib/seo-titles"
import { buildHubItemList, dohmhInspectionDataset } from "@/lib/schema"
import { withPartnerStatus } from "@/lib/partner-status-db"
import RestaurantCard from "@/components/restaurant-card"
import { withUsablePhoto } from "@/lib/photo-url"
import FAQSection from "@/components/faq-section"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import AboutThisData from "@/components/about-this-data"
import {
  GRADE_A_MIN,
  GRADE_A_PAGE_SIZE,
  countGradeA,
  gradeABoroughCounts,
  gradeABoroughPath,
  gradeACityPath,
  gradeANeighborhoodPath,
  gradeAPageCount,
  latestGradeAMonth,
} from "@/lib/grade-a"
import { currentGradeAWhere } from "@/lib/current-grade-a-query"
import { currentInspectionStatus, displayedGradeCode } from "@/lib/current-inspection-status"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { boroughToSlug, neighborhoodToSlug, spokenBorough } from "@/lib/utils"
import { displayListingName } from "@/lib/listing-display-name"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import { HubRecord } from "@/components/hub-record"
import { neighborhoodGradeAPageUpdated } from "@/lib/grade-a-freshness"
import { hubStamp } from "@/lib/hub-record"
import {
  gradeAAnswerText,
  gradeACountSentences,
  gradeAListAnswerParts,
  gradeAListQuestion,
  gradeAPlaceGeography,
  type GradeAFaqListing,
} from "@/lib/grade-a-faq"
import { GradeAListAnswer } from "@/components/grade-a-list-answer"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { dataAsOfSentence, getSiteStats } from "@/lib/site-stats"
import { ExplainerAudio } from "@/components/explainer-audio"
import WeeklyGradeAPicks from "@/components/weekly-grade-a-picks"
import PilotGradeALinks from "@/components/pilot-grade-a-links"
import {
  WilliamsburgCityFile,
  williamsburgCityFileFaqListings,
  williamsburgCityFileFaqs,
} from "@/components/williamsburg-city-file"
import UpperEastSideGradeAAnswer, {
  isUpperEastSideGradeAScope,
  upperEastSideGradeAFaqs,
} from "@/components/upper-east-side-grade-a"
import InspectionRefreshStamp from "@/components/inspection-refresh-stamp"
import NewlyGradedASection from "@/components/newly-graded-a"
import NeighborhoodGradeAShort from "@/components/neighborhood-grade-a-short"
import GradeACuisineLinks from "@/components/grade-a-cuisine-links"

export interface GradeAScope {
  boroughName?: string
  neighborhoodName?: string
  page: number
}

function placeLabel(scope: GradeAScope) {
  if (scope.neighborhoodName) return scope.neighborhoodName
  if (scope.boroughName) return spokenBorough(scope.boroughName)
  return "New York City"
}

function mergeFaqs<T extends { question: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set<string>()
  const merged: T[] = []
  for (const faq of base) {
    const override = extra.find((item) => item.question === faq.question)
    const chosen = override ?? faq
    if (seen.has(chosen.question)) continue
    seen.add(chosen.question)
    merged.push(chosen)
  }
  for (const faq of extra) {
    if (seen.has(faq.question)) continue
    seen.add(faq.question)
    merged.push(faq)
  }
  return merged
}

function pathFor(scope: GradeAScope, page = scope.page) {
  if (scope.boroughName && scope.neighborhoodName) {
    return gradeANeighborhoodPath(scope.boroughName, scope.neighborhoodName, page)
  }
  if (scope.boroughName) return gradeABoroughPath(scope.boroughName, page)
  return gradeACityPath(page)
}

export async function gradeAMetadata(scope: GradeAScope) {
  const [total, latestMonthLabel] = await Promise.all([
    countGradeA({
      borough: scope.boroughName,
      neighborhood: scope.neighborhoodName,
    }),
    latestGradeAMonth({ borough: scope.boroughName, neighborhood: scope.neighborhoodName }),
  ])
  if (scope.page > 1 && (scope.page > gradeAPageCount(total) || total < (scope.boroughName ? GRADE_A_MIN : 1))) {
    return { title: "Not Found" }
  }
  const pages = gradeAPageCount(total)
  const title = scope.page > 1
    ? gradeAPagedTitle(placeLabel(scope), scope.page)
    : gradeAHubTitle(placeLabel(scope), total, shortGradeMonth(latestMonthLabel))
  const description = gradeAPageDescription({
    total,
    place: placeLabel(scope),
    page: scope.page,
    pages,
  })
  return pageMeta({ path: pathFor(scope), title, description, index: scope.page <= 1 })
}

export async function GradeAHub({ scope }: { scope: GradeAScope }) {
  if (!Number.isInteger(scope.page) || scope.page < 1) notFound()
  const where = {
    ...PUBLISHED_LISTING_WHERE,
    ...(await currentGradeAWhere()),
    ...(scope.boroughName ? { borough: scope.boroughName } : {}),
    ...(scope.neighborhoodName ? { neighborhood: scope.neighborhoodName } : {}),
  }
  const total = await countGradeA({
    borough: scope.boroughName,
    neighborhood: scope.neighborhoodName,
  })
  const floor = scope.boroughName || scope.neighborhoodName ? GRADE_A_MIN : 1
  if (total < floor) notFound()
  const pages = gradeAPageCount(total)
  if (scope.page > pages) notFound()

  const [rows, latestMonth, boroughs, dated, siteStats, nameCounts] = await Promise.all([
    prisma.restaurant.findMany({
      where,
      orderBy: [{ rating: "desc" }, { reviews: "desc" }, { name: "asc" }],
      skip: (scope.page - 1) * GRADE_A_PAGE_SIZE,
      take: GRADE_A_PAGE_SIZE,
    }),
    latestGradeAMonth({ borough: scope.boroughName, neighborhood: scope.neighborhoodName }),
    scope.boroughName ? Promise.resolve([]) : gradeABoroughCounts(),
    prisma.restaurant.findMany({
      where,
      select: { inspection_date: true, updated_at: true },
    }),
    getSiteStats(),
    getSharedDisplayNameCounts(),
  ])
  const restaurants = await withPartnerStatus(rows)
  const listingUpdated = hubStamp(dated)
  const pageUpdated =
    scope.boroughName && scope.neighborhoodName
      ? neighborhoodGradeAPageUpdated(dated, scope.boroughName, scope.neighborhoodName)
      : null
  const place = placeLabel(scope)
  const geography = gradeAPlaceGeography(scope, place)
  const countAsOf = listingUpdated ? formatLongDate(listingUpdated) : null
  const isWilliamsburg = scope.boroughName === "Brooklyn" && scope.neighborhoodName === "Williamsburg" && scope.page === 1
  const isUpperEastSide = isUpperEastSideGradeAScope(scope)
  const pageListings: GradeAFaqListing[] = restaurants.map((restaurant) => {
    const inspected = parseInspectionDate(restaurant.inspection_date)
    return {
      name: displayListingName(restaurant.name, restaurant.address, nameCounts),
      path: `/restaurants/${restaurant.slug}`,
      inspectionDate: inspected ? formatLongDate(inspected) : null,
    }
  })
  const named = pageListings.length > 0
    ? { listings: pageListings, source: "published" as const }
    : isWilliamsburg
      ? { listings: williamsburgCityFileFaqListings(), source: "city-file" as const }
      : { listings: [], source: "published" as const }
  const listParts = gradeAListAnswerParts({
    total,
    place,
    geography,
    listings: named.listings,
    countAsOf,
    source: named.source,
  })
  const listAnswer = gradeAAnswerText(listParts)
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
  const itemList = buildHubItemList({
    name: `Grade A restaurants in ${place}`,
    description: `${total.toLocaleString("en-US")} published operational restaurants in this directory, in ${place}, with a matched NYC DOHMH Grade A.`,
    siteUrl,
    restaurants: restaurants.slice(0, 10),
  })
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Grade A restaurants in ${place}`,
    description: `Published restaurants in ${place} whose matched NYC DOHMH inspection grade is A.`,
    url: `${siteUrl}${pathFor({ ...scope, page: 1 })}`,
    creator: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: dohmhInspectionDataset(),
    spatialCoverage: { "@type": "Place", name: place },
    variableMeasured: ["NYC DOHMH inspection grade", "Inspection date"],
  }
  const faqs = [
    {
      question: `How many Grade A restaurants are in ${place}?`,
      answer: `${gradeACountSentences({ total, place, geography, countAsOf })} The letter is the matched NYC Department of Health and Mental Hygiene grade, not a score this directory assigns.`,
    },
    {
      question: "What does a NYC DOHMH Grade A mean?",
      answer: "Grade A means fewer than 14 points on the initial inspection or the reinspection. The letter is issued by the NYC Department of Health and Mental Hygiene. A fuller explanation is on the health grades guide.",
    },
    {
      question: `When was the latest matched inspection for these ${place} listings?`,
      answer: latestMonth
        ? `The newest matched inspection date among these Grade A listings is ${latestMonth}.`
        : "No inspection date is stored on these Grade A listings.",
    },
    {
      question: gradeAListQuestion(scope),
      answer: listAnswer,
      answerContent: <GradeAListAnswer parts={listParts} />,
    },
  ]
  const faqsForPage = isWilliamsburg
    ? mergeFaqs(faqs, williamsburgCityFileFaqs({ count: total, asOf: countAsOf }))
    : isUpperEastSide
      ? mergeFaqs(faqs, upperEastSideGradeAFaqs(total, countAsOf))
      : faqs
  const citywide = !scope.boroughName && !scope.neighborhoodName
  const cityIntro = citywide ? gradeACityIntro(total, latestMonth, siteStats) : []
  const crumbs = [
    ...(scope.boroughName
      ? [{ label: scope.boroughName, href: `/nyc/${boroughToSlug(scope.boroughName)}/healthy-restaurants` }]
      : []),
    ...(scope.boroughName && scope.neighborhoodName
      ? [{
          label: scope.neighborhoodName,
          href: `/nyc/${boroughToSlug(scope.boroughName)}/${neighborhoodToSlug(scope.neighborhoodName)}/healthy-restaurants`,
        }]
      : []),
    { label: "Grade A" },
  ]

  return (
    <div style={{ backgroundColor: "var(--color-cream)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([itemList, dataset]) }} />
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-7xl px-6 pb-10 pt-6">
          <TopicalBreadcrumb items={crumbs} />
          <p className="eyebrow mt-6">NYC DOHMH Grade A</p>
          <h1 className="display-1 mt-3">Grade A restaurants in {place}</h1>
          {isWilliamsburg ? (
            <WilliamsburgCityFile publishedCount={total} publishedAsOf={countAsOf} />
          ) : null}
          {isUpperEastSide ? (
            <UpperEastSideGradeAAnswer
              count={total}
              asOf={countAsOf}
              listings={restaurants}
              nameCounts={nameCounts}
              afterIntro={
                <NeighborhoodGradeAShort
                  boroughSlug="manhattan"
                  neighborhoodSlug="upper-east-side"
                  embedded
                />
              }
            />
          ) : null}
          <HubRecord
            place={place}
            urlPath={pathFor({ ...scope, page: scope.page })}
            total={total}
            gradeA={total}
            updated={listingUpdated}
            pageUpdated={pageUpdated}
            mode="grade-a"
          />
          <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
            {`${total.toLocaleString("en-US")} published operational restaurants in this directory, in ${place}, hold a matched NYC Department of Health and Mental Hygiene Grade A.${latestMonth ? ` The newest matched inspection month among those listings is ${latestMonth}.` : ""} That count is not every restaurant in ${place} with a Grade A. A blank, pending, or ungraded record is not listed here.`}
          </p>
          <InspectionRefreshStamp path={pathFor({ ...scope, page: scope.page })} />
        </div>
      </header>
      {scope.page <= 1 ? (
        <PilotGradeALinks
          path={pathFor({ ...scope, page: 1 })}
          borough={scope.boroughName}
          neighborhood={scope.neighborhoodName}
          citywide={!scope.boroughName && !scope.neighborhoodName}
          powerPage={scope.boroughName === "Queens" && !scope.neighborhoodName}
        />
      ) : null}
      {scope.page <= 1 && scope.boroughName && scope.neighborhoodName && !isUpperEastSide ? (
        <NeighborhoodGradeAShort
          boroughSlug={boroughToSlug(scope.boroughName)}
          neighborhoodSlug={neighborhoodToSlug(scope.neighborhoodName)}
        />
      ) : null}
      <section className="mx-auto max-w-7xl px-6 py-12">
        {citywide && scope.page <= 1 ? <NewlyGradedASection /> : null}
        {citywide ? (
          <div className="mb-12 max-w-3xl">
            <h2 className="h2-serif">What this Grade A list is</h2>
            <div className="mt-4 space-y-4 text-base leading-relaxed">
              {cityIntro.map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
              <p>
                <a href="/guides/nyc-health-grades-explained" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                  How NYC health grades work
                </a>
              </p>
            </div>
            <ExplainerAudio page="grade-a" transcript={cityIntro.join("\n\n")} />
          </div>
        ) : null}
        <div className="mb-12 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
          <table className="w-full text-left text-sm">
            <caption className="px-3 py-3 text-left" style={{ color: "var(--color-text)" }}>
              Published Grade A listings on this page, in this directory. This table is not every restaurant in {place} with a Grade A.
            </caption>
            <thead>
              <tr style={{ color: "var(--color-muted)" }}>
                <th scope="col" className="px-3 py-2 font-medium">Name</th>
                <th scope="col" className="px-3 py-2 font-medium">Address</th>
                <th scope="col" className="px-3 py-2 font-medium">Grade</th>
                <th scope="col" className="px-3 py-2 font-medium">Inspection date</th>
              </tr>
            </thead>
            <tbody>
              {restaurants.map((restaurant) => {
                const current = currentInspectionStatus(restaurant)
                const inspected = current.date ?? parseInspectionDate(restaurant.inspection_date)
                return (
                  <tr key={restaurant.slug} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <td className="px-3 py-2">
                      <Link href={`/restaurants/${restaurant.slug}`} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                        {displayListingName(restaurant.name, restaurant.address, nameCounts)}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{restaurant.address}</td>
                    <td className="px-3 py-2">A</td>
                    <td className="px-3 py-2">
                      {inspected ? formatLongDate(inspected) : restaurant.inspection_date?.trim() || "No inspection date on file"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((restaurant) => (
            <RestaurantCard
              key={restaurant.slug}
              restaurant={withUsablePhoto(restaurant)}
              displayName={displayListingName(restaurant.name, restaurant.address, nameCounts)}
              gradeLinkLabel="NYC DOHMH grade"
              shownGrade={displayedGradeCode(restaurant)}
            />
          ))}
        </div>
        {pages > 1 && (
          <nav className="mt-10 flex flex-col gap-4 text-sm" aria-label="Grade A pages">
            <div className="flex items-center justify-between">
              {scope.page > 1 ? (
                <a href={pathFor(scope, scope.page - 1)} className="font-semibold text-jade">Previous</a>
              ) : <span />}
              <span className="tabular" style={{ color: "var(--color-muted)" }}>Page {scope.page} of {pages}</span>
              {scope.page < pages ? (
                <a href={pathFor(scope, scope.page + 1)} className="font-semibold text-jade">Next</a>
              ) : <span />}
            </div>
            <ol className="flex flex-wrap gap-2">
              {Array.from({ length: pages }, (_, index) => index + 1).map((page) => (
                <li key={page}>
                  {page === scope.page ? (
                    <span className="tabular font-semibold" aria-current="page">{page}</span>
                  ) : (
                    <a href={pathFor(scope, page)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                      {page}
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {!scope.boroughName && boroughs.length > 0 && (
          <div className="mt-12">
            <h2 className="h2-serif">Grade A by borough</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {boroughs.map((row) => (
                <li key={row.borough}>
                  <Link href={gradeABoroughPath(row.borough)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                    Grade A restaurants in {row.borough} ({row.count.toLocaleString("en-US")})
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {scope.page <= 1 ? (
          <GradeACuisineLinks
            borough={scope.boroughName}
            neighborhood={scope.neighborhoodName}
            citywide={!scope.boroughName && !scope.neighborhoodName}
          />
        ) : null}
        {scope.boroughName && (
          <p className="mt-10 text-sm">
            <Link href={gradeACityPath()} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              Grade A restaurants in New York City
            </Link>
          </p>
        )}
      </section>
      <FAQSection faqs={faqsForPage} heading={`Grade A restaurants in ${place}`} />
      <div className="mx-auto max-w-3xl px-6 pb-16">
        <AboutThisData variant="hub" restaurantCount={total} gradeACount={total} />
      </div>
      {scope.page <= 1 ? (
        <WeeklyGradeAPicks placement="neighborhood" sourcePath={pathFor(scope)} />
      ) : null}
    </div>
  )
}

function gradeACityIntro(
  total: number,
  latestMonth: string | null,
  stats: Awaited<ReturnType<typeof getSiteStats>>
): string[] {
  const when = latestMonth
    ? `The newest matched inspection month among these listings is ${latestMonth}.`
    : "No inspection month is stored on these listings."
  const asOf = stats.source === "live" ? ` ${dataAsOfSentence(stats.dataAsOfLabel)}` : ""
  return [
    `This page lists every published operational restaurant in New York City whose matched NYC Department of Health and Mental Hygiene grade is A. ${total.toLocaleString("en-US")} listings are in that set. It is not the full city inspection file, and a missing letter is not included.`,
    `Grade A means fewer than 14 points on the initial inspection or the reinspection. ${when}${asOf} The borough lists are linked under the restaurants on this page.`,
    "Neighborhood hubs and Grade A restaurant pages link here. The health grades guide explains how the city assigns the letter.",
  ]
}
