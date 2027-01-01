import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { prisma } from "@/lib/db"
import { boroughToSlug } from "@/lib/utils"
import { displayListingName } from "@/lib/listing-display-name"
import { normalizeDisplayDashes } from "@/lib/display-dashes"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import { getCanonicalUrl } from "@/config/seo"
import { DIET_CONFIG, COMBO_MIN_RESTAURANTS } from "@/config/dietary-tags"
import RestaurantCard from "@/components/restaurant-card"
import { withUsablePhoto } from "@/lib/photo-url"
import { displayedGradeCode } from "@/lib/current-inspection-status"
import FAQSection from "@/components/faq-section"
import ContextualLinks from "@/components/contextual-links"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import { ANCHOR_TEXT, DIET_HUB_CROSSLINKS } from "@/lib/internal-links"
import AboutThisData from "@/components/about-this-data"
import { withPartnerStatus } from "@/lib/partner-status-db"
import { formatAverageRating, roundAverage } from "@/lib/ratings"
import DirectoryAsOf from "@/components/directory-as-of"
import InspectionRefreshStamp from "@/components/inspection-refresh-stamp"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { latestStamp, listingStamp } from "@/lib/listing-stamp"
import { gradeStatsFor } from "@/lib/hub-grade-stats"
import { dietCtrDescription, dietCtrTitle, dietHubTitle, fitDescription, halalHubDescription, halalHubTitle, kosherHealthGradesDescription, kosherHealthGradesTitle, LOW_CALORIE_NEAR_ME_LEAD, lowCalorieNearMeDescription, lowCalorieNearMeTitle, shortMonth } from "@/lib/seo-titles"
import { calorieMenuParts, dietFaqs, dietIntro, kosherGradeFaqs, lowCalorieNearMeFaqs, NYC_CALORIE_LABELING_URL, pluralVerb } from "@/lib/hub-copy"
import { veganBestFaq } from "@/lib/vegan-best-faq"
import { glutenFreeBestFaq } from "@/lib/gluten-free-best-faq"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { getDirectorySnapshot } from "@/lib/directory-snapshot"
import { dietCapsule } from "@/lib/answer-capsule"
import { selectTopPicks, TOP_PICKS_EXPLAINER } from "@/lib/top-picks"
import { buildHubItemList, dohmhInspectionDataset } from "@/lib/schema"
import WeeklyGradeAPicks from "@/components/weekly-grade-a-picks"
import { ClaimListingCta } from "@/components/product-ctas"
import { LIST_CLAIM_LABEL } from "@/lib/partner-entry"
import PublisherAttribution from "@/components/publisher-attribution"
import { showsPublisherAttribution } from "@/lib/publisher-attribution"
import HubOwnerCallout from "@/components/hub-owner-callout"
import { listNeighborhoodDietCombos, neighborhoodDietPath, topNeighborhoodDietHubs } from "@/lib/neighborhood-diet"
import PilotGradeALinks from "@/components/pilot-grade-a-links"
import { filterRowsByEffectiveTag, KOSHER_COMPASS_NYC_URL } from "@/lib/kosher-tag"
import KosherCertificationNote from "@/components/kosher-certification-note"

const THIN_DIET_DATA_DATE = new Set(["keto", "paleo", "raw-food"])

/**
 * Keto, paleo, and raw-food often have no matched inspection day, so their
 * sitemap lastmod is the directory data date. Use that same day in JSON-LD.
 * Do not fall through to the build clock.
 */
function inspectionDayLabel(iso: string | null): string | null {
  if (!iso) return null
  const date = parseInspectionDate(iso)
  return date ? formatLongDate(date) : null
}

function schemaDateModified(tag: string, hubStamp: Date | undefined, directoryDate: Date | null): string | undefined {
  const date = THIN_DIET_DATA_DATE.has(tag) ? directoryDate ?? hubStamp : hubStamp
  return date ? date.toISOString().slice(0, 10) : undefined
}

export async function generateStaticParams() {
  return Object.keys(DIET_CONFIG).map((tag) => ({ "diet-type": tag }))
}

export const revalidate = 86400

export async function generateMetadata({
  params,
}: {
  params: Promise<{ "diet-type": string }>
}): Promise<Metadata> {
  const { "diet-type": tag } = await params
  const config = DIET_CONFIG[tag]
  if (!config) return { title: "Not Found" }

  const canonicalUrl = getCanonicalUrl(`/healthy-restaurants/${tag}`)
  const [stats, snapshot, boroughs] = await Promise.all([
    gradeStatsFor({ dietary_tags: { contains: tag } }),
    getDirectorySnapshot(),
    tag === "kosher"
      ? prisma.restaurant.findMany({
          where: {
            is_published: true,
            business_status: "OPERATIONAL",
            dietary_tags: { contains: tag },
            borough: { not: null },
          },
          select: { slug: true, dietary_tags: true, borough: true },
        }).then((rows) => {
          const counts = new Map<string, number>()
          for (const row of filterRowsByEffectiveTag(rows, "kosher")) {
            if (!row.borough) continue
            counts.set(row.borough, (counts.get(row.borough) ?? 0) + 1)
          }
          return [...counts.entries()].map(([borough, id]) => ({ borough, _count: { id } }))
        })
      : prisma.restaurant.groupBy({
          by: ["borough"],
          where: {
            is_published: true,
            business_status: "OPERATIONAL",
            dietary_tags: { contains: tag },
            borough: { not: null },
          },
          _count: { id: true },
        }),
  ])
  const year = (snapshot.lastPublishAt ?? new Date()).getUTCFullYear()
  const ctrDiet = tag === "gluten-free" || tag === "vegetarian"
  const title = tag === "kosher"
    ? kosherHealthGradesTitle(stats.gradeA, stats.graded)
    : tag === "low-calorie"
      ? lowCalorieNearMeTitle(stats.gradeA, stats.count)
      : tag === "halal"
        ? halalHubTitle(stats.count, stats.gradeA)
        : ctrDiet
          ? dietCtrTitle(config.label, stats.gradeA, stats.count)
          : dietHubTitle(config.label, stats.count, stats.gradeA, year)
  const dataMonth = shortMonth(snapshot.latestInspectionAt)
  const split = boroughs
    .filter((row) => row.borough && row._count.id > 0)
    .sort((a, b) => b._count.id - a._count.id)
    .map((row) => `${row.borough} ${row._count.id.toLocaleString("en-US")}`)
    .join(", ")
  const description = tag === "low-calorie"
    ? lowCalorieNearMeDescription({ gradeA: stats.gradeA, latestDate: inspectionDayLabel(stats.latestIso) })
    : tag === "kosher"
    ? kosherHealthGradesDescription({ count: stats.count, gradeA: stats.gradeA, graded: stats.graded })
    : tag === "halal"
    ? halalHubDescription({ count: stats.count, gradeA: stats.gradeA, graded: stats.graded, split, dataMonth })
    : ctrDiet
    ? dietCtrDescription(config.label, stats.count, stats.gradeA)
    : fitDescription(
        [
          `${stats.count.toLocaleString("en-US")} ${config.label.toLowerCase()} restaurants in NYC${split ? `: ${split}` : ""}.`,
          stats.graded > 0
            ? `${stats.gradeA.toLocaleString("en-US")} of ${stats.graded.toLocaleString("en-US")} graded hold a NYC DOHMH Grade A${stats.gradeC > 0 ? `, ${stats.gradeC.toLocaleString("en-US")} hold a C` : ""}.`
            : "",
        ].filter(Boolean),
        [dataMonth ? `Data as of ${dataMonth}.` : ""].filter(Boolean)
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
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: tag === "kosher" || tag === "low-calorie" ? title : `${config.label} Restaurants in NYC` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true },
    },
  }
}

export default async function DietTypePage({
  params,
}: {
  params: Promise<{ "diet-type": string }>
}) {
  const { "diet-type": tag } = await params
  const config = DIET_CONFIG[tag]
  if (!config) notFound()

  const crossLinks = DIET_HUB_CROSSLINKS[tag]

  const listedWhere = {
    business_status: "OPERATIONAL" as const,
    is_published: true,
    dietary_tags: { contains: tag },
  }
  const [restaurantRowsRaw, gradeSplit, snapshot, dietCombos] = await Promise.all([
    // Full ordered set, then selectTopPicks. A take: 24 here would keep a
    // Grade C or unrated row that sorts first and drop a later Grade A.
    prisma.restaurant.findMany({
      where: listedWhere,
      orderBy: [{ priorityRank: "desc" }, { rating: "desc" }, { reviews: "desc" }],
    }),
    gradeStatsFor({ dietary_tags: { contains: tag } }),
    getDirectorySnapshot(),
    tag === "halal" ? listNeighborhoodDietCombos() : Promise.resolve([]),
  ])
  const restaurantRows = tag === "kosher" ? filterRowsByEffectiveTag(restaurantRowsRaw, "kosher") : restaurantRowsRaw
  const totalCount = restaurantRows.length
  const boroughCountMap = new Map<string, number>()
  for (const row of restaurantRows) {
    if (!row.borough) continue
    boroughCountMap.set(row.borough, (boroughCountMap.get(row.borough) ?? 0) + 1)
  }
  const boroughBreakdown = [...boroughCountMap.entries()]
    .map(([borough, id]) => ({ borough, _count: { id } }))
    .sort((a, b) => b._count.id - a._count.id)
  const ratedRows = restaurantRows.filter((row) => (row.rating ?? 0) > 0)
  const ratingAgg = {
    _avg: {
      rating: ratedRows.length
        ? ratedRows.reduce((sum, row) => sum + (row.rating ?? 0), 0) / ratedRows.length
        : null,
    },
  }
  const neighborhoodCountMap = new Map<string, { neighborhood: string; borough: string; id: number }>()
  for (const row of restaurantRows) {
    if (!row.neighborhood || !row.borough) continue
    const key = `${row.borough}::${row.neighborhood}`
    const current = neighborhoodCountMap.get(key) ?? { neighborhood: row.neighborhood, borough: row.borough, id: 0 }
    current.id += 1
    neighborhoodCountMap.set(key, current)
  }
  const neighborhoodBreakdown = [...neighborhoodCountMap.values()]
    .map((row) => ({ neighborhood: row.neighborhood, borough: row.borough, _count: { id: row.id } }))
    .sort((a, b) => b._count.id - a._count.id)
    .slice(0, tag === "low-calorie" ? 20 : 1)
  const halalNeighborhoodHubs = tag === "halal" ? topNeighborhoodDietHubs(dietCombos, "halal") : []
  const [partnerRows, nameCounts] = await Promise.all([
    withPartnerStatus(restaurantRows),
    getSharedDisplayNameCounts(),
  ])
  const restaurants = selectTopPicks(partnerRows, 24)
  const hubStamp = latestStamp(restaurantRows.map((row) => listingStamp(row)))
  const topHood = neighborhoodBreakdown[0]
  const topNeighborhood = topHood?.neighborhood && topHood.borough
    ? { name: topHood.neighborhood, borough: topHood.borough, count: topHood._count.id }
    : null
  const capsule = dietCapsule({
    label: config.label,
    count: totalCount,
    gradeA: gradeSplit.gradeA,
    gradeB: gradeSplit.gradeB,
    gradeC: gradeSplit.gradeC,
    latestMonth: snapshot.latestInspectionMonth,
  })
  const lowCalorieDate = tag === "low-calorie" ? inspectionDayLabel(gradeSplit.latestIso) : null
  const nearBoroughs = boroughBreakdown
    .filter((row) => row.borough && row._count.id > 0)
    .map((row) => ({ name: row.borough as string, count: row._count.id }))
  const nearNeighborhoods = neighborhoodBreakdown
    .filter((row) => row.neighborhood && row.borough && row._count.id > 0)
    .map((row) => ({ name: row.neighborhood as string, borough: row.borough as string, count: row._count.id }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name) || a.borough.localeCompare(b.borough))
  const calorieCopy = calorieMenuParts()
  const sharedFaqs = tag === "low-calorie"
    ? lowCalorieNearMeFaqs({
        count: totalCount,
        gradeA: gradeSplit.gradeA,
        gradeB: gradeSplit.gradeB,
        gradeC: gradeSplit.gradeC,
        graded: gradeSplit.graded,
        boroughs: nearBoroughs,
        neighborhoods: nearNeighborhoods,
        latestDate: lowCalorieDate,
      })
    : tag === "kosher"
      ? kosherGradeFaqs({
          count: totalCount,
          gradeA: gradeSplit.gradeA,
          gradeB: gradeSplit.gradeB,
          gradeC: gradeSplit.gradeC,
          graded: gradeSplit.graded,
        })
      : dietFaqs({
          label: config.label,
          place: "NYC",
          count: totalCount,
          gradeA: gradeSplit.gradeA,
          graded: gradeSplit.graded,
          topBorough: boroughBreakdown[0]?.borough
            ? { name: boroughBreakdown[0].borough, count: boroughBreakdown[0]._count.id }
            : null,
          topNeighborhood: topNeighborhood,
          policy: `We tag a restaurant ${config.label.toLowerCase()} only when it identifies that way or has substantial ${config.label.toLowerCase()} menu coverage. A single dish is not enough, and a missing grade is not a dietary claim.`,
        })
  // Shared diet template. These exact questions stay on their diet hubs.
  let faqs = sharedFaqs
  if (tag === "vegan") {
    faqs = [
      veganBestFaq({
        count: totalCount,
        gradeA: gradeSplit.gradeA,
        graded: gradeSplit.graded,
        names: restaurants
          .filter((row) => displayedGradeCode(row) === "A")
          .map((row) => displayListingName(row.name, row.address, nameCounts)),
      }),
      ...sharedFaqs,
    ]
  }
  if (tag === "gluten-free") {
    faqs = [
      glutenFreeBestFaq({
        count: totalCount,
        gradeA: gradeSplit.gradeA,
        graded: gradeSplit.graded,
        names: restaurants
          .filter((row) => displayedGradeCode(row) === "A")
          .map((row) => displayListingName(row.name, row.address, nameCounts)),
      }),
      ...sharedFaqs,
    ]
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"

  const roundedAvg = roundAverage(ratingAgg._avg.rating)

  const hubName = tag === "kosher"
    ? "Kosher Restaurant Health Grades NYC"
    : tag === "low-calorie"
      ? LOW_CALORIE_NEAR_ME_LEAD
      : `${config.label} Restaurants in NYC`
  const itemListJsonLd = buildHubItemList({
    name: hubName,
    description: tag === "kosher"
      ? gradeSplit.graded > 0
        ? `${gradeSplit.gradeA.toLocaleString("en-US")} of ${gradeSplit.graded.toLocaleString("en-US")} graded kosher restaurants hold a NYC DOHMH Grade A`
        : "No published kosher restaurant has a matched NYC DOHMH letter grade"
      : `${totalCount} ${config.label.toLowerCase()} restaurants in New York City`,
    siteUrl,
    restaurants: restaurants.slice(0, 10),
  })

  const schemaModified = schemaDateModified(tag, hubStamp, snapshot.latestInspectionAt)
  const datasetJsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: tag === "kosher"
      ? "Kosher Restaurant Health Grades NYC"
      : `${config.label} Restaurants in NYC: ${config.label} Certification & Health Grade Data`,
    description: tag === "kosher"
      ? gradeSplit.graded > 0
        ? `Kosher restaurant health grades in NYC: ${gradeSplit.gradeA.toLocaleString("en-US")} of ${gradeSplit.graded.toLocaleString("en-US")} graded published listings hold a NYC DOHMH Grade A. A tag is not a certification, and a missing grade is not Grade A.`
        : `Kosher restaurant health grades in NYC: ${totalCount.toLocaleString("en-US")} published listings carry the kosher tag. None has a matched NYC DOHMH letter grade. A tag is not a certification.`
      : `Published ${config.label.toLowerCase()} listings in NYC: ${totalCount} restaurants, with the matched NYC DOHMH grade when one is stored. A tag is not a certification, and a missing grade is not Grade A.`,
    url: `${siteUrl}/healthy-restaurants/${tag}`,
    creator: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: dohmhInspectionDataset(),
    temporalCoverage: "2024/2026",
    spatialCoverage: { "@type": "Place", name: "New York City" },
    variableMeasured: [
      tag === "kosher" ? "Kosher tag" : `${config.label} certification`,
      "Health inspection grade",
      "Community rating",
      "Borough and neighborhood",
    ],
    keywords: tag === "kosher"
      ? [
          "kosher restaurant health grades",
          "NYC DOHMH grade",
          "NYC health inspection grades",
          "healthy restaurants NYC",
        ]
      : tag === "low-calorie"
        ? [
            "low calorie food near me",
            "low calorie restaurants NYC",
            "NYC health inspection grades",
            "healthy restaurants NYC",
          ]
        : [
            `${config.label.toLowerCase()} restaurants`,
            `${config.label.toLowerCase()} NYC`,
            "NYC health inspection grades",
            "healthy restaurants NYC",
          ],
    ...(schemaModified ? { dateModified: schemaModified } : {}),
  }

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
        <div className="mx-auto max-w-7xl px-6 pb-10 pt-6">
          <TopicalBreadcrumb items={[
            { label: "Healthy Restaurants", href: "/healthy-restaurants" },
            { label: config.label },
          ]} />

          <p className="eyebrow mt-6">
            Dietary tag
            <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-muted)" }}>
              {tag === "vegan" || !hubStamp ? <DirectoryAsOf /> : <span>Data as of {formatLongDate(hubStamp)}</span>}
            </span>
          </p>

          <h1 className="display-1 mt-3">
            {tag === "kosher"
              ? kosherHealthGradesTitle(gradeSplit.gradeA, gradeSplit.graded)
              : tag === "low-calorie"
                ? LOW_CALORIE_NEAR_ME_LEAD
                : `${config.label} restaurants in NYC`}
          </h1>
          <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
            {tag === "low-calorie"
              ? lowCalorieNearMeDescription({ gradeA: gradeSplit.gradeA, latestDate: lowCalorieDate })
              : tag === "kosher"
                ? kosherHealthGradesDescription({ count: totalCount, gradeA: gradeSplit.gradeA, graded: gradeSplit.graded })
                : capsule}
          </p>
          <InspectionRefreshStamp path={`/healthy-restaurants/${tag}`} />
          {showsPublisherAttribution(`/healthy-restaurants/${tag}`) ? (
            <PublisherAttribution />
          ) : null}
          <p className="mt-4 text-sm" style={{ maxWidth: "62ch" }}>
            <ClaimListingCta source="diet_hub">{LIST_CLAIM_LABEL}</ClaimListingCta>
          </p>
          {tag === "low-calorie" ? (
            <section className="mt-8" aria-labelledby="low-calorie-near">
              <h2 id="low-calorie-near" className="h2-serif">Find low calorie food near you</h2>
              <p className="mt-2 text-base leading-relaxed" style={{ maxWidth: "62ch", color: "var(--color-text)" }}>
                Each link opens the low-calorie page for that borough. The number is the published count.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {nearBoroughs.map((borough) => {
                  const href = borough.count >= COMBO_MIN_RESTAURANTS
                    ? `/nyc/${boroughToSlug(borough.name)}/low-calorie-restaurants`
                    : null
                  const card = (
                    <>
                      <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "1rem", lineHeight: 1.2, color: "var(--color-forest)" }}>
                        {borough.name}
                      </p>
                      <p className="tabular mt-1.5 text-xs" style={{ color: "var(--color-muted)" }}>
                        {borough.count.toLocaleString("en-US")} {borough.count === 1 ? "listing" : "listings"}
                      </p>
                    </>
                  )
                  const box = {
                    backgroundColor: "#FFFFFF",
                    borderColor: "var(--hairline)",
                    borderRadius: "4px",
                  }
                  return href ? (
                    <Link key={borough.name} href={href} className="block border p-4" style={box}>
                      {card}
                    </Link>
                  ) : (
                    <div key={borough.name} className="border p-4" style={box}>
                      {card}
                    </div>
                  )
                })}
              </div>
              {nearNeighborhoods.length > 0 ? (
                <>
                  <p className="eyebrow mt-6">Neighborhoods</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {nearNeighborhoods.slice(0, 6).map((hood) => (
                      <li
                        key={`${hood.borough}-${hood.name}`}
                        className="border px-3 py-2 text-sm"
                        style={{ backgroundColor: "#FFFFFF", borderColor: "var(--hairline)", borderRadius: "4px", color: "var(--color-text)" }}
                      >
                        <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, color: "var(--color-forest)" }}>{hood.name}</span>
                        <span style={{ color: "var(--color-muted)" }}> · {hood.borough}</span>
                        <span className="tabular"> · {hood.count.toLocaleString("en-US")} {hood.count === 1 ? "listing" : "listings"}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </section>
          ) : null}
          {tag === "kosher" ? (
            <p className="mt-4 text-lg leading-relaxed" style={{ maxWidth: "62ch", color: "var(--color-text)" }}>
              The dining guide lists{" "}
              <Link
                href="/guides/kosher-dining-nyc-guide"
                className="font-semibold underline underline-offset-2"
                style={{ color: "var(--color-jade)" }}
              >
                kosher restaurants in NYC
              </Link>
              {" "}by borough. This page is the NYC DOHMH grade breakdown for that set.
            </p>
          ) : null}
          <h2 className="h2-serif mt-8">
            {tag === "kosher"
              ? "How are the NYC DOHMH grades split?"
              : `How many ${config.label.toLowerCase()} restaurants hold a Grade A?`}
          </h2>
          <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
            {gradeSplit.graded === 0
              ? `None of the ${totalCount.toLocaleString("en-US")} published ${config.label.toLowerCase()} restaurants has a matched NYC DOHMH letter grade.`
              : `${gradeSplit.gradeA.toLocaleString("en-US")} of ${gradeSplit.graded.toLocaleString("en-US")} graded ${config.label.toLowerCase()} restaurants ${pluralVerb(gradeSplit.gradeA, "holds", "hold")} Grade A. ${gradeSplit.gradeB.toLocaleString("en-US")} ${pluralVerb(gradeSplit.gradeB, "holds", "hold")} Grade B and ${gradeSplit.gradeC.toLocaleString("en-US")} ${pluralVerb(gradeSplit.gradeC, "holds", "hold")} Grade C.`}
            {tag === "kosher" ? ` ${FOOD_SAFETY_SENTENCE}` : ""}
          </p>

          {/* What it is — quiet editorial pull, no green box */}
          <aside
            className="mt-6 border-l pl-5 py-1"
            style={{
              borderLeftWidth: "2px",
              borderLeftColor: "var(--color-jade)",
              maxWidth: "62ch",
            }}
          >
            <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
              What {config.label.toLowerCase()} means here
            </p>
            <p
              className="mt-2"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "1.0625rem",
                fontStyle: "italic",
                lineHeight: 1.55,
                color: "var(--color-text)",
              }}
            >
              {tag === "kosher"
                ? "Kosher restaurants prepare food in accordance with Jewish dietary law, which includes separation of meat and dairy, prohibition of pork and shellfish, and requirements for how meat is slaughtered and prepared. A kosher tag here means a named certifying agency is on file for the listing. It is not a certification this directory issues."
                : tag === "low-calorie"
                  ? "Restaurants tagged low-calorie in this directory explicitly market calorie-counted menu options, display calorie information, or specialize in lighter, portion-controlled dishes. A tag is not a calorie count for a dish."
                  : config.whatIs}
            </p>
          </aside>
          {tag === "kosher" ? (
            <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "62ch", color: "var(--color-text)" }}>
              For certification details, see the{" "}
              <a
                href={KOSHER_COMPASS_NYC_URL}
                className="font-semibold underline underline-offset-2"
                style={{ color: "var(--color-jade)" }}
              >
                Kosher Compass guide to kosher restaurants in New York City
              </a>
              .
            </p>
          ) : null}

          {tag === "low-calorie" ? (
            <section className="mt-8" aria-labelledby="calories-on-menus" style={{ maxWidth: "62ch" }}>
              <h2 id="calories-on-menus" className="h2-serif">Calories on NYC menus</h2>
              <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
                {calorieCopy.beforeLink}
                <a
                  href={NYC_CALORIE_LABELING_URL}
                  className="underline underline-offset-2"
                  style={{ color: "var(--color-jade)" }}
                >
                  {calorieCopy.linkText}
                </a>
                {calorieCopy.afterLink}
              </p>
            </section>
          ) : tag === "kosher" ? null : (
            <p className="dek mt-6" style={{ maxWidth: "62ch" }}>
              {dietIntro({
                label: config.label,
                place: "NYC",
                count: totalCount,
                gradeA: gradeSplit.gradeA,
                graded: gradeSplit.graded,
              })}
            </p>
          )}

          {tag === "low-calorie" || tag === "kosher" ? null : (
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
              {totalCount > 100
                ? `With ${totalCount} options across the city, ${config.label.toLowerCase()} dining in NYC is mainstream. The challenge isn't finding a restaurant: it's finding the right one.`
                : totalCount > 30
                  ? `${totalCount} restaurants may not sound like much for a city this size, but ${config.label.toLowerCase()} spots in NYC tend to be deliberate about what they serve. Quality over quantity.`
                  : `${totalCount} dedicated options: a smaller pool, which makes finding standouts easier. Each tagged with a health grade so you can compare apples to apples.`}
            </p>
          </aside>
          )}

          {/* Inline stats */}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span style={{ color: "var(--color-text)" }}>
              <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>Total</span>
              <span className="tabular font-semibold">{totalCount.toLocaleString()}</span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-text)" }}>
              <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>Boroughs</span>
              <span className="tabular font-semibold">{boroughBreakdown.filter((b) => b.borough).length}</span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-text)" }}>
              <span className="eyebrow mr-1.5" style={{ color: "var(--color-muted)" }}>Avg rating</span>
              <span className="tabular font-semibold">{formatAverageRating(roundedAvg)}</span>
            </span>
          </div>
        </div>
      </header>

      <PilotGradeALinks
        path={`/healthy-restaurants/${tag}`}
        dietTag={tag}
        powerPage={tag === "whole-foods"}
      />

      <main className="mx-auto max-w-7xl px-6 py-12">
        {/* ─── Restaurant grid ─── */}
        <div className="mb-12">
          <p className="eyebrow">Listings</p>
          <h2 className="h2-serif mt-2">
            {tag === "kosher"
              ? "Published kosher listings"
              : `Top ${Math.min(restaurants.length, 24)} ${config.label.toLowerCase()} restaurants`}
          </h2>
          <p className="dek mt-2" style={{ fontSize: "0.95rem" }}>
            {TOP_PICKS_EXPLAINER}
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {restaurants.map((r, i) => (
              <div key={r.id}>
                <RestaurantCard restaurant={withUsablePhoto(r)} displayName={displayListingName(r.name, r.address, nameCounts)} priority={i === 0} gradeLinkLabel="NYC DOHMH grade" shownGrade={displayedGradeCode(r)} showKosherCertification={tag === "kosher"} />
                {tag === "kosher" ? <KosherCertificationNote slug={r.slug} /> : null}
              </div>
            ))}
          </div>
        </div>

        {partnerRows.length > restaurants.length && (
          <section className="mt-16 border-t pt-10" style={{ borderTopColor: "var(--hairline)" }}>
            <p className="eyebrow">Full directory</p>
            <h2 className="h2-serif mt-2">
              All {partnerRows.length.toLocaleString("en-US")} published {config.label.toLowerCase()} restaurants
            </h2>
            <p className="dek mt-2" style={{ fontSize: "0.95rem" }}>
              Every published listing with this tag, including the {restaurants.length} featured above.
            </p>
            <ul
              className="mt-6"
              style={{ columnWidth: "260px", columnGap: "2rem", listStyle: "none", padding: 0, margin: 0 }}
            >
              {partnerRows.map((row) => (
                <li key={row.id} style={{ breakInside: "avoid", padding: "0.4rem 0" }}>
                  <a
                    href={`/restaurants/${row.slug}`}
                    style={{
                      fontFamily: "var(--font-body)",
                      fontSize: "0.9375rem",
                      lineHeight: 1.45,
                      color: "var(--color-forest)",
                      textDecoration: "none",
                    }}
                  >
                    {normalizeDisplayDashes(displayListingName(row.name, row.address, nameCounts))}
                  </a>
                  {tag === "kosher" ? <KosherCertificationNote slug={row.slug} className="mt-1 text-xs" /> : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ─── Borough breakdown ─── */}
        <section
          className="mt-16 border-t pt-10"
          style={{ borderTopColor: "var(--hairline)" }}
        >
          <p className="eyebrow">By borough</p>
          <h2 className="h2-serif mt-2">
            {config.label} restaurants across the five boroughs
          </h2>
          <p className="dek mt-2" style={{ fontSize: "0.95rem" }}>
            Boroughs with {COMBO_MIN_RESTAURANTS}+ listings get their own focused page.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {boroughBreakdown
              .filter((b) => b.borough)
              .map((b) => {
                const hasDedicatedHub = b._count.id >= COMBO_MIN_RESTAURANTS
                return (
                  <Link
                    key={b.borough}
                    href={
                      hasDedicatedHub
                        ? `/nyc/${boroughToSlug(b.borough!)}/${tag}-restaurants`
                        : `/nyc/${boroughToSlug(b.borough!)}/healthy-restaurants`
                    }
                    className="group block border p-4 transition-colors"
                    style={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "var(--hairline)",
                      borderRadius: "4px",
                    }}
                  >
                    <p
                      style={{
                        fontFamily: "var(--font-display)",
                        fontWeight: 700,
                        fontSize: "1rem",
                        lineHeight: 1.2,
                        letterSpacing: "-0.01em",
                        color: "var(--color-forest)",
                      }}
                    >
                      {b.borough}
                    </p>
                    <p
                      className="tabular mt-1.5 text-xs"
                      style={{ color: "var(--color-muted)" }}
                    >
                      {b._count.id} {b._count.id === 1 ? "restaurant" : "restaurants"}
                    </p>
                    {hasDedicatedHub && (
                      <p
                        className="eyebrow mt-2"
                        style={{ color: "var(--color-jade)" }}
                      >
                        Dedicated page →
                      </p>
                    )}
                  </Link>
                )
              })}
          </div>
        </section>

        {halalNeighborhoodHubs.length > 0 ? (
          <section className="mt-16 border-t pt-10" style={{ borderTopColor: "var(--hairline)" }}>
            <p className="eyebrow">By neighborhood</p>
            <h2 className="h2-serif mt-2">Halal restaurants by neighborhood</h2>
            <p className="dek mt-2" style={{ fontSize: "0.95rem" }}>
              Neighborhoods with {COMBO_MIN_RESTAURANTS}+ published halal listings. Counts are the published totals.
            </p>
            <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {halalNeighborhoodHubs.map((combo) => (
                <li key={`${combo.borough}-${combo.neighborhood}`}>
                  <Link
                    href={neighborhoodDietPath(combo.borough, combo.neighborhood, combo.tag)}
                    className="block border p-4"
                    style={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "var(--hairline)",
                      borderRadius: "4px",
                    }}
                  >
                    <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "1rem", lineHeight: 1.2, color: "var(--color-forest)" }}>
                      Halal restaurants in {combo.neighborhood}
                    </p>
                    <p className="tabular mt-1.5 text-xs" style={{ color: "var(--color-muted)" }}>
                      {combo.borough} · {combo.count.toLocaleString("en-US")} {combo.count === 1 ? "restaurant" : "restaurants"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm" style={{ maxWidth: "62ch" }}>
              SoHo diners can open{" "}
              <Link href="/nyc/manhattan/soho/halal-restaurants" className="font-medium underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
                halal food in SoHo
              </Link>
              {", and Manhattan diners can open "}
              <Link href="/nyc/manhattan/halal-restaurants" className="font-medium underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
                halal restaurants in Manhattan
              </Link>
              .
            </p>
          </section>
        ) : null}

        {tag === "halal" ? (
          <div className="mt-12">
            <HubOwnerCallout place="NYC halal" />
          </div>
        ) : null}
      </main>

      {/* ─── Contextual links ─── */}
      <div className="mx-auto max-w-3xl px-6 pb-10">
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
          Our {config.label.toLowerCase()} restaurant listings are drawn from a dataset of {totalCount.toLocaleString()} verified NYC establishments, each tagged conservatively. Use our{" "}
          <Link
            href="/nyc/compare"
            style={{ color: "var(--color-jade)", textDecoration: "underline", textUnderlineOffset: "2px" }}
          >
            neighborhood health comparison tool
          </Link>{" "}
          to see which NYC neighborhoods have the highest concentration of {config.label.toLowerCase()} restaurants.
        </p>
        <ContextualLinks
          intro="Related guides:"
          links={[
            [ANCHOR_TEXT.guideBestNeighborhoods, "/guides/best-healthy-neighborhoods-nyc"],
            [ANCHOR_TEXT.healthGrades, "/guides/nyc-health-grades-explained"],
          ]}
        />
        {crossLinks && (
          <ContextualLinks
            className="mt-4"
            intro={`Diners exploring ${config.label.toLowerCase()} restaurants also browse`}
            links={crossLinks}
          />
        )}
      </div>

      {/* ─── How we tag — editorial pull ─── */}
      <div className="mx-auto max-w-3xl px-6 pb-10">
        <aside
          className="border-l pl-5 py-1"
          style={{
            borderLeftWidth: "2px",
            borderLeftColor: "var(--hairline-strong)",
            maxWidth: "62ch",
          }}
        >
          <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
            How we tag
          </p>
          <p
            className="mt-2"
            style={{
              fontFamily: "var(--font-display)",
              fontStyle: "italic",
              fontSize: "1rem",
              lineHeight: 1.55,
              color: "var(--color-text)",
            }}
          >
            We apply the &ldquo;{config.label.toLowerCase()}&rdquo; tag conservatively. A restaurant only gets it if they explicitly identify as {config.label.toLowerCase()}-friendly or if their menu clearly supports it. We don&apos;t guess. If you think we&apos;re missing a spot,{" "}
            <Link
              href="/contact"
              style={{ color: "var(--color-jade)", fontStyle: "normal", textDecoration: "underline", textUnderlineOffset: "2px" }}
            >
              let us know
            </Link>.
          </p>
        </aside>
      </div>

      {/* ─── About this data ─── */}
      <div className="mx-auto max-w-3xl px-6 pb-12">
        <AboutThisData
          variant="hub"
          restaurantCount={totalCount}
         
          dietaryTag={config.label}
          dietaryCount={totalCount}
        />
      </div>

      {/* ─── FAQ ─── */}
      <FAQSection
        faqs={faqs}
        heading={tag === "kosher" ? "Kosher restaurant health grades in NYC" : tag === "low-calorie" ? "Low calorie food near me in NYC" : `${config.label} restaurants in NYC`}
        subheading="Counts from the published listings."
      />
      <WeeklyGradeAPicks placement="neighborhood" sourcePath={`/healthy-restaurants/${tag}`} />
    </>
  )
}
