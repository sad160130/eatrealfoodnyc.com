import { cache } from "react"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { prisma } from "@/lib/db"
import { boroughToSlug, hrefWithQuery, neighborhoodToSlug, formatDietaryTag, spokenBorough } from "@/lib/utils"
import { effectiveDietaryTags } from "@/lib/kosher-tag"
import { getCanonicalUrl } from "@/config/seo"
import { BOROUGH_MAP } from "@/config/boroughs"
import RestaurantCard from "@/components/restaurant-card"
import { withUsablePhoto } from "@/lib/photo-url"
import FAQSection from "@/components/faq-section"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import ContextualLinks from "@/components/contextual-links"
import { getNeighborhoodContextualLinks } from "@/lib/internal-links"
import { NEIGHBORHOOD_HUB_MIN_RESTAURANTS, getBuiltNeighborhoodHubs } from "@/lib/neighborhood-hubs"
import { isRedirectedNeighborhoodHubPath } from "@/lib/neighborhood-hub-redirects"
import { currentGradeAWhere } from "@/lib/current-grade-a-query"
import { currentInspectionStatus, displayedGradeCode } from "@/lib/current-inspection-status"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { COMBO_MIN_RESTAURANTS } from "@/config/dietary-tags"
import { NEIGHBORHOOD_DIET_TAGS, neighborhoodDietPath } from "@/lib/neighborhood-diet"
import AboutThisData from "@/components/about-this-data"
import { withPartnerStatus } from "@/lib/partner-status-db"
import { formatAverageRating, roundAverage } from "@/lib/ratings"
import DirectoryAsOf from "@/components/directory-as-of"
import { gradeStatsFor } from "@/lib/hub-grade-stats"
import { fitDescription, neighborhoodHubTitle, shortMonth } from "@/lib/seo-titles"
import { placeIntro } from "@/lib/hub-copy"
import { getDirectorySnapshot } from "@/lib/directory-snapshot"
import { gradeACapsule, neighborhoodCapsule } from "@/lib/answer-capsule"
import { selectTopPicks, TOP_PICKS_EXPLAINER } from "@/lib/top-picks"
import { buildHubItemList } from "@/lib/schema"
import WeeklyGradeAPicks from "@/components/weekly-grade-a-picks"
import NeighborhoodSponsorSlot from "@/components/neighborhood-sponsor-slot"
import { ClaimListingCta } from "@/components/product-ctas"
import { LIST_CLAIM_LABEL } from "@/lib/partner-entry"
import { NeighborhoodGradeContext } from "@/components/inspection-context"
import { HubRecord } from "@/components/hub-record"
import { hubStamp } from "@/lib/hub-record"
import { HostKitchenMention } from "@/components/host-kitchen-mention"
import { displayListingName } from "@/lib/listing-display-name"
import JacksonHeightsSouthAsian from "@/components/jackson-heights-south-asian"
import { jacksonHeightsFaqs } from "@/data/jackson-heights-south-asian"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { LocalInspectionFacts } from "@/components/neighborhood-scorecard"
import { getNearbyNeighborhoodLinks, type NearbyNeighborhoodLink } from "@/lib/nearby-neighborhoods"
import { pageFreshnessDate } from "@/lib/page-freshness"
import WilliamsburgGradeShort from "@/components/williamsburg-grade-short"
import PilotGradeALinks from "@/components/pilot-grade-a-links"
import OwnerPartnerPricing from "@/components/owner-partner-pricing"
import InspectionRefreshStamp from "@/components/inspection-refresh-stamp"

export async function generateStaticParams() {
  const results = await prisma.restaurant.groupBy({
    by: ["borough", "neighborhood"],
    where: {
      business_status: "OPERATIONAL", is_published: true,
      borough: { not: null },
      neighborhood: { not: null },
    },
    having: { id: { _count: { gte: NEIGHBORHOOD_HUB_MIN_RESTAURANTS } } },
    _count: { id: true },
  })

  return results
    .filter((r) => r.borough && r.neighborhood)
    .map((r) => ({
      borough: boroughToSlug(r.borough!),
      neighborhood: neighborhoodToSlug(r.neighborhood!),
    }))
    .filter((params) => !isRedirectedNeighborhoodHubPath(`/nyc/${params.borough}/${params.neighborhood}/healthy-restaurants`))
}

export const revalidate = 86400

const getBoroughAndNeighborhood = cache(async function getBoroughAndNeighborhood(
  boroughSlug: string,
  neighborhoodSlug: string
) {
  const boroughName = BOROUGH_MAP[boroughSlug]
  if (!boroughName) return null

  const neighborhoods = await prisma.restaurant.findMany({
    where: { borough: boroughName, business_status: "OPERATIONAL", is_published: true, neighborhood: { not: null } },
    select: { neighborhood: true },
    distinct: ["neighborhood"],
  })

  const matchedNeighborhood = neighborhoods
    .map((n) => n.neighborhood!)
    .find((n) => neighborhoodToSlug(n) === neighborhoodSlug)

  if (!matchedNeighborhood) return null
  return { boroughName, neighborhoodName: matchedNeighborhood }
})

export async function generateMetadata({
  params,
}: {
  params: Promise<{ borough: string; neighborhood: string }>
}): Promise<Metadata> {
  const { borough, neighborhood } = await params
  const resolved = await getBoroughAndNeighborhood(borough, neighborhood)
  if (!resolved) return { title: "Not Found" }

  const canonicalUrl = getCanonicalUrl(`/nyc/${borough}/${neighborhood}/healthy-restaurants`)
  const stats = await gradeStatsFor({
    borough: resolved.boroughName,
    neighborhood: resolved.neighborhoodName,
  })
  const snapshot = await getDirectorySnapshot()
  const year = (snapshot.lastPublishAt ?? new Date()).getUTCFullYear()
  const title = neighborhoodHubTitle(resolved.neighborhoodName, resolved.boroughName, stats.gradeA, year)
  const dataMonth = shortMonth(snapshot.latestInspectionAt)
  const description = fitDescription(
    [
      `${stats.count.toLocaleString("en-US")} healthy restaurants in ${resolved.neighborhoodName}, ${spokenBorough(resolved.boroughName)}: ${stats.gradeA.toLocaleString("en-US")} hold a NYC DOHMH Grade A.`,
    ],
    [
      dataMonth ? `Compare grades, ratings and hours. Data as of ${dataMonth}.` : "Compare grades, ratings and hours.",
      dataMonth ? `Data as of ${dataMonth}.` : "",
    ].filter(Boolean)
  )
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: { title, description, url: canonicalUrl, type: "website" },
    robots: { index: true, follow: true },
  }
}

export default async function NeighborhoodPage({
  params,
}: {
  params: Promise<{ borough: string; neighborhood: string }>
}) {
  const { borough: boroughSlug, neighborhood: neighborhoodSlug } = await params
  const resolved = await getBoroughAndNeighborhood(boroughSlug, neighborhoodSlug)
  if (!resolved) notFound()

  const { boroughName, neighborhoodName } = resolved

  const listedWhere = {
    borough: boroughName,
    neighborhood: neighborhoodName,
    business_status: "OPERATIONAL" as const,
    is_published: true,
  }
  const [restaurantRows, stats, ratingAgg, gradeACount, snapshot, nameCounts] = await Promise.all([
    prisma.restaurant.findMany({
      where: listedWhere,
      orderBy: [{ priorityRank: "desc" }, { rating: "desc" }, { reviews: "desc" }],
    }),
    prisma.restaurant.aggregate({
      where: listedWhere,
      _count: { id: true },
    }),
    prisma.restaurant.aggregate({
      where: { ...listedWhere, rating: { gt: 0 } },
      _avg: { rating: true },
    }),
    prisma.restaurant.count({
      where: { ...listedWhere, ...(await currentGradeAWhere()) },
    }),
    getDirectorySnapshot(),
    getSharedDisplayNameCounts(),
  ])
  const restaurants = await withPartnerStatus(restaurantRows)
  const avgRating = roundAverage(ratingAgg._avg.rating)

  if (restaurants.length < NEIGHBORHOOD_HUB_MIN_RESTAURANTS) notFound()

  const gradedCount = restaurants.filter((row) => row.inspection_grade === "A" || row.inspection_grade === "B" || row.inspection_grade === "C").length
  const factsGradeA = restaurants.filter((row) => isCurrentGradeA(row)).length
  const factsGradeB = restaurants.filter((row) => row.inspection_grade === "B").length
  const factsGradeC = restaurants.filter((row) => row.inspection_grade === "C").length
  const listingUpdated = hubStamp(restaurants)
  const hubPath = `/nyc/${boroughSlug}/${neighborhoodSlug}/healthy-restaurants`
  const pageUpdated = pageFreshnessDate(hubPath, listingUpdated) ?? listingUpdated
  const inspectedCount = restaurants.filter((row) => parseInspectionDate(row.inspection_date) != null).length
  const nearby = await getNearbyNeighborhoodLinks(boroughName, neighborhoodName)
  const taggedCount = restaurants.filter((row) => row.dietary_tags?.trim()).length

  // Gate for the contextual-links block below. Memoised — see neighborhood-hubs.ts.
  const validHubs = await getBuiltNeighborhoodHubs()

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
  const dietLinks = NEIGHBORHOOD_DIET_TAGS.map((tag) => ({
    tag,
    count: restaurants.filter((row) => effectiveDietaryTags(row.slug, row.dietary_tags).includes(tag)).length,
  }))

  // Card grid is the curated Top N. The link list below keeps organic order.
  const CARD_LIMIT = 24
  const picks = selectTopPicks(restaurants, CARD_LIMIT)

  // Answer capsule: the first three to five current Grade A picks, each with the
  // date of that inspection, then the directory's data-as-of date. Hubs with
  // fewer than three current Grade A picks keep the count capsule.
  const gradeAPicks = picks
    .filter((row) => isCurrentGradeA(row))
    .map((row) => ({
      name: displayListingName(row.name, row.address, nameCounts),
      inspectedOn: currentInspectionStatus(row).dateLong ?? "",
    }))
    .filter((row) => row.inspectedOn)
  const capsule = gradeACapsule({
    neighborhood: neighborhoodName,
    listings: gradeAPicks,
    graded: gradedCount,
    gradeA: factsGradeA,
    dataAsOf: snapshot.latestInspectionLabel,
  }) ?? neighborhoodCapsule({
    neighborhood: neighborhoodName,
    count: restaurants.length,
    graded: gradedCount,
    gradeA: factsGradeA,
    latestMonth: snapshot.latestInspectionMonth,
    tagged: taggedCount,
  })

  // ItemList publishes the curated excerpt, not the unfiltered organic head.
  const schemaItems = picks.slice(0, 10)

  const itemListJsonLd = buildHubItemList({
    name: `Healthy Restaurants in ${neighborhoodName}, ${boroughName}`,
    description: `${restaurants.length} healthy restaurants in ${neighborhoodName}, ${boroughName}, NYC`,
    siteUrl,
    restaurants: schemaItems,
  })

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />

      {/* ─── HERO ─── */}
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-7xl px-6 pb-10 pt-6">
          <TopicalBreadcrumb items={[
            { label: "Healthy Restaurants", href: "/healthy-restaurants" },
            { label: boroughName, href: `/nyc/${boroughSlug}/healthy-restaurants` },
            { label: neighborhoodName },
          ]} />

          <p className="eyebrow mt-6">
            Neighborhood
            <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-muted)" }}>
              {boroughName}, NYC
            </span>
          </p>

          <h1 className="display-1 mt-3">
            Healthy restaurants in {neighborhoodName}, {spokenBorough(boroughName)}
          </h1>
          <HubRecord
            place={`${neighborhoodName}, ${boroughName}`}
            urlPath={hubPath}
            total={restaurants.length}
            gradeA={factsGradeA}
            gradeB={factsGradeB}
            gradeC={factsGradeC}
            updated={listingUpdated}
            pageUpdated={pageUpdated}
            mode="all"
          />

          <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
            {capsule}
          </p>
          <InspectionRefreshStamp path={hubPath} />
          <p className="mt-4 text-sm" style={{ maxWidth: "62ch" }}>
            <ClaimListingCta source="neighborhood_hub">{LIST_CLAIM_LABEL}</ClaimListingCta>
          </p>
          <HostKitchenMention restaurants={restaurants} />
          <h2 className="h2-serif mt-8">How many Grade A restaurants are in {neighborhoodName}?</h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
            {gradedCount === 0
              ? `None of the ${restaurants.length.toLocaleString("en-US")} published restaurants in ${neighborhoodName} has a matched NYC DOHMH letter grade.`
              : `${factsGradeA.toLocaleString("en-US")} of ${gradedCount.toLocaleString("en-US")} graded restaurants in ${neighborhoodName} hold Grade A. The share is among graded listings, not every published row.`}
          </p>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
            The citywide list is{" "}
            <a href="/healthy-restaurants/grade-a" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              Grade A restaurants in New York City
            </a>
            . The city explains how letter grades work on the{" "}
            <a href="https://www.nyc.gov/site/doh/services/restaurant-grades.page" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }} rel="noopener">
              NYC Health restaurant grades page
            </a>
            .
          </p>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
            To compare {neighborhoodName} with other parts of the city, see{" "}
            <Link href="/guides/best-healthy-neighborhoods-nyc" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              the best healthy neighborhoods in NYC
            </Link>
            .
          </p>
          {neighborhoodSlug === "lower-east-side" ? (
            <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
              {lowerEastSideNote(neighborhoodName, restaurants)}
            </p>
          ) : null}
          {spotlightListing(neighborhoodSlug, restaurants)}
          <NeighborhoodGradeContext neighborhood={neighborhoodName} borough={boroughName} />
          <h2 className="h2-serif mt-8">Which diets are tagged in {neighborhoodName}?</h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
            {taggedCount === 0
              ? `None of the published restaurants in ${neighborhoodName} carries a dietary tag. Tags are applied only when a kitchen identifies with that diet.`
              : `${taggedCount.toLocaleString("en-US")} of ${restaurants.length.toLocaleString("en-US")} published restaurants in ${neighborhoodName} carry at least one dietary tag.`}
          </p>

          {/* Inline stats */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span style={{ color: "var(--color-text)" }}>
              <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>Restaurants</span>
              <span className="tabular font-semibold">{stats._count.id.toLocaleString()}</span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-text)" }}>
              <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>Avg rating</span>
              <span className="tabular font-semibold">
                {formatAverageRating(avgRating)}
              </span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-text)" }}>
              <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>Grade A</span>
              <span className="tabular font-semibold">{gradeACount.toLocaleString()}</span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--color-muted)" }}>·</span>
            <span
              className="eyebrow inline-flex items-center gap-1"
              style={{ color: "var(--color-muted)" }}
            >
              <span>Data as of</span>
              <span style={{ textTransform: "none", letterSpacing: 0, fontFamily: "var(--font-body)", fontWeight: 500 }}>
                <DirectoryAsOf variant="month" />
              </span>
            </span>
          </div>

          <LocalInspectionFacts
            place={neighborhoodName}
            published={restaurants.length}
            gradeA={factsGradeA}
            gradeB={factsGradeB}
            gradeC={factsGradeC}
            graded={gradedCount}
            inspected={inspectedCount}
            dataDate={listingUpdated ? formatLongDate(listingUpdated) : null}
          />
          <NearbyNeighborhoods links={nearby} />

          {boroughSlug === "queens" && neighborhoodSlug === "jackson-heights" ? (
            <JacksonHeightsSouthAsian
              restaurants={restaurants.map((row) => ({ name: row.name, slug: row.slug, type: row.type }))}
              published={restaurants.length}
              graded={gradedCount}
              gradeA={factsGradeA}
            />
          ) : null}

          {/* Quick filters — homepage callout pattern */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-2">
            <Link
              href={hrefWithQuery("/search", { borough: boroughName, neighborhood: neighborhoodName, open: "true" })}
              className="callout"
            >
              <span className="callout-initial">O<span style={{ color: "var(--color-muted)" }}>.</span></span>
              <span className="callout-label">Open right now</span>
              <span className="callout-pulse" aria-hidden="true" />
            </Link>
            <Link
              href={
                gradeACount >= 5
                  ? `/nyc/${boroughSlug}/${neighborhoodSlug}/grade-a-restaurants`
                  : `/nyc/${boroughSlug}/grade-a-restaurants`
              }
              className="callout"
            >
              <span className="callout-initial">A<span style={{ color: "var(--color-muted)" }}>.</span></span>
              <span className="callout-label">Grade A only</span>
            </Link>
          </div>
        </div>
      </header>

      {boroughSlug === "brooklyn" && neighborhoodSlug === "williamsburg" ? <WilliamsburgGradeShort /> : null}

      <PilotGradeALinks
        path={hubPath}
        borough={boroughName}
        neighborhood={neighborhoodName}
      />

      <main className="mx-auto max-w-7xl px-6 py-12">
        {/* ─── Restaurant grid ─── */}
        <div className="mb-12">
          <p className="eyebrow">Listings</p>
          <h2 className="h2-serif mt-2">Top {picks.length} spots</h2>
          <p className="dek mt-2" style={{ fontSize: "0.95rem" }}>
            {TOP_PICKS_EXPLAINER}
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {picks.map((r, i) => (
              <RestaurantCard key={r.id} restaurant={withUsablePhoto(r)} displayName={displayListingName(r.name, r.address, nameCounts)} priority={i === 0} gradeLinkLabel="NYC DOHMH grade" shownGrade={displayedGradeCode(r)} />
            ))}
          </div>
        </div>

        {/* ─── Full directory link list ───
             Server-rendered plain anchors covering every published restaurant
             in this neighbourhood, including the ones already shown as cards.
             Exists so restaurants ranked below the card cap still receive a
             crawlable internal link from their own neighbourhood hub.
             No RestaurantCard, no images, no client component, no JS. */}
        {restaurants.length > CARD_LIMIT && (
          <section
            className="mt-16 border-t pt-10"
            style={{ borderTopColor: "var(--hairline)" }}
          >
            <p className="eyebrow">Full directory</p>
            <h2 className="h2-serif mt-2">
              All {restaurants.length} healthy restaurants in {neighborhoodName}
            </h2>
            <p className="dek mt-2" style={{ fontSize: "0.95rem" }}>
              Every published listing in {neighborhoodName}, including the{" "}
              {picks.length} featured above.{" "}
              <Link href={`/nyc/${boroughSlug}/${neighborhoodSlug}/restaurants`} style={{ color: "var(--color-jade)" }}>
                All restaurants in {neighborhoodName}
              </Link>
              .
            </p>
            <ul
              className="mt-6"
              style={{
                columnWidth: "260px",
                columnGap: "2rem",
                listStyle: "none",
                padding: 0,
                margin: 0,
              }}
            >
              {restaurants.map((r) => (
                <li
                  key={r.id}
                  style={{ breakInside: "avoid", padding: "0.4rem 0" }}
                >
                  <a
                    href={`/restaurants/${r.slug}`}
                    style={{
                      fontFamily: "var(--font-body)",
                      fontSize: "0.9375rem",
                      lineHeight: 1.45,
                      color: "var(--color-forest)",
                      textDecoration: "none",
                    }}
                  >
                    {r.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Paid slot sits below the organic list and is not part of ItemList JSON-LD. */}
        <NeighborhoodSponsorSlot neighborhoodSlug={neighborhoodSlug} />
        <OwnerPartnerPricing path={hubPath} place={neighborhoodName} />

        {/* ─── Diet sub-links ─── */}
        <section
          className="mt-16 border-t pt-10"
          style={{ borderTopColor: "var(--hairline)" }}
        >
          <p className="eyebrow">Browse by diet</p>
          <h2 className="h2-serif mt-2">
            Dietary options in {neighborhoodName}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {dietLinks.map(({ tag, count }) => (
              <Link
                key={tag}
                href={
                  count >= COMBO_MIN_RESTAURANTS
                    ? neighborhoodDietPath(boroughName, neighborhoodName, tag)
                    : `/healthy-restaurants/${tag}`
                }
                className="group block border p-5 transition-colors"
                style={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "var(--hairline)",
                  borderRadius: "4px",
                }}
              >
                <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
                  Dietary
                </p>
                <p
                  className="mt-2"
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "1.0625rem",
                    fontWeight: 700,
                    lineHeight: 1.2,
                    color: "var(--color-forest)",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {formatDietaryTag(tag)} in {neighborhoodName}
                </p>
                <p
                  className="eyebrow mt-2 inline-flex items-center gap-1.5"
                  style={{ color: "var(--color-jade)" }}
                >
                  {count >= COMBO_MIN_RESTAURANTS
                    ? `${count.toLocaleString("en-US")} in ${neighborhoodName}`
                    : `${count.toLocaleString("en-US")} here · citywide list`}
                  <span aria-hidden="true">→</span>
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* ─── Contextual links ─── */}
      <div className="mx-auto max-w-3xl px-6 pb-12">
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
          {placeIntro({
            place: neighborhoodName,
            borough: boroughName,
            count: restaurants.length,
            gradeA: gradeACount,
            gradeB: restaurants.filter((row) => row.inspection_grade === "B").length,
            gradeC: restaurants.filter((row) => row.inspection_grade === "C").length,
            latestMonth: snapshot.latestInspectionLabel,
            diets: dietLinks.map((link) => ({ label: link.tag, count: link.count })),
          }).map((paragraph) => (
            <span key={paragraph.slice(0, 40)}>{paragraph} </span>
          ))}
        </p>
        <ContextualLinks
          intro="Explore further:"
          links={getNeighborhoodContextualLinks(neighborhoodName, boroughName, validHubs)}
        />
      </div>

      {/* ─── About this data ─── */}
      <div className="mx-auto max-w-3xl px-6 pb-12">
        <AboutThisData
          variant="hub"
          restaurantCount={restaurants.length}
          gradeACount={gradeACount}
         
          borough={boroughName}
        />
      </div>

      {/* ─── FAQ ─── */}
      <FAQSection
        faqs={[
          {
            question: `Which published restaurants in ${neighborhoodName} have the highest stored rating?`,
            answer: (() => {
              const rated = restaurants
                .filter((row) => (row.rating ?? 0) > 0 && (row.reviews ?? 0) > 0)
                .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviews ?? 0) - (a.reviews ?? 0))
                .slice(0, 3)
              if (rated.length === 0) return ""
              return `The highest stored ratings are ${rated.map((row) => `${row.name} (${row.rating?.toFixed(1)}/5 from ${row.reviews} reviews)`).join("; ")}. The top picks elsewhere on the page follow grade, editorial priority, rating, and review depth, and leave out Grade C.`
            })(),
          },
          {
            question: `How many listings in ${neighborhoodName} carry the vegan tag?`,
            answer: (() => {
              const vegan = restaurants.filter((row) => effectiveDietaryTags(row.slug, row.dietary_tags).includes("vegan"))
              if (vegan.length === 0) return ""
              const names = vegan.slice(0, 3).map((row) => row.name).join(", ")
              return `${vegan.length} of ${restaurants.length} listings in ${neighborhoodName} carry the vegan tag${names ? `: ${names}` : ""}.`
            })(),
          },
          {
            question: `How many restaurants in ${neighborhoodName} hold Grade A?`,
            answer: gradeACount === 0 ? "" : `${gradeACount} of ${restaurants.length} published restaurants in ${neighborhoodName} hold a NYC DOHMH Grade A.`,
          },
          {
            question: `How many healthy restaurants are in ${neighborhoodName}?`,
            answer: `${restaurants.length} published restaurants are listed in ${neighborhoodName}, ${boroughName}.`,
          },
          ...(boroughSlug === "queens" && neighborhoodSlug === "jackson-heights"
            ? jacksonHeightsFaqs({
                graded: gradedCount,
                gradeA: factsGradeA,
              })
            : []),
        ].filter((faq) => faq.answer)}
        heading={`Healthy Restaurants in ${neighborhoodName}: FAQ`}
        subheading={`Common questions about dining in ${neighborhoodName}, ${boroughName}.`}
      />
      <WeeklyGradeAPicks
        placement="neighborhood"
        sourcePath={`/nyc/${boroughSlug}/${neighborhoodSlug}/healthy-restaurants`}
      />
    </>
  )
}

function NearbyNeighborhoods({ links }: { links: NearbyNeighborhoodLink[] }) {
  if (links.length === 0) return null
  return (
    <section className="mt-10" aria-labelledby="nearby-neighborhoods">
      <h2 id="nearby-neighborhoods" className="h2-serif">Nearby neighborhoods</h2>
      <ul className="mt-4 flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function lowerEastSideNote(
  neighborhoodName: string,
  restaurants: Array<{ name: string; inspection_grade: string | null; latest_inspection_date?: string | null }>
): string {
  const gradeA = restaurants.filter((row) => isCurrentGradeA(row))
  const named = gradeA.slice(0, 3).map((row) => row.name)
  const names = named.length <= 1
    ? named[0] ?? ""
    : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`
  return `The Lower East Side hub is the published set matched to ${neighborhoodName}, separate from the East Village and Chinatown hubs. ${gradeA.length.toLocaleString("en-US")} of ${restaurants.length.toLocaleString("en-US")} listings on this page hold Grade A${names ? `, including ${names}` : ""}.`
}

function spotlightListing(
  neighborhoodSlug: string,
  restaurants: Array<{ name: string; slug: string }>
) {
  const match = restaurants.find((row) =>
    (neighborhoodSlug === "rego-park" && row.slug === "90-30-metropolitan-avenue")
    || (neighborhoodSlug === "bedford-stuyvesant" && row.slug === "peaches-lewis")
  )
  if (!match) return null
  return (
    <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
      <a href={`/restaurants/${match.slug}`} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
        {match.name}
      </a>
      {" "}is a published listing in this neighborhood.
    </p>
  )
}
