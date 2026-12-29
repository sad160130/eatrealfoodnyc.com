import React from "react"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { prisma } from "@/lib/db"
import { hrefWithQuery, neighborhoodToSlug, parseDietaryTags, spokenBorough } from "@/lib/utils"
import { selectTopPicks } from "@/lib/top-picks"
import { getCanonicalUrl } from "@/config/seo"
import { BOROUGH_MAP } from "@/config/boroughs"
import { gradeStatsFor } from "@/lib/hub-grade-stats"
import { displayedGradeCode } from "@/lib/current-inspection-status"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { frozenCtrOutputPath } from "@/lib/frozen-ctr-pages"
import { boroughHubTitle, fitDescription, manhattanHubDescription, shortMonth, statenIslandHealthyDescription, statenIslandHealthyTitle } from "@/lib/seo-titles"
import { placeFaqs, placeIntro } from "@/lib/hub-copy"
import { getDirectorySnapshot } from "@/lib/directory-snapshot"
import { buildHubItemList, dohmhInspectionDataset } from "@/lib/schema"
import RestaurantCard from "@/components/restaurant-card"
import { withUsablePhoto } from "@/lib/photo-url"
import { HostKitchenMention } from "@/components/host-kitchen-mention"
import { isHostKitchenPermit } from "@/lib/host-kitchen"
import FAQSection from "@/components/faq-section"
import BackToTop from "@/components/back-to-top"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import ContextualLinks from "@/components/contextual-links"
import { getBoroughContextualLinks } from "@/lib/internal-links"
import { getBuiltNeighborhoodHubs, hubKey } from "@/lib/neighborhood-hubs"
import NeighborhoodScorecard from "@/components/neighborhood-scorecard"
import { buildNeighborhoodScorecard, scorecardNeighborhoodName, UNASSIGNED_NEIGHBORHOOD } from "@/lib/neighborhood-scorecard"
import AboutThisData from "@/components/about-this-data"
import { withPartnerStatus } from "@/lib/partner-status-db"
import { averageRating, formatAverageRating, roundAverage } from "@/lib/ratings"
import DirectoryAsOf from "@/components/directory-as-of"
import { presentGrade } from "@/lib/grade-display"
import WeeklyGradeAPicks from "@/components/weekly-grade-a-picks"
import { BoroughGradeContext } from "@/components/inspection-context"
import { HubRecord } from "@/components/hub-record"
import { hubStamp } from "@/lib/hub-record"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { CLOSED_LISTINGS } from "@/config/listing-overrides"
import { IMPRESSION_404_RESTAURANT_SLUGS } from "@/lib/impression-404-redirects"
import { closureBoroughPath } from "@/lib/restaurant-closures"
import { ClaimListingCta } from "@/components/product-ctas"
import { LIST_CLAIM_LABEL } from "@/lib/partner-entry"
import { displayListingName } from "@/lib/listing-display-name"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import PublisherAttribution from "@/components/publisher-attribution"
import { showsPublisherAttribution } from "@/lib/publisher-attribution"
import HubOwnerCallout from "@/components/hub-owner-callout"
import PilotGradeALinks from "@/components/pilot-grade-a-links"
import { pilotLinksAllowedOnPath } from "@/lib/pilot-internal-links"
import InspectionRefreshStamp from "@/components/inspection-refresh-stamp"
import QueensNeighborhoodPages from "@/components/queens-neighborhood-pages"

export async function generateStaticParams() {
  return ["manhattan", "brooklyn", "queens", "bronx", "staten-island"].map((borough) => ({
    borough,
  }))
}

export const revalidate = 86400

/** Top Manhattan neighborhood hubs by published listing count. */
const MANHATTAN_NEIGHBORHOOD_HUB_LINKS = 4

const STRIKING_DISTANCE_SLUGS = [
  "power-bowls",
  "little-collins",
  "cava-gramercy",
  "la-sova",
  "the-common",
  "787-coffee-mott",
  "marthas-country-bakery-astoria",
  "gan-hoo-bbq",
  "bloom-cafe",
] as const

const DO_NOT_LINK_SLUGS = new Set<string>([
  ...IMPRESSION_404_RESTAURANT_SLUGS,
  ...CLOSED_LISTINGS.map((row) => row.slug),
])

export async function generateMetadata({
  params,
}: {
  params: Promise<{ borough: string }>
}): Promise<Metadata> {
  const { borough } = await params
  const name = BOROUGH_MAP[borough]
  if (!name) return { title: "Not Found" }

  const stats = await gradeStatsFor(
    { borough: name },
    { production: frozenCtrOutputPath(`/nyc/${borough}/healthy-restaurants`) }
  )
  const canonicalUrl = getCanonicalUrl(`/nyc/${borough}/healthy-restaurants`)
  const snapshot = await getDirectorySnapshot()
  const year = (snapshot.lastPublishAt ?? new Date()).getUTCFullYear()
  const dataMonth = shortMonth(snapshot.latestInspectionAt)
  const title = borough === "staten-island"
    ? statenIslandHealthyTitle(stats.gradeA, stats.count)
    : boroughHubTitle(name, stats.gradeA, year, stats.count, dataMonth)
  const description = name === "Manhattan"
    ? manhattanHubDescription(stats.count, stats.gradeA)
    : borough === "staten-island"
      ? statenIslandHealthyDescription({ count: stats.count, gradeA: stats.gradeA, dataMonth })
      : fitDescription(
        [`${stats.count.toLocaleString("en-US")} healthy restaurants in ${spokenBorough(name)} for ${year}. ${stats.gradeA.toLocaleString("en-US")} hold an official NYC DOHMH Grade A.`],
        [dataMonth ? `Matched inspections as of ${dataMonth}.` : ""].filter(Boolean)
      )
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `Healthy Restaurants in ${spokenBorough(name)}, NYC` }],
    },
    robots: { index: true, follow: true },
  }
}

export default async function BoroughPage({
  params,
}: {
  params: Promise<{ borough: string }>
}) {
  const { borough: boroughSlug } = await params
  const boroughName = BOROUGH_MAP[boroughSlug]
  if (!boroughName) notFound()

  const listedWhere = {
    borough: boroughName,
    business_status: "OPERATIONAL" as const,
    is_published: true,
  }
  const [restaurantRows, ratingAgg, snapshot, nameCounts] = await Promise.all([
    prisma.restaurant.findMany({
      where: listedWhere,
      orderBy: [{ priorityRank: "desc" }, { rating: "desc" }, { reviews: "desc" }],
    }),
    prisma.restaurant.aggregate({
      where: { ...listedWhere, rating: { gt: 0 } },
      _avg: { rating: true },
    }),
    getDirectorySnapshot(),
    getSharedDisplayNameCounts(),
  ])
  const restaurants = await withPartnerStatus(restaurantRows)
  const frozen = frozenCtrOutputPath(`/nyc/${boroughSlug}/healthy-restaurants`)
  // One pass over the same published rows that render the sections below.
  // Introduction, FAQ, JSON-LD, and the scorecard all read this object.
  const scorecard = buildNeighborhoodScorecard(restaurants, { production: frozen })

  const totalCount = scorecard.totalRestaurants
  const gradeACount = scorecard.gradeA
  const gradeBCount = scorecard.gradeB
  const gradeCCount = scorecard.gradeC
  const avgRating = roundAverage(ratingAgg._avg.rating)
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"

  const byNeighborhood = restaurants.reduce((acc, r) => {
    const hood = scorecardNeighborhoodName(r.neighborhood)
    if (!acc[hood]) acc[hood] = []
    acc[hood].push(r)
    return acc
  }, {} as Record<string, typeof restaurants>)

  const neighborhoodsSorted = Object.entries(byNeighborhood).sort((a, b) => b[1].length - a[1].length)
  const dietCounts = [
    { label: "Vegan", count: restaurants.filter((row) => parseDietaryTags(row.dietary_tags).includes("vegan")).length },
    { label: "Halal", count: restaurants.filter((row) => parseDietaryTags(row.dietary_tags).includes("halal")).length },
    { label: "Gluten-free", count: restaurants.filter((row) => parseDietaryTags(row.dietary_tags).includes("gluten-free")).length },
  ]
  const updated = hubStamp(restaurants)
  const boroughParagraphs = placeIntro({
    place: boroughName,
    count: totalCount,
    gradeA: gradeACount,
    gradeB: gradeBCount,
    gradeC: gradeCCount,
    latestMonth: updated ? formatLongDate(updated) : null,
    diets: dietCounts,
    neighborhoodCount: scorecard.neighborhoods.length,
  })
  const topNeighborhood = neighborhoodsSorted[0]
  const boroughFaqList = placeFaqs({
    place: boroughName,
    count: totalCount,
    gradeA: gradeACount,
    graded: gradeACount + gradeBCount + gradeCCount,
    topNeighborhood: topNeighborhood ? { name: topNeighborhood[0], count: topNeighborhood[1].length } : null,
    diets: dietCounts,
  })

  // Hubs that actually exist. Neighbourhoods below NEIGHBORHOOD_HUB_MIN_RESTAURANTS
  // still get a section on this page (their restaurants are real and their cards
  // should render) but must not be linked — those hub URLs are never built.
  const validHubs = await getBuiltNeighborhoodHubs()
  const hubExists = (hood: string) => validHubs.has(hubKey(boroughName, hood))
  const manhattanLinks = boroughName === "Manhattan" ? pickManhattanLinks(restaurants, frozen) : []
  const manhattanLinksGradeA = manhattanLinks.length > 0 && manhattanLinks.every((row) => isCurrentGradeA(row, { production: frozen }))

  const linkedNeighborhoods = boroughName === "Manhattan"
    ? neighborhoodsSorted
        .filter(([hood]) => hood !== UNASSIGNED_NEIGHBORHOOD && hubExists(hood))
        .slice(0, MANHATTAN_NEIGHBORHOOD_HUB_LINKS)
        .map(([hood]) => hood)
    : []

  const itemListJsonLd = {
    ...buildHubItemList({
      name: `Healthy Restaurants in ${spokenBorough(boroughName)}, NYC`,
      description: `${totalCount} healthy restaurants across ${scorecard.neighborhoods.length} neighborhoods in ${spokenBorough(boroughName)}, with NYC health inspection grades and dietary filters.`,
      siteUrl,
      restaurants: restaurants.slice(0, 20),
    }),
    about: {
      "@type": "City",
      name: boroughName,
      containedInPlace: { "@type": "City", name: "New York City" },
    },
  }

  const datasetJsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Healthy Restaurants in ${spokenBorough(boroughName)}, NYC: Health Grade Data`,
    description: `Health inspection grades, dietary certifications, and restaurant data for ${totalCount} healthy restaurants across ${scorecard.neighborhoods.length} neighborhoods in ${spokenBorough(boroughName)}, New York City. Sourced from NYC DOHMH Open Data.`,
    url: `${siteUrl}/nyc/${boroughSlug}/healthy-restaurants`,
    creator: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: dohmhInspectionDataset(),
    temporalCoverage: "2024/2026",
    spatialCoverage: { "@type": "Place", name: `${boroughName}, New York City` },
    variableMeasured: ["Health inspection grade", "Dietary certifications", "Community rating", "Hidden gem status"],
  }

  // Share of every published listing, including those with no letter.
  // The introduction and the scorecard use Grade A ÷ A, B, or C instead.
  const gradeARate = totalCount > 0 ? Math.round((gradeACount / totalCount) * 100) : 0
  // Full RestaurantCards for every listing made Manhattan's HTML about 2 MB.
  // Cards are capped; every other listing is a server-rendered anchor.
  let boroughCardBudget = 24

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([itemListJsonLd, datasetJsonLd]),
        }}
      />

      {/* ─── HERO ─── */}
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-7xl px-6 pb-10 pt-6 md:px-6">
          <TopicalBreadcrumb items={[
            { label: "Healthy Restaurants", href: "/healthy-restaurants" },
            { label: boroughName },
          ]} />

          <p className="eyebrow mt-6">
            Borough hub
            <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-muted)" }}>
              <DirectoryAsOf />
            </span>
          </p>

          <h1 className="display-1 mt-3">
            Healthy restaurants in {spokenBorough(boroughName)}
          </h1>
          <HubRecord
            place={boroughName}
            urlPath={`/nyc/${boroughSlug}/healthy-restaurants`}
            total={totalCount}
            gradeA={gradeACount}
            gradeB={gradeBCount}
            gradeC={gradeCCount}
            updated={updated}
            mode="all"
          />

          {boroughParagraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="dek mt-4" style={{ maxWidth: "62ch" }}>{paragraph}</p>
          ))}
          <InspectionRefreshStamp path={`/nyc/${boroughSlug}/healthy-restaurants`} />
          {showsPublisherAttribution(`/nyc/${boroughSlug}/healthy-restaurants`) ? (
            <PublisherAttribution />
          ) : null}
          <p className="mt-4 text-sm" style={{ maxWidth: "62ch" }}>
            <ClaimListingCta source="borough_hub">{LIST_CLAIM_LABEL}</ClaimListingCta>
          </p>
          {linkedNeighborhoods.length > 0 && (
            <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
              The neighborhood hubs with the most published listings are <NeighborhoodList boroughSlug={boroughSlug} names={linkedNeighborhoods} />.
            </p>
          )}
          {manhattanLinks.length >= 3 && (
            <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
              {manhattanLinksGradeA ? "Published Grade A listings include " : "Published listings include "}
              <InBodyRestaurantLinks rows={manhattanLinks} nameCounts={nameCounts} />.
            </p>
          )}
          <BoroughGradeContext borough={boroughName} />
          <p className="mt-3 text-sm" style={{ maxWidth: "62ch" }}>
            <Link href={closureBoroughPath(boroughName)} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              closures in {spokenBorough(boroughName)}
            </Link>
          </p>

          {/* Inline stats — mid-dot separators, tabular nums, no pipes */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <StatInline label="Grade A" value={`${gradeACount.toLocaleString()} (${gradeARate}%)`} />
            <Dot />
            <StatInline label="Avg rating" value={formatAverageRating(avgRating)} />
            <Dot />
            <StatInline label="Neighborhoods" value={neighborhoodsSorted.length.toString()} />
          </div>

          {/* Editorial insight */}
          {gradeACount > 0 && (
            <aside
              className="mt-6 border-l pl-5 py-1"
              style={{
                borderLeftWidth: "2px",
                borderLeftColor: "var(--color-sage)",
                maxWidth: "62ch",
              }}
            >
              <p
                style={{
                  fontFamily: "var(--font-display)",
                  fontStyle: "italic",
                  fontSize: "1rem",
                  lineHeight: 1.55,
                  color: "var(--color-text)",
                }}
              >
                {`${gradeARate}% of the ${totalCount.toLocaleString("en-US")} published listings in ${spokenBorough(boroughName)} hold Grade A. That share includes listings with no letter, which are not Grade A.`}
              </p>
            </aside>
          )}

          {/* Quick filters — homepage callout pattern, scaled down */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link href={hrefWithQuery("/search", { borough: boroughName, open: "true" })} className="callout">
              <span className="callout-initial">O<span style={{ color: "var(--color-muted)" }}>.</span></span>
              <span className="callout-label">Open right now</span>
              <span className="callout-pulse" aria-hidden="true" />
            </Link>
            <Link href={`/nyc/${boroughSlug}/grade-a-restaurants`} className="callout">
              <span className="callout-initial">A<span style={{ color: "var(--color-muted)" }}>.</span></span>
              <span className="callout-label">Grade A only</span>
            </Link>
            <Link href="/guides/hidden-gem-restaurants-nyc" className="callout">
              <span className="callout-initial" style={{ color: "var(--color-amber)" }}>✦</span>
              <span className="callout-label">Hidden gems</span>
            </Link>
            <Link href={hrefWithQuery("/map", { borough: boroughName })} className="callout">
              <span className="callout-initial">M<span style={{ color: "var(--color-muted)" }}>.</span></span>
              <span className="callout-label">Map view</span>
            </Link>
          </div>
        </div>
      </header>

      {boroughSlug !== "manhattan" && pilotLinksAllowedOnPath(`/nyc/${boroughSlug}/healthy-restaurants`) ? (
        <PilotGradeALinks
          path={`/nyc/${boroughSlug}/healthy-restaurants`}
          borough={boroughName}
        />
      ) : null}

      {boroughSlug !== "manhattan" ? (
        <section className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
          <div className="mx-auto max-w-7xl px-6 py-8">
            <p className="text-base leading-relaxed" style={{ maxWidth: "62ch", color: "var(--color-text)" }}>
              This borough hub sits beside the citywide list of published Grade A restaurants.{" "}
              <Link href="/healthy-restaurants/grade-a" className="font-medium underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                Grade A restaurants in NYC
              </Link>
              {" "}lists published listings whose matched NYC DOHMH grade is A.
            </p>
          </div>
        </section>
      ) : null}

      {/* ─── STICKY JUMP NAV ─── */}
      <div
        className="sticky top-16 z-30 border-b"
        style={{
          backgroundColor: "var(--color-cream)",
          borderBottomColor: "var(--hairline)",
        }}
      >
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto py-3">
            <span className="eyebrow mr-2 flex-shrink-0" style={{ color: "var(--color-muted)" }}>
              Jump to
            </span>
            {neighborhoodsSorted.map(([hood, rs]) => (
              <a
                key={hood}
                href={`#neighborhood-${neighborhoodToSlug(hood)}`}
                className="flex-shrink-0 whitespace-nowrap border px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: "var(--hairline)",
                  borderRadius: "3px",
                  color: "var(--color-forest)",
                }}
              >
                {hood}{" "}
                <span className="tabular ml-1" style={{ color: "var(--color-muted)" }}>
                  {rs.length}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ─── NEIGHBORHOOD SECTIONS ─── */}
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        {neighborhoodsSorted.map(([neighborhood, neighborhoodRestaurants], neighborhoodIndex) => {
          const hoodSlug = neighborhoodToSlug(neighborhood)
          const gradeAInHood = neighborhoodRestaurants.filter((r) => isCurrentGradeA(r, { production: frozen })).length
          const hoodAverage = averageRating(neighborhoodRestaurants.map((r) => r.rating))

          return (
            <React.Fragment key={neighborhood}>
              {/* Editorial aside after the 3rd neighborhood */}
              {neighborhoodIndex === 3 && (
                <aside
                  className="mb-14 border-l pl-5 py-1"
                  style={{
                    borderLeftWidth: "2px",
                    borderLeftColor: "var(--hairline-strong)",
                    maxWidth: "62ch",
                  }}
                >
                  <p
                    style={{
                      fontFamily: "var(--font-display)",
                      fontStyle: "italic",
                      fontSize: "1rem",
                      lineHeight: 1.55,
                      color: "var(--color-text)",
                    }}
                  >
                    A note on order. Neighborhoods are sorted by restaurant count, not quality. Some of the best spots in {spokenBorough(boroughName)} are in smaller neighborhoods most guides skip entirely.
                  </p>
                </aside>
              )}

              <section id={`neighborhood-${hoodSlug}`} className="mb-14 scroll-mt-32">
                <div
                  className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b pb-4"
                  style={{ borderBottomColor: "var(--hairline)" }}
                >
                  <div>
                    <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
                      Neighborhood {String(neighborhoodIndex + 1).padStart(2, "0")} <span className="mx-1.5">·</span>{" "}
                      <span className="tabular">{neighborhoodRestaurants.length}</span> restaurants
                    </p>
                    <h2 className="h2-serif mt-2">
                      Healthy restaurants in {neighborhood}
                    </h2>
                    <HostKitchenMention restaurants={neighborhoodRestaurants} />
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      {gradeAInHood > 0 && (
                        <span style={{ color: "var(--color-muted)" }}>
                          <span className="eyebrow mr-1.5" style={{ color: "var(--color-jade)" }}>A</span>
                          <span className="tabular">{gradeAInHood}</span> Grade A
                        </span>
                      )}
                      {hoodAverage != null && (
                        <span style={{ color: "var(--color-muted)" }}>
                          <span aria-hidden="true" style={{ color: "var(--color-amber)" }}>★</span>{" "}
                          <span className="tabular">{hoodAverage.toFixed(1)}</span> avg
                        </span>
                      )}
                    </div>
                  </div>
                  {hubExists(neighborhood) && (
                    <Link
                      href={`/nyc/${boroughSlug}/${hoodSlug}/healthy-restaurants`}
                      className="eyebrow inline-flex flex-shrink-0 items-center gap-1.5 transition-colors"
                      style={{ color: "var(--color-jade)" }}
                    >
                      View {neighborhood}
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>

                {(() => {
                  const featured = selectTopPicks(neighborhoodRestaurants, Math.min(4, boroughCardBudget))
                  boroughCardBudget -= featured.length
                  const featuredIds = new Set(featured.map((restaurant) => restaurant.id))
                  const rest = neighborhoodRestaurants.filter((restaurant) => !featuredIds.has(restaurant.id))
                  return (
                    <>
                      {featured.length > 0 && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {featured.map((restaurant, index) => (
                            <RestaurantCard
                              key={restaurant.id}
                              restaurant={withUsablePhoto(restaurant)}
                              displayName={displayListingName(restaurant.name, restaurant.address, nameCounts)}
                              priority={neighborhoodIndex === 0 && index < 4}
                              gradeLinkLabel="NYC DOHMH grade"
                              shownGrade={displayedGradeCode(restaurant, { productionInspection: frozen })}
                            />
                          ))}
                        </div>
                      )}
                      {rest.length > 0 && (
                        <ul className="mt-4 columns-2 gap-x-8 sm:columns-3 lg:columns-4" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                          {rest.map((restaurant) => (
                            <li key={restaurant.id} className="break-inside-avoid py-1">
                              <a
                                href={`/restaurants/${restaurant.slug}`}
                                className="text-sm hover:underline"
                                style={{ color: "var(--color-forest)" }}
                              >
                                {restaurant.name}
                                {displayedGradeCode(restaurant, { productionInspection: frozen })
                                  ? ` (${presentGrade(displayedGradeCode(restaurant, { productionInspection: frozen })).title}${isHostKitchenPermit(restaurant.inspection_attribution) ? ", inspected under host kitchen permit" : ""})`
                                  : ""}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                      {hubExists(neighborhood) && rest.length > 0 && (
                        <div className="mt-6">
                          <Link
                            href={`/nyc/${boroughSlug}/${hoodSlug}/healthy-restaurants`}
                            className="eyebrow inline-flex items-center gap-1.5 transition-colors"
                            style={{ color: "var(--color-jade)" }}
                          >
                            View all <span className="tabular mx-1">{neighborhoodRestaurants.length}</span> in {neighborhood}
                            <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      )}
                    </>
                  )
                })()}
              </section>
            </React.Fragment>
          )
        })}
      </div>

      {boroughSlug === "queens" ? (
        <QueensNeighborhoodPages
          path={`/nyc/${boroughSlug}/healthy-restaurants`}
          listings={restaurants}
          dataDate={updated ? formatLongDate(updated) : null}
        />
      ) : null}

      {/* ─── BOROUGH SUMMARY — forest tonal break ─── */}
      <div className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
        <section
          className="p-10 md:p-14"
          style={{
            backgroundColor: "var(--color-forest)",
            color: "var(--color-cream)",
            borderRadius: "4px",
          }}
        >
          <p className="eyebrow" style={{ color: "var(--color-sage)" }}>
            {boroughName} explorer
          </p>
          <h2
            className="mt-3"
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              fontSize: "clamp(1.75rem, 2.5vw + 1rem, 2.75rem)",
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: "var(--color-cream)",
            }}
          >
            Browse {boroughName} by neighborhood.
          </h2>
          <p
            className="mt-3"
            style={{
              fontFamily: "var(--font-body)",
              fontSize: "1rem",
              lineHeight: 1.55,
              color: "rgba(248, 246, 241, 0.72)",
              maxWidth: "60ch",
            }}
          >
            The top {Math.min(8, neighborhoodsSorted.length)} neighborhoods by published listing count.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {neighborhoodsSorted
              .filter(([hood]) => hubExists(hood))
              .slice(0, 8)
              .map(([hood, rs]) => (
              <Link
                key={hood}
                href={`/nyc/${boroughSlug}/${neighborhoodToSlug(hood)}/healthy-restaurants`}
                className="group block border p-4 transition-colors"
                style={{
                  borderColor: "rgba(248, 246, 241, 0.18)",
                  borderRadius: "3px",
                }}
              >
                <p
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 700,
                    fontSize: "1rem",
                    lineHeight: 1.2,
                    color: "var(--color-cream)",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {hood}
                </p>
                <p
                  className="tabular mt-2"
                  style={{
                    fontSize: "0.75rem",
                    color: "rgba(248, 246, 241, 0.6)",
                  }}
                >
                  {rs.length} restaurants
                </p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* ─── CONTEXTUAL LINKS ─── */}
      <div className="mx-auto max-w-3xl px-4 pb-12 md:px-6">
        <p
          className="mb-4"
          style={{
            fontFamily: "var(--font-body)",
            fontSize: "1rem",
            lineHeight: 1.6,
            color: "var(--color-text)",
            maxWidth: "62ch",
          }}
        >
          This page lists every published healthy restaurant in {spokenBorough(boroughName)} from our directory of {totalCount.toLocaleString()} verified NYC establishments. Each listing shows the official NYC Department of Health inspection grade, dietary certifications, and community ratings.
        </p>
        <p
          className="mb-4"
          style={{
            fontFamily: "var(--font-body)",
            fontSize: "1rem",
            lineHeight: 1.6,
            color: "var(--color-text)",
            maxWidth: "62ch",
          }}
        >
          For a weekday morning in {boroughName === "Bronx" ? "the Bronx" : boroughName},{" "}
          <Link
            href="/guides/healthy-breakfast-nyc"
            className="font-medium underline underline-offset-2"
            style={{ color: "var(--color-jade)" }}
          >
            healthy breakfast near me in {boroughName === "Bronx" ? "the Bronx" : boroughName}
          </Link>{" "}
          lists published Grade A restaurants open by 8 AM, with the NYC DOHMH grade on each listing.
        </p>
        {boroughName === "Staten Island" ? (
          <p
            className="mb-4"
            style={{
              fontFamily: "var(--font-body)",
              fontSize: "1rem",
              lineHeight: 1.6,
              color: "var(--color-text)",
              maxWidth: "62ch",
            }}
          >
            Filter this borough to{" "}
            <Link
              href="/nyc/staten-island/grade-a-restaurants"
              className="font-medium underline underline-offset-2"
              style={{ color: "var(--color-jade)" }}
            >
              Grade A restaurants in Staten Island
            </Link>
            {", or compare "}
            <Link
              href="/healthy-restaurants/grade-a"
              className="font-medium underline underline-offset-2"
              style={{ color: "var(--color-jade)" }}
            >
              Grade A restaurants in NYC
            </Link>
            {" and "}
            <Link
              href="/nyc/staten-island/halal-restaurants"
              className="font-medium underline underline-offset-2"
              style={{ color: "var(--color-jade)" }}
            >
              halal restaurants in Staten Island
            </Link>
            .
          </p>
        ) : null}
        <ContextualLinks
          intro="Learn more about our data and methodology:"
          links={getBoroughContextualLinks(boroughName)}
        />
      </div>

      {boroughName === "Staten Island" ? (
        <div className="mx-auto max-w-3xl px-4 pb-12 md:px-6">
          <HubOwnerCallout place="Staten Island" />
        </div>
      ) : null}

      {/* ─── COMPARE CTA — editorial card ─── */}
      <div className="mx-auto max-w-7xl px-4 pb-12 md:px-6">
        <div
          className="flex flex-wrap items-center justify-between gap-4 border p-6"
          style={{
            backgroundColor: "#FFFFFF",
            borderColor: "var(--hairline)",
            borderRadius: "4px",
          }}
        >
          <div>
            <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Compare</p>
            <p className="h2-serif mt-1" style={{ fontSize: "1.375rem" }}>
              How does {boroughName} compare?
            </p>
            <p
              className="mt-1.5 text-sm"
              style={{ color: "var(--color-muted)", maxWidth: "52ch" }}
            >
              Health scores, Grade A rates, and hidden gem counts across NYC neighborhoods.
            </p>
          </div>
          <Link
            href="/nyc/compare"
            className="eyebrow flex-shrink-0 inline-flex items-center gap-1.5 transition-colors"
            style={{ color: "var(--color-jade)" }}
          >
            Compare neighborhoods
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      {/* ─── NEIGHBORHOOD HEALTH SCORECARD ─── */}
      {scorecard.neighborhoods.length > 0 && (
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <NeighborhoodScorecard
            borough={boroughName}
            scorecard={scorecard}
            validHubSlugs={[...validHubs]}
            inspected={restaurants.filter((row) => parseInspectionDate(row.inspection_date) != null).length}
            dataDate={updated ? formatLongDate(updated) : null}
          />
        </div>
      )}

      {/* ─── ABOUT THIS DATA ─── */}
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <AboutThisData
          variant="hub"
          restaurantCount={restaurants.length}
          gradeACount={gradeACount}
         
          borough={boroughName}
          productionCounts={frozen}
        />
      </div>

      {/* ─── FAQ ─── */}
      <FAQSection
        faqs={boroughFaqList}
        heading={`Healthy restaurants in ${spokenBorough(boroughName)}`}
        subheading={`Counts from the published listings in ${spokenBorough(boroughName)}.`}
      />

      <WeeklyGradeAPicks placement="neighborhood" sourcePath={`/nyc/${boroughSlug}/healthy-restaurants`} />

      <BackToTop />
    </>
  )
}

/* ─── Internal pieces ─── */

function pickManhattanLinks<T extends { slug: string; borough: string | null; neighborhood: string | null; inspection_grade: string | null }>(
  rows: T[],
  production = false
): T[] {
  const pool = rows.filter((row) => row.borough === "Manhattan" && !DO_NOT_LINK_SLUGS.has(row.slug))
  const bySlug = new Map(pool.map((row) => [row.slug, row]))
  const picked: T[] = []
  const seen = new Set<string>()
  for (const slug of STRIKING_DISTANCE_SLUGS) {
    const row = bySlug.get(slug)
    if (!row) continue
    picked.push(row)
    seen.add(row.slug)
    if (picked.length === 6) return picked
  }
  if (picked.length >= 3) return picked
  for (const row of pool) {
    if (seen.has(row.slug) || !row.neighborhood || !isCurrentGradeA(row, { production })) continue
    picked.push(row)
    seen.add(row.slug)
    if (picked.length === 6) break
  }
  return picked
}

function InBodyRestaurantLinks({
  rows,
  nameCounts,
}: {
  rows: Array<{ slug: string; name: string; address: string | null; neighborhood: string | null; borough: string | null }>
  nameCounts: ReadonlyMap<string, number>
}) {
  return rows.map((row, index) => {
    const name = displayListingName(row.name, row.address, nameCounts)
    const where = row.neighborhood ?? row.borough
    const label = where ? `${name} in ${where}` : name
    const link = (
      <Link
        href={`/restaurants/${row.slug}`}
        className="underline underline-offset-4"
        style={{ color: "var(--color-jade)" }}
      >
        {label}
      </Link>
    )
    if (index === 0) return <span key={row.slug}>{link}</span>
    const separator = index === rows.length - 1 ? (rows.length === 2 ? " and " : ", and ") : ", "
    return (
      <span key={row.slug}>
        {separator}
        {link}
      </span>
    )
  })
}

function NeighborhoodList({ boroughSlug, names }: { boroughSlug: string; names: string[] }) {
  return names.map((name, index) => (
    <span key={name}>
      {index === 0 ? null : index === names.length - 1 ? (names.length === 2 ? " and " : ", and ") : ", "}
      <Link
        href={`/nyc/${boroughSlug}/${neighborhoodToSlug(name)}/healthy-restaurants`}
        className="underline underline-offset-4"
        style={{ color: "var(--color-jade)" }}
      >
        {name}
      </Link>
    </span>
  ))
}

function StatInline({ label, value }: { label: string; value: string }) {
  return (
    <span style={{ color: "var(--color-text)" }}>
      <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>{label}</span>
      <span className="tabular font-semibold">{value}</span>
    </span>
  )
}

function Dot() {
  return <span aria-hidden="true" style={{ color: "var(--color-muted)" }}>·</span>
}
