import { cache } from "react"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { loadListingBySlug } from "@/lib/listing-loader"
import { shortenRevalidate, softRead } from "@/lib/db-fallback"
import type { DirectorySnapshot } from "@/lib/directory-snapshot"
import type { ReviewsSummary } from "@/lib/reviews"
import {
  formatPriceRange,
  formatDietaryTag,
  boroughToSlug,
  neighborhoodToSlug,
  parseWorkingHours,
  getRestaurantImageAlt,
} from "@/lib/utils"
import { ctrListingDescription, ctrListingPreference, ctrListingTitle, listingQueryDescription, listingQueryTitle, listingSnippetOverride, restaurantListingDescription, restaurantListingTitle, reviewsIntentDescription, reviewsIntentSnippet, reviewsIntentTitle, uninspectedReviewsDescription, uninspectedReviewsTitle } from "@/lib/seo-titles"
import { buildInspectionGlance, descriptionFacts } from "@/lib/inspection-glance"
import {
  inspectionCorrectionFor,
  notYetInspectedGlanceFields,
  notYetInspectedPresentation,
  priorEstablishmentNote,
} from "@/lib/inspection-correction"
import { loadInspectionSeries } from "@/lib/inspection-series"
import InspectionGlanceBlock from "@/components/inspection-glance"
import { displayListingName } from "@/lib/listing-display-name"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import { GRADE_A_MIN, countGradeA, gradeANeighborhoodPath } from "@/lib/grade-a"
import { getDirectorySnapshot } from "@/lib/directory-snapshot"
import { inspectionFact, restaurantCapsule } from "@/lib/answer-capsule"
import { currentInspectionStatus, type StatusVisit } from "@/lib/current-inspection-status"
import { officialGradeFacts, sourceRecordLabel } from "@/lib/official-grade"
import { gradeFactLinkLabel } from "@/lib/latest-city-inspection"
import MapWrapper from "@/components/map-wrapper"
import RestaurantPhotoGallery from "@/components/restaurant-photo-gallery"
import HealthScoreCard from "@/components/health-score-card"
import CommunityRating from "@/components/community-rating"
import ShareExperience from "@/components/share-experience"
import ContextualLinks from "@/components/contextual-links"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import ReviewsSection from "@/components/reviews-section"
import { getListingHubLinks } from "@/lib/internal-links"
import { getBuiltNeighborhoodHubs, hasBuiltHub } from "@/lib/neighborhood-hubs"
import { getReviewsForRestaurant } from "@/lib/reviews"
import { buildRestaurantSchema, PUBLISHER_REF } from "@/lib/schema"
import AccuracyFeedback from "@/components/accuracy-feedback"
import InspectionRecord from "@/components/inspection-record"
import { InspectionContext } from "@/components/inspection-context"
import { effectiveDietaryTags } from "@/lib/kosher-tag"
import KosherCertificationNote from "@/components/kosher-certification-note"
import YoutubeShortEmbed from "@/components/youtube-short-embed"
import DeraInspectionHistory from "@/components/dera-inspection-history"
import { isDeraInspectionListing } from "@/data/dera-inspection-history"
import OfficialGradeLink from "@/components/official-grade-link"
import { getCanonicalUrl } from "@/config/seo"
import SaveButton from "@/components/save-button"
import OpenNowBadge from "@/components/open-now-badge"
import CompareButton from "@/components/compare-button"
import VerifiedBadge from "@/components/VerifiedBadge"
import PartnerLabel, { PartnerDisclosure } from "@/components/partner-label"
import { isPartnerStatus, partnerLinkRel } from "@/lib/partner-status"
import { presentGrade } from "@/lib/grade-display"
import { loadPartnerStatuses } from "@/lib/partner-status-db"
import ClaimListing from "@/components/claim-listing"
import BadgeReferral from "@/components/badge-referral"
import BookingActions from "@/components/booking-actions"
import NewsletterSignup from "@/components/newsletter-signup"
import WeeklyGradeAPicks from "@/components/weekly-grade-a-picks"
import GradeChangeAlertForm from "@/components/grade-change-alert-form"
import { gradeAlertGradeCode } from "@/lib/grade-alert-copy"
import { weeklyPicksExcluded } from "@/lib/weekly-grade-a-picks"
import NearbyGradeAList from "@/components/nearby-grade-a"
import FAQSection from "@/components/faq-section"
import { nearbyGradeA } from "@/lib/nearby-grade-a"
import { restaurantFaqs } from "@/lib/restaurant-faq"
import { HEAVY_PLATE, heavyPlateAbout, hostKitchenNote, isHostKitchenPermit } from "@/lib/host-kitchen"
import { HEAVY_PLATE_PHOTOS } from "@/lib/heavy-plate-photos"
import { HeavyPlatePhotos } from "@/components/heavy-plate-photos"
import { SoomSoomPhotos } from "@/components/soom-soom-photos"
import { SOOM_SOOM_SLUG } from "@/lib/soom-soom-photos"
import { formatMonthYear, parseInspectionDate } from "@/lib/inspection-dates"
import { CallLink, DirectionsLink, OutboundWebsiteLink } from "@/components/tracked-external-link"
import { formatRestaurantPhone } from "@/lib/phone"
import { isClosedSlug, pausedNotice } from "@/config/listing-overrides"
import { OwnerLogoMark } from "@/components/owner-logo"
import { listingRecordPhoto, usablePhotoUrl } from "@/lib/photo-url"
import OwnerPartnerPricing from "@/components/owner-partner-pricing"
import ClaimedFeaturedPanel from "@/components/claimed-featured-panel"
import ClaimQrBlock from "@/components/claim-qr-block"
import DirectoryProvenance from "@/components/directory-provenance"
import { listingProvenanceAllowed } from "@/lib/claim-qr"
import ClosureNotice from "@/components/closure-notice"
import { getClosureStatus } from "@/lib/closure-status-load"
import { isCtrTestPath } from "@/lib/page-freshness"
import {
  dataAsOfLabel,
  firstInspectionYear,
  listingDohmhFactSentence,
  listingDohmhFactsAllowed,
} from "@/lib/listing-dohmh-facts"
import { resolveListingCamis } from "@/lib/listing-camis-lookup"

export const revalidate = 86400
export const dynamicParams = true

/**
 * On-demand ISR. Prebuilding every published listing at once holds a
 * connection per page and makes the whole set expire together.
 */
export function generateStaticParams(): Array<{ slug: string }> {
  return []
}

const getRestaurantBySlug = cache((slug: string) => loadListingBySlug(slug))

/**
 * Secondary data degrades instead of failing the page when Postgres is out of
 * connections (see db-fallback.ts). The listing row itself falls back to the
 * Supabase HTTP API, so a crawl burst renders a slightly thinner page that
 * ISR refreshes within minutes rather than a 500.
 */
const EMPTY_SNAPSHOT: DirectorySnapshot = {
  trackedCount: 0,
  publishedCount: 0,
  gradeAPublished: 0,
  gradeAAll: 0,
  neighborhoodCount: 0,
  dietaryTagCount: 0,
  lastPublishAt: null,
  lastPublishLabel: null,
  latestInspectionAt: null,
  latestInspectionLabel: null,
  latestInspectionMonth: null,
}

const EMPTY_REVIEWS: ReviewsSummary = {
  reviews: [],
  totalCount: 0,
  averageStars: null,
  starBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  ownerResponseCount: 0,
  hasReviews: false,
}

const listingSnapshot = cache(() => softRead("directory snapshot", getDirectorySnapshot, EMPTY_SNAPSHOT))

const listingNearby = cache((input: Parameters<typeof nearbyGradeA>[0]) =>
  softRead("nearby Grade A", () => nearbyGradeA(input), [] as Awaited<ReturnType<typeof nearbyGradeA>>)
)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  if (isClosedSlug(slug)) return { title: "Restaurant Not Found", robots: { index: false, follow: false } }
  const restaurant = await getRestaurantBySlug(slug)
  if (!restaurant || !restaurant.is_published) {
    return { title: "Restaurant Not Found", robots: { index: false, follow: false } }
  }

  const snapshot = await listingSnapshot()
  const hostPermit = isHostKitchenPermit(restaurant.inspection_attribution)
  const shownName = displayListingName(restaurant.name, restaurant.address, await getSharedDisplayNameCounts())
  const metaCamis = await resolveListingCamis({
    slug: restaurant.slug,
    camis: restaurant.inspection_camis,
    name: restaurant.name,
    address: restaurant.address,
  })
  const metaSeries = await loadInspectionSeries(metaCamis, restaurant.slug)
  const current = currentInspectionStatus({ ...restaurant, visits: metaSeries?.visits })
  const titleGrade = current.status === "A" || current.status === "B" || current.status === "C" ? current.status : null
  const correction = inspectionCorrectionFor(restaurant.slug)
  const metaGlance = buildInspectionGlance({
    grade: restaurant.inspection_grade,
    score: restaurant.inspection_score,
    inspectionDate: restaurant.inspection_date,
    latestInspectionDate: restaurant.latest_inspection_date,
    latestInspectionScore: restaurant.latest_inspection_score,
    visits: metaSeries?.visits ?? null,
    inspectionCount: metaSeries && !metaSeries.truncated ? metaSeries.visits.length : null,
    hostPermit,
  })
  const glanceFacts = descriptionFacts(metaGlance)
  const reviewsIntent = reviewsIntentSnippet(restaurant.slug, restaurant.rating, restaurant.reviews)
  const reviewTitle = !reviewsIntent && correction?.notYetInspected && restaurant.rating != null && restaurant.rating > 0 && (restaurant.reviews ?? 0) > 0
    ? uninspectedReviewsTitle({
        name: shownName,
        neighborhood: restaurant.neighborhood,
        rating: restaurant.rating,
        reviews: restaurant.reviews ?? 0,
      })
    : null
  const ctrTitle = reviewsIntent
    ? null
    : ctrListingTitle({
        slug: restaurant.slug,
        name: shownName,
        hasHours: parseWorkingHours(restaurant.working_hours).length > 0,
        gradeBit: glanceFacts.gradeBit,
        rating: restaurant.rating,
        reviews: restaurant.reviews,
        inspectedOn: glanceFacts.dateLabel,
        score: glanceFacts.score,
      })
  const queryTitle = listingQueryTitle({
    slug: restaurant.slug,
    grade: titleGrade,
    inspectionDate: restaurant.inspection_date,
  })
  const queryDescription = listingQueryDescription({
    slug: restaurant.slug,
    neighborhood: restaurant.neighborhood,
    borough: restaurant.borough,
    grade: titleGrade,
    score: restaurant.inspection_score,
    inspectionDate: restaurant.inspection_date,
  })
  const snippetOverride = listingSnippetOverride({
    slug: restaurant.slug,
    rating: restaurant.rating,
    reviews: restaurant.reviews,
  })
  const title = snippetOverride?.title ?? queryTitle ?? (reviewsIntent
    ? reviewsIntentTitle({
        name: shownName,
        neighborhood: restaurant.neighborhood,
        rating: restaurant.rating ?? 0,
        reviews: restaurant.reviews ?? 0,
      })
    : ctrTitle ?? reviewTitle ?? restaurantListingTitle({
    name: shownName,
    neighborhood: restaurant.neighborhood,
    borough: restaurant.borough,
    grade: titleGrade,
    inspectionDate: restaurant.inspection_date,
    type: restaurant.type,
    snapshot: snapshot.lastPublishAt ?? new Date(),
    rating: restaurant.rating,
    reviews: restaurant.reviews,
    hostPermit,
  }))
  const description = snippetOverride?.description ?? queryDescription ?? (reviewsIntent
    ? reviewsIntentDescription({
        name: shownName,
        neighborhood: restaurant.neighborhood,
        borough: restaurant.borough,
        rating: restaurant.rating ?? 0,
        reviews: restaurant.reviews ?? 0,
        inspectedOn: glanceFacts.dateLabel,
        score: glanceFacts.score,
        gradeBit: glanceFacts.gradeBit,
      })
    : ctrListingPreference(restaurant.slug)
    ? ctrListingDescription({
        name: shownName,
        neighborhood: restaurant.neighborhood,
        borough: restaurant.borough,
        rating: restaurant.rating,
        reviews: restaurant.reviews,
        inspectedOn: glanceFacts.dateLabel,
        score: glanceFacts.score,
        gradeBit: glanceFacts.gradeBit,
      })
    : reviewTitle && correction
    ? uninspectedReviewsDescription({
        name: shownName,
        neighborhood: restaurant.neighborhood,
        borough: restaurant.borough,
        rating: restaurant.rating ?? 0,
        reviews: restaurant.reviews ?? 0,
        camis: correction.camis,
      })
    : restaurantListingDescription({
    name: shownName,
    type: restaurant.type,
    address: restaurant.address,
    neighborhood: restaurant.neighborhood,
    borough: restaurant.borough,
    grade: restaurant.inspection_grade,
    score: restaurant.inspection_score,
    inspectionDate: restaurant.inspection_date,
    latestInspectionDate: restaurant.latest_inspection_date,
    latestInspectionScore: restaurant.latest_inspection_score,
    snapshot: snapshot.lastPublishAt ?? new Date(),
    rating: restaurant.rating,
    reviews: restaurant.reviews,
    tags: effectiveDietaryTags(restaurant.slug, restaurant.dietary_tags),
    hostPermit: hostPermit && restaurant.inspection_camis
      ? { camis: restaurant.inspection_camis, dba: restaurant.inspection_permit_dba || "host kitchen" }
      : null,
    shown: glanceFacts,
  }))

  const canonicalUrl = getCanonicalUrl(`/restaurants/${restaurant.slug}`)
  const headPhoto = listingRecordPhoto(restaurant.slug, restaurant.photo)

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      ...(restaurant.slug === HEAVY_PLATE.slug
        ? { images: [{ url: HEAVY_PLATE_PHOTOS.hero.src, width: HEAVY_PLATE_PHOTOS.hero.width, height: HEAVY_PLATE_PHOTOS.hero.height, alt: HEAVY_PLATE_PHOTOS.hero.alt }] }
        : headPhoto
          ? { images: [{ url: headPhoto, alt: restaurant.name }] }
          : { images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: restaurant.name }] }),
    },
    robots: { index: true, follow: true },
  }
}

const DAYS_ORDER = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export default async function RestaurantPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (isClosedSlug(slug)) notFound()
  const pauseNotice = pausedNotice(slug)
  // Fetch restaurant + reviews in parallel. Reviews query keys on slug
  // so it doesn't depend on the restaurant fetch resolving first.
  const [restaurant, reviewsSummary] = await Promise.all([
    getRestaurantBySlug(slug),
    softRead("reviews", () => getReviewsForRestaurant(slug, 15), EMPTY_REVIEWS),
  ])
  if (!restaurant || !restaurant.is_published) notFound()
  const resolvedCamis = await resolveListingCamis({
    slug: restaurant.slug,
    camis: restaurant.inspection_camis,
    name: restaurant.name,
    address: restaurant.address,
  })
  const seriesPromise = loadInspectionSeries(resolvedCamis, restaurant.slug)

  // Loaded separately so a build can prerender before the partner_status
  // column exists. Null means this listing is not a partner.
  const partnerStatus =
    (await softRead("partner status", () => loadPartnerStatuses([restaurant.slug]), new Map())).get(restaurant.slug) ?? null

  // Memoised. See neighborhood-hubs.ts. Gates the breadcrumb, the Explore
  // card, and getListingHubLinks below so none of them can link to a
  // neighbourhood hub that fell under NEIGHBORHOOD_HUB_MIN_RESTAURANTS.
  const validHubs = await softRead("neighborhood hubs", getBuiltNeighborhoodHubs, new Set<string>())
  const neighborhoodHubExists = hasBuiltHub(validHubs, restaurant.borough, restaurant.neighborhood)

  const price = formatPriceRange(restaurant.price_range)
  const priceLabel =
    restaurant.price_range === 1
      ? "Budget"
      : restaurant.price_range === 2
        ? "Mid-Range"
        : restaurant.price_range === 3
          ? "Upscale"
          : restaurant.price_range === 4
            ? "Fine Dining"
            : null
  const tags = effectiveDietaryTags(restaurant.slug, restaurant.dietary_tags)
  const hours = parseWorkingHours(restaurant.working_hours)
  const phone = restaurant.phone ? formatRestaurantPhone(restaurant.phone) : null
  const boroughSlug = restaurant.borough ? boroughToSlug(restaurant.borough) : null
  const neighborhoodSlug = restaurant.neighborhood
    ? neighborhoodToSlug(restaurant.neighborhood)
    : null

  const todayName = DAYS_ORDER[new Date().getDay()]
  const hostKitchen = isHostKitchenPermit(restaurant.inspection_attribution)
  const hostNote = hostKitchen ? hostKitchenNote(restaurant.slug) : null
  const snapshot = await listingSnapshot()
  const shownName = displayListingName(restaurant.name, restaurant.address, await getSharedDisplayNameCounts())
  const series = await seriesPromise
  const correction = inspectionCorrectionFor(restaurant.slug)
  const ctrFrozen = isCtrTestPath(`/restaurants/${restaurant.slug}`)
  if (!ctrFrozen && restaurant.inspection_camis && (!series || series.latestInspectionType == null)) {
    await shortenRevalidate()
  } else if (!ctrFrozen && !series) {
    await shortenRevalidate()
  }
  const closureStatus = ctrFrozen ? null : await getClosureStatus(restaurant.inspection_camis)
  const closedNoReopen = Boolean(closureStatus?.closedNoReopen && closureStatus.closureDate && closureStatus.checkedOn)
  const seriesVisits = correction ? null : series?.visits
  const current = currentInspectionStatus({ ...restaurant, visits: seriesVisits })
  const gradeView = correction?.notYetInspected
    ? notYetInspectedPresentation(shownName, correction.camis)
    : presentGrade(
        current.status === "grade pending"
          ? ((restaurant.inspection_grade ?? "").trim().toUpperCase() === "P" ? "P" : "Z")
          : current.status === "A" || current.status === "B" || current.status === "C"
            ? current.status
            : restaurant.inspection_grade
      )
  const official = current.status === "A" || current.status === "B" || current.status === "C"
    ? officialGradeFacts({
        grade: current.status,
        camis: restaurant.inspection_camis,
        attribution: restaurant.inspection_attribution,
        score: current.score,
        inspectionDate: current.dateIso,
      })
    : null
  const gradeSourceLabel = official ? sourceRecordLabel(official.camis) : "NYC DOHMH grade"
  const gradeFactLabel = gradeFactLinkLabel(restaurant.inspection_camis, current.pendingNewer)
  const storedIso = parseInspectionDate(restaurant.inspection_date)?.toISOString().slice(0, 10) ?? null
  const figuresMatch = !current.pendingNewer && current.dateIso != null && current.dateIso === storedIso && current.score === restaurant.inspection_score
  const scoreShown = figuresMatch || current.score == null ? restaurant.inspection_score : current.score
  const dateShown = figuresMatch || !current.dateLabel ? restaurant.inspection_date : current.dateLabel
  const parsedInspection = figuresMatch ? parseInspectionDate(restaurant.inspection_date) : current.date ?? parseInspectionDate(restaurant.inspection_date)
  const dataThrough = parsedInspection
    ? formatMonthYear(parsedInspection)
    : snapshot.lastPublishLabel ?? "the latest directory update"
  const glanceBase = buildInspectionGlance({
    grade: correction ? null : restaurant.inspection_grade,
    score: correction ? null : restaurant.inspection_score,
    inspectionDate: correction ? null : restaurant.inspection_date,
    latestInspectionDate: correction ? null : restaurant.latest_inspection_date,
    latestInspectionScore: correction ? null : restaurant.latest_inspection_score,
    visits: seriesVisits ?? null,
    inspectionCount: correction ? 0 : series && !series.truncated ? series.visits.length : null,
    hostPermit: hostKitchen,
  })
  const glance = correction?.notYetInspected
    ? { ...glanceBase, ...notYetInspectedGlanceFields(shownName, correction.camis) }
    : glanceBase
  const dohmhFacts = listingDohmhFactsAllowed(restaurant.slug)
  const glanceShown = dohmhFacts && glance.statusLabel === "No grade on file"
    ? { ...glance, statusLabel: "Not yet graded" }
    : glance
  const gradeDateLabel = current.lastLetter?.dateLong
    ?? (glanceShown.statusLabel.startsWith("Grade ") ? glanceShown.dateLabel : null)
  const inspectionType = dohmhFacts
    ? (series?.latestInspectionType ?? restaurant.latest_inspection_type ?? null)
    : null
  const dataAsOf = dohmhFacts
    ? dataAsOfLabel(series?.recordDate ?? glance.dateIso ?? null)
    : null
  const factSentence = dohmhFacts
    ? listingDohmhFactSentence({
        name: shownName,
        camis: correction ? correction.camis : resolvedCamis ?? restaurant.inspection_camis,
        statusLabel: glanceShown.statusLabel === "Grade Pending, not yet graded"
          ? "Not yet graded"
          : glanceShown.statusLabel,
        gradeDateLabel,
        inspectionDateLabel: glanceShown.dateLabel,
        inspectionType,
        score: glanceShown.score,
        inspectionCount: glanceShown.inspectionCount,
        sinceYear: firstInspectionYear(seriesVisits ?? null),
        violationCount: glanceShown.latestViolations,
        dataAsOf,
        notYetGraded: glanceShown.statusLabel === "Not yet graded"
          || glanceShown.statusLabel === "Not yet inspected"
          || glanceShown.statusLabel === "Grade Pending, not yet graded"
          || Boolean(correction?.notYetInspected),
      })
    : null
  const gradeANeighborhoodTotal = restaurant.borough && restaurant.neighborhood
    ? await countGradeA({ borough: restaurant.borough, neighborhood: restaurant.neighborhood })
    : 0
  const gradeANeighborhoodHref = restaurant.borough && restaurant.neighborhood && gradeANeighborhoodTotal >= GRADE_A_MIN
    ? gradeANeighborhoodPath(restaurant.borough, restaurant.neighborhood)
    : null

  const breadcrumbItems = [
    { label: "Healthy Restaurants", href: "/healthy-restaurants" },
    ...(restaurant.borough && boroughSlug ? [{ label: restaurant.borough, href: `/nyc/${boroughSlug}/healthy-restaurants` }] : []),
    // Neighbourhood level always present so the chain and the JSON-LD positions
    // stay stable. href is omitted when the hub was not built: TopicalBreadcrumb
    // then renders plain text and drops `item` from the ListItem, keeping
    // position and name intact.
    ...(restaurant.neighborhood && boroughSlug && neighborhoodSlug
      ? [{
          label: restaurant.neighborhood,
          ...(neighborhoodHubExists
            ? { href: `/nyc/${boroughSlug}/${neighborhoodSlug}/healthy-restaurants` }
            : {}),
        }]
      : []),
    { label: restaurant.name },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [buildRestaurantSchema({ ...restaurant, visits: series?.visits }), PUBLISHER_REF],
          }),
        }}
      />

      {/* ─── BREADCRUMB ─── */}
      <div className="mx-auto max-w-7xl px-6 pt-6">
        <TopicalBreadcrumb items={breadcrumbItems} />
      </div>

      {/* ─── EDITORIAL HERO ───
          Name first, monumental plaque beside it as subject anchor. The
          letter carries the meaning; jade stays constant across A/B/C. */}
      <header className="mx-auto max-w-7xl px-6 pb-10 pt-8">
        {/* Eyebrow: restaurant type if known, else generic */}
        <p className="eyebrow">
          {hostKitchen ? "Wonder delivery and pickup" : restaurant.type || "Healthy restaurant"}
          {restaurant.is_hidden_gem && (
            <>
              <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
              <span style={{ color: "var(--color-amber)" }}>Hidden gem ✦</span>
            </>
          )}
        </p>

        {/* Main row: title left, monumental plaque right */}
        <div className="mt-4 flex items-start justify-between gap-6">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <OwnerLogoMark slug={restaurant.slug} priority />
            <div className="min-w-0 flex-1">
              <h1 className="display-1">
                {shownName}
                {restaurant.isVerified && (
                  <span className="ml-3 inline-flex align-middle" style={{ verticalAlign: "0.15em" }}>
                    <VerifiedBadge />
                  </span>
                )}
                {isPartnerStatus(partnerStatus) && (
                  <span className="ml-3 inline-flex align-middle" style={{ verticalAlign: "0.2em" }}>
                    <PartnerLabel kind={partnerStatus} />
                  </span>
                )}
              </h1>
              {pauseNotice ? (
                <p
                  className="mt-4 border px-4 py-3 text-base leading-relaxed"
                  style={{ maxWidth: "62ch", borderColor: "var(--hairline)", backgroundColor: "#fff", color: "var(--color-text)" }}
                  role="status"
                >
                  {pauseNotice}
                </p>
              ) : null}
              {closedNoReopen && closureStatus?.closureDate && closureStatus.checkedOn ? (
                <ClosureNotice
                  name={restaurant.inspection_permit_dba || restaurant.name}
                  camis={restaurant.inspection_camis}
                  closureDate={closureStatus.closureDate}
                  checkedOn={closureStatus.checkedOn}
                />
              ) : null}

              <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "62ch", color: "var(--color-text)" }}>
                {restaurantCapsule({
                  name: restaurant.name,
                  slug: restaurant.slug,
                  neighborhood: restaurant.neighborhood,
                  borough: restaurant.borough,
                  grade: gradeView.dataGrade || null,
                  statusLabel: gradeView.dataGrade ? null : gradeView.shortLabel,
                  score: restaurant.inspection_score,
                  inspectionDate: restaurant.inspection_date,
                  tags: tags.map(formatDietaryTag),
                  address: restaurant.address,
                  type: restaurant.type,
                  inspectionAttribution: restaurant.inspection_attribution,
                  inspectionCamis: restaurant.inspection_camis,
                  inspectionPermitDba: restaurant.inspection_permit_dba,
                  latestInspectionDate: restaurant.latest_inspection_date,
                  latestInspectionScore: restaurant.latest_inspection_score,
                })}
              </p>
              <p className="mt-2 text-sm" style={{ color: "var(--color-muted)" }}>
                Data through{" "}
                <Link href="/about/our-data" className="underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
                  {dataThrough}
                </Link>
                .
              </p>
              {closedNoReopen || restaurant.isVerified ? null : (
                <ClaimListing restaurantSlug={restaurant.slug} restaurantName={restaurant.name} showBadge={current.status === "A"} />
              )}
              {closedNoReopen ? null : (
                <OwnerPartnerPricing path={`/restaurants/${restaurant.slug}`} place={restaurant.neighborhood ?? undefined} claimSlug={restaurant.slug} claimed={Boolean(restaurant.isVerified)} />
              )}
              {closedNoReopen ? null : (
                <ClaimedFeaturedPanel
                  path={`/restaurants/${restaurant.slug}`}
                  claimed={Boolean(restaurant.isVerified)}
                  restaurantName={shownName}
                  partnerStatus={partnerStatus}
                />
              )}
              {closedNoReopen ? null : (
                <ClaimQrBlock slug={restaurant.slug} isVerified={restaurant.isVerified} />
              )}
              <InspectionGlanceBlock
                glance={glanceShown}
                name={correction ? shownName : restaurant.inspection_permit_dba || restaurant.name}
                camis={correction ? correction.camis : resolvedCamis ?? restaurant.inspection_camis}
                violationLines={correction ? [] : series?.latestViolationLines ?? []}
                recordDate={series?.recordDate ?? null}
                historyTruncated={series?.truncated ?? false}
                enriched={dohmhFacts}
                inspectionType={inspectionType}
                gradeDateLabel={gradeDateLabel}
                factSentence={factSentence}
                dataAsOf={dataAsOf}
                cityFileRead={Boolean(series)}
              />
              {!weeklyPicksExcluded(restaurant.slug) && (
                <GradeChangeAlertForm
                  restaurantSlug={restaurant.slug}
                  restaurantCamis={correction ? correction.camis : restaurant.inspection_camis}
                  gradeAtSignup={gradeAlertGradeCode(gradeView.dataGrade, current.status)}
                  sourcePath={`/restaurants/${restaurant.slug}`}
                />
              )}
              <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2" style={{ maxWidth: "62ch" }}>
                <div>
                  <dt className="eyebrow">Grade</dt>
                  <dd>
                    {gradeView.shortLabel}
                    {correction ? (
                      <>
                        {" "}
                        <OfficialGradeLink name={shownName} camis={correction.camis} label={sourceRecordLabel(correction.camis)} />
                      </>
                    ) : gradeView.dataGrade ? (
                      <>
                        {" "}
                        <OfficialGradeLink name={restaurant.inspection_permit_dba || restaurant.name} camis={restaurant.inspection_camis} label={gradeFactLabel} />
                      </>
                    ) : null}
                    {gradeView.dataGrade !== "A" ? <span className="mt-1 block">{gradeView.explanation}</span> : null}
                    {current.pendingLine ? <span className="mt-1 block">{current.pendingLine}</span> : null}
                    {hostKitchen && (
                      <span className="mt-1 block" style={{ color: "var(--color-muted)" }}>
                        inspected under host kitchen permit
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">Score</dt>
                  <dd>{scoreShown ?? (correction ? "Not on file" : "Not matched")}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Inspection date</dt>
                  <dd>{(figuresMatch ? inspectionFact(restaurant.inspection_date) : current.dateIso) ?? (correction ? "Not on file" : "Not matched")}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Address</dt>
                  <dd>{restaurant.address || "Not on file"}</dd>
                </div>
              </dl>

              {/* Subtitle: neighborhood · borough · price */}
              <p className="dek mt-3" style={{ color: "var(--color-text)" }}>
                {[
                  restaurant.neighborhood,
                  restaurant.borough,
                  priceLabel || price,
                ]
                  .filter(Boolean)
                  .map((piece, i, arr) => (
                    <span key={`${piece}-${i}`}>
                      {piece}
                      {i < arr.length - 1 && (
                        <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
                      )}
                    </span>
                  ))}
              </p>
              <PartnerDisclosure kind={partnerStatus} />
            </div>
          </div>

          {/* The subject anchor: monumental plaque echoing the DOHMH inspection placard */}
          <div className="hidden flex-shrink-0 flex-col items-center gap-2 sm:flex">
            <span
              className="plaque"
              data-grade={gradeView.dataGrade}
              aria-label={gradeView.ariaLabel}
              title={gradeView.explanation}
              style={{ width: "5.5rem", height: "5.5rem", fontSize: "3rem" }}
            >
              {gradeView.plaque}
            </span>
            <span className="eyebrow" style={{ color: "var(--color-muted)" }}>
              {gradeView.shortLabel}
            </span>
            {correction ? (
              <OfficialGradeLink name={shownName} camis={correction.camis} label={sourceRecordLabel(correction.camis)} />
            ) : gradeView.dataGrade ? (
              <OfficialGradeLink name={restaurant.inspection_permit_dba || restaurant.name} camis={restaurant.inspection_camis} label={gradeSourceLabel} />
            ) : null}
          </div>
        </div>

        {/* Inline metadata: rating + open status, no pill chips */}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {restaurant.rating != null && (
            <span
              aria-label={`Rated ${restaurant.rating.toFixed(1)} out of 5 from ${(restaurant.reviews ?? 0).toLocaleString()} reviews`}
              className="tabular inline-flex items-center gap-1.5"
              style={{ color: "var(--color-text)" }}
            >
              <span aria-hidden="true" style={{ color: "var(--color-amber)", fontSize: "1.05em" }}>★</span>
              <span className="font-semibold">{restaurant.rating.toFixed(1)}</span>
              <span style={{ color: "var(--color-muted)" }}>
                · {(restaurant.reviews ?? 0).toLocaleString()} reviews
              </span>
            </span>
          )}
          <OpenNowBadge workingHours={restaurant.working_hours} showClosingTime={true} size="md" />
          {/* Inline dietary tags: quiet, lowercase, with mid-dot separators */}
          {tags.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              {tags.slice(0, 4).map((tag, i) => (
                <span key={tag} className="inline-flex items-center">
                  {i > 0 && <span aria-hidden="true" className="mr-1.5" style={{ color: "var(--color-muted)" }}>·</span>}
                  <Link
                    href={`/healthy-restaurants/${tag}`}
                    className="lowercase transition-colors hover:underline"
                    style={{ color: "var(--color-jade)", textUnderlineOffset: "2px" }}
                  >
                    {formatDietaryTag(tag)}
                  </Link>
                </span>
              ))}
            </span>
          )}
        </div>
        <KosherCertificationNote slug={restaurant.slug} />

        {/* Action row: typographic actions, no pill buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-5" style={{ borderTopColor: "var(--hairline)" }}>
          {restaurant.website && (
            <OutboundWebsiteLink
              href={restaurant.website}
              rel={partnerLinkRel(partnerStatus)}
              className="eyebrow inline-flex items-center gap-1.5 transition-colors"
              style={{ color: "var(--color-forest)" }}
            >
              {hostKitchen ? "Order menu" : "Visit website"}
              <span aria-hidden="true" style={{ color: "var(--color-jade)" }}>↗</span>
            </OutboundWebsiteLink>
          )}
          {restaurant.company_instagram && (
            <a
              href={restaurant.company_instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="eyebrow inline-flex items-center gap-1.5 transition-colors"
              style={{ color: "var(--color-forest)" }}
            >
              Instagram
              <span aria-hidden="true" style={{ color: "var(--color-jade)" }}>↗</span>
            </a>
          )}
          {phone && (
            <CallLink
              href={phone.telHref}
              slug={restaurant.slug}
              placement="hero"
              className="eyebrow inline-flex items-center gap-1.5 transition-colors"
              style={{ color: "var(--color-forest)" }}
            >
              Call
              <span className="tabular" style={{ textTransform: "none", letterSpacing: 0, fontFamily: "var(--font-body)", fontWeight: 500, color: "var(--color-muted)" }}>
                {phone.display}
              </span>
            </CallLink>
          )}
          {restaurant.latitude != null && restaurant.longitude != null && (
            <DirectionsLink
              href={`https://www.google.com/maps/search/?api=1&query=${restaurant.latitude},${restaurant.longitude}`}
              className="eyebrow inline-flex items-center gap-1.5 transition-colors"
              style={{ color: "var(--color-forest)" }}
            >
              Directions
              <span aria-hidden="true" style={{ color: "var(--color-jade)" }}>→</span>
            </DirectionsLink>
          )}
          <span className="ml-auto inline-flex items-center gap-3">
            <SaveButton
              restaurant={{
                slug: restaurant.slug,
                name: restaurant.name,
                neighborhood: restaurant.neighborhood,
                borough: restaurant.borough,
                rating: restaurant.rating,
                inspection_grade: restaurant.inspection_grade,
                dietary_tags: restaurant.dietary_tags,
                photo: usablePhotoUrl(restaurant.photo),
                is_hidden_gem: restaurant.is_hidden_gem,
                savedAt: "",
              }}
              variant="full"
            />
            <CompareButton
              restaurant={{
                slug: restaurant.slug,
                name: restaurant.name,
                neighborhood: restaurant.neighborhood,
                borough: restaurant.borough,
                rating: restaurant.rating,
                reviews: restaurant.reviews,
                inspection_grade: restaurant.inspection_grade,
                inspection_score: restaurant.inspection_score,
                dietary_tags: restaurant.dietary_tags,
                photo: usablePhotoUrl(restaurant.photo),
                price_range: restaurant.price_range,
                is_hidden_gem: restaurant.is_hidden_gem,
                type: restaurant.type,
                address: restaurant.address,
                phone: restaurant.phone,
                website: restaurant.website,
                working_hours: restaurant.working_hours,
              }}
              variant="full"
            />
          </span>
        </div>
        <BookingActions slug={restaurant.slug} name={restaurant.name} address={restaurant.address} />
        <p className="mt-4 text-sm">
          <Link
            href={`/catering?restaurant=${restaurant.slug}`}
            className="font-semibold underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            Request catering
          </Link>
        </p>
        <BadgeReferral />
      </header>

      {/* PHOTO GALLERY: comes after the hero, editorial-style */}
      {restaurant.slug === HEAVY_PLATE.slug ? (
        <HeavyPlatePhotos />
      ) : (
        <RestaurantPhotoGallery
          photo={usablePhotoUrl(restaurant.photo)}
          name={restaurant.name}
          alt={getRestaurantImageAlt({ name: restaurant.name, type: restaurant.type, neighborhood: restaurant.neighborhood, borough: restaurant.borough })}
          neighborhood={restaurant.neighborhood}
          borough={restaurant.borough}
          type={restaurant.type}
        />
      )}
      {restaurant.slug === SOOM_SOOM_SLUG ? <SoomSoomPhotos /> : null}

      {/* ─── MAIN: TWO-COLUMN ─── */}
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-3">

          {/* ── LEFT COLUMN ── */}
          <div className="space-y-12 lg:col-span-2">

            {/* Curated Story */}
            <section>
              <p className="eyebrow">The brief</p>
              <h2 className="h2-serif mt-2">About {restaurant.name}</h2>
              {hostKitchen && (
                <div className="mt-4 space-y-3 text-base leading-relaxed" style={{ color: "var(--color-text)", maxWidth: "65ch" }}>
                  <p>{restaurant.description || heavyPlateAbout()}</p>
                  <p>
                    {restaurant.website && (
                      <>
                        <a href={restaurant.website} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }} rel="noopener noreferrer">
                          Order {restaurant.name} on Wonder
                        </a>
                        .{" "}
                      </>
                    )}
                    {restaurant.company_instagram && (
                      <>
                        <a href={restaurant.company_instagram} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }} rel="noopener noreferrer">
                          @{restaurant.company_instagram.replace(/\/$/, "").split("/").pop()} on Instagram
                        </a>
                        .
                      </>
                    )}
                  </p>
                  <h2 className="h2-serif">Sources</h2>
                  <ul className="list-disc space-y-2 pl-5">
                    <li>
                      <a href={hostNote?.datasetUrl || "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                        NYC Open Data 43nn-pn8j
                      </a>
                      , DOHMH New York City Restaurant Inspection Results
                      {hostNote ? `, record date ${hostNote.recordDateLabel}` : ""}. Host permit CAMIS {restaurant.inspection_camis}.
                    </li>
                    {restaurant.slug === HEAVY_PLATE.slug && (
                      <li>
                        The Heavy Plate, email to partner@eatrealfoodnyc.com on November 30, 2026: the brand cooks at Wonder&apos;s Midtown East kitchen and sent the menu and Instagram links.
                      </li>
                    )}
                  </ul>
                </div>
              )}
              <ListingBodyLinks restaurant={restaurant} validHubs={validHubs} />
            </section>

            {/* NYC Health Inspection: the placard, the explanation. No bespoke colors. */}
            <section>
                <p className="eyebrow">Health inspection</p>
                <h2 className="h2-serif mt-2" {...(official ? { id: "official-grade" } : {})}>
                  {official ? `Official NYC DOHMH Grade ${official.grade}` : gradeView.shortLabel}
                </h2>
                {correction ? (
                  <p className="mt-3 text-sm leading-relaxed" style={{ maxWidth: "52ch" }}>
                    {priorEstablishmentNote(correction)}
                  </p>
                ) : null}
                {current.pendingLine ? <p className="mt-2 text-sm">{current.pendingLine}</p> : null}
                {current.pendingNewer && current.lastLetter ? (
                  <p className="mt-2 text-sm" style={{ maxWidth: "52ch" }}>
                    The last letter on file is Grade {current.lastLetter.letter}
                    {current.lastLetter.dateLong ? ` from ${current.lastLetter.dateLong}` : ""}
                    {current.lastLetter.score != null ? ` (score ${current.lastLetter.score})` : ""}. It is not the current grade.
                  </p>
                ) : null}
                {gradeView.dataGrade && (
                  <p className="mt-2 text-sm">
                    <OfficialGradeLink name={restaurant.inspection_permit_dba || restaurant.name} camis={restaurant.inspection_camis} label={gradeSourceLabel} />
                    {hostKitchen ? " · inspected under host kitchen permit" : ""}
                  </p>
                )}
                <div className="mt-5 flex items-start gap-5">
                  <span
                    className="plaque flex-shrink-0"
                    data-grade={gradeView.dataGrade}
                    aria-label={gradeView.ariaLabel}
                    title={gradeView.explanation}
                    style={{ width: "4.5rem", height: "4.5rem", fontSize: "2.5rem" }}
                  >
                    {gradeView.plaque}
                  </span>
                  <div className="space-y-2 pt-1">
                    {scoreShown != null && (
                      <p className="text-sm" style={{ color: "var(--color-text)" }}>
                        <span className="eyebrow mr-2" style={{ color: "var(--color-muted)" }}>Score</span>
                        <span className="tabular font-semibold">{scoreShown}</span>
                        <span className="ml-1.5" style={{ color: "var(--color-muted)" }}>(lower is better)</span>
                      </p>
                    )}
                    {dateShown && (
                      <p className="text-sm" style={{ color: "var(--color-text)" }}>
                        <span className="eyebrow mr-2" style={{ color: "var(--color-muted)" }}>{hostKitchen ? "Permit inspected" : "Inspected"}</span>
                        <span className="tabular">{dateShown}</span>
                      </p>
                    )}
                    <p
                      className="text-sm"
                      style={{ color: "var(--color-muted)", maxWidth: "52ch", lineHeight: 1.55 }}
                    >
                      {scoreShown != null
                        ? `Grade ${gradeView.dataGrade || "pending"} means this score of ${scoreShown} ${scoreShown <= 13 ? (dohmhFacts ? "falls in the 0-13 point band" : "falls in the 0–13 point band") : scoreShown <= 27 ? (dohmhFacts ? "falls in the 14-27 point band" : "falls in the 14–27 point band") : "is 28 points or more"}. `
                        : ""}
                      {gradeView.explanation} A letter grade is not a taste rating and is not a dietary claim.
                    </p>
                    <p className="mt-2">
                      <Link
                        href="/guides/nyc-health-grades-explained"
                        className="eyebrow inline-flex items-center gap-1.5"
                        style={{ color: "var(--color-jade)" }}
                      >
                        How grades work
                        <span aria-hidden="true">→</span>
                      </Link>
                    </p>
                    {current.status === "A" ? (
                      <p className="text-sm leading-relaxed" style={{ maxWidth: "52ch" }}>
                        This listing is in the citywide{" "}
                        <a href="/healthy-restaurants/grade-a" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                          Grade A restaurants
                        </a>
                        {" "}list.
                      </p>
                    ) : null}
                    <InspectionContext
                      neighborhood={restaurant.neighborhood}
                      borough={restaurant.borough}
                      type={restaurant.type}
                      name={restaurant.name}
                      dietaryTags={restaurant.dietary_tags}
                      slug={restaurant.slug}
                      workingHours={restaurant.working_hours}
                    />
                  </div>
                </div>
              </section>

            <InspectionRecord restaurant={restaurant} historyVisits={correction ? 0 : series ? series.visits.length : null} visits={seriesVisits} />
            {isDeraInspectionListing(restaurant) ? (
              <DeraInspectionHistory
                slug={restaurant.slug}
                camis={restaurant.inspection_camis}
                restaurantName={restaurant.name}
                inspectionDate={restaurant.inspection_date}
              />
            ) : (
              <YoutubeShortEmbed
                slug={restaurant.slug}
                restaurantName={restaurant.name}
                inspectionDate={restaurant.inspection_date}
              />
            )}
            <NearbyGradeASection restaurant={restaurant} />
            <RestaurantFaq restaurant={restaurant} glance={glance} visits={seriesVisits} />

            {/* Community Rating */}
            <CommunityRating
              rating={restaurant.rating}
              reviews={restaurant.reviews ?? 0}
              restaurantName={restaurant.name}
              latitude={restaurant.latitude}
              longitude={restaurant.longitude}
              address={restaurant.address ?? ""}
            />

            {/* Real Google reviews: renders nothing when hasReviews is false */}
            <ReviewsSection summary={reviewsSummary} restaurantName={restaurant.name} />

            {/* Share Experience */}
            <ShareExperience
              restaurantSlug={restaurant.slug}
              restaurantName={restaurant.name}
            />

            {/* Accuracy Feedback */}
            <AccuracyFeedback restaurantSlug={restaurant.slug} />

            {/* Contextual internal links (PRD CC-23) */}
            <section className="border-t pt-8" style={{ borderTopColor: "var(--hairline)" }}>
              <p className="eyebrow">Explore</p>
              <ContextualLinks
                intro={`${restaurant.name} is one of many healthy restaurants in our directory. See`}
                links={getListingHubLinks(restaurant, validHubs)}
                className="mt-3"
              />
            </section>

            {/* Topical authority footer */}
            <div
              className="border-t pt-6 text-sm"
              style={{ borderTopColor: "var(--hairline)", color: "var(--color-muted)", lineHeight: 1.55, maxWidth: "62ch" }}
            >
              <p>
                {restaurant.name} is listed in the{" "}
                <Link href="/" style={{ color: "var(--color-jade)", textDecoration: "underline", textUnderlineOffset: "2px" }}>
                  Eat Real Food NYC directory
                </Link>
                {restaurant.borough && boroughSlug && (
                  <>, a curated database of{" "}
                    <Link href={`/nyc/${boroughSlug}/healthy-restaurants`} style={{ color: "var(--color-jade)", textDecoration: "underline", textUnderlineOffset: "2px" }}>
                      healthy restaurants in {restaurant.borough}
                    </Link>
                  </>
                )}
                , verified with official NYC Department of Health inspection data.
              </p>
            </div>

            {listingProvenanceAllowed(restaurant.slug) ? (
              <DirectoryProvenance correctionHref="/contact" />
            ) : null}
          </div>

          {/* RIGHT COLUMN (sidebar) */}
          <aside className="lg:col-span-1">
            <HealthScoreCard restaurant={restaurant} />

            {/* Data freshness */}
            <p className="mt-3 px-1 text-xs" style={{ color: "var(--color-muted)", lineHeight: 1.55 }}>
              Data sourced from NYC DOHMH Open Data.
              {restaurant.inspection_date && (
                <> Inspection record dated {dateShown}.</>
              )}{" "}
              The directory publish date is on the homepage.
            </p>

            {/* Location and contact card: hairline, 4px, no emoji */}
            <div
              className="sticky top-24 mt-6 border"
              style={{
                backgroundColor: "#FFFFFF",
                borderColor: "var(--hairline)",
                borderRadius: "4px",
              }}
            >
              <div className="px-5 pt-5">
                <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Location &amp; contact</p>
              </div>

              {/* Map */}
              <div className="mx-5 mt-4 overflow-hidden border" style={{ borderColor: "var(--hairline)", borderRadius: "3px", height: "180px" }}>
                {restaurant.latitude != null && restaurant.longitude != null ? (
                  <div suppressHydrationWarning style={{ height: "180px" }}>
                    <MapWrapper
                      lat={restaurant.latitude}
                      lng={restaurant.longitude}
                      name={restaurant.name}
                    />
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center" style={{ backgroundColor: "var(--color-cream)", color: "var(--color-muted)" }}>
                    <span className="eyebrow">Map unavailable</span>
                  </div>
                )}
              </div>

              {/* Contact rows */}
              <div className="px-5 pt-3">
                {restaurant.address && (
                  <ContactRow label="Address">
                    <span>{restaurant.address}</span>
                  </ContactRow>
                )}
                {phone && (
                  <ContactRow label="Phone">
                    <CallLink href={phone.telHref} slug={restaurant.slug} placement="contact" className="tabular transition-colors hover:underline" style={{ color: "var(--color-forest)", textUnderlineOffset: "2px" }}>
                      {phone.display}
                    </CallLink>
                  </ContactRow>
                )}
                {restaurant.company_instagram && (
                  <ContactRow label="Instagram">
                    <a
                      href={restaurant.company_instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate transition-colors hover:underline"
                      style={{ color: "var(--color-forest)", textUnderlineOffset: "2px" }}
                    >
                      {restaurant.company_instagram.replace(/^https?:\/\//, "")}
                    </a>
                  </ContactRow>
                )}
                {restaurant.website && (
                  <ContactRow label={hostKitchen ? "Menu" : "Web"}>
                    <OutboundWebsiteLink
                      href={restaurant.website}
                      rel={partnerLinkRel(partnerStatus)}
                      className="truncate transition-colors hover:underline"
                      style={{ color: "var(--color-forest)", textUnderlineOffset: "2px" }}
                    >
                      {restaurant.website.replace(/^https?:\/\//, "")}
                    </OutboundWebsiteLink>
                  </ContactRow>
                )}
              </div>

              {/* Hours */}
              {hours.length > 0 && (
                <div className="border-t px-5 py-5" style={{ borderTopColor: "var(--hairline)" }}>
                  <p className="eyebrow mb-3" style={{ color: "var(--color-muted)" }}>Hours</p>
                  <dl className="space-y-1.5 text-sm">
                    {hours.map(({ day, hours: h }) => {
                      const isToday = day === todayName
                      return (
                        <div key={day} className="flex items-baseline justify-between gap-3">
                          <dt
                            style={{
                              color: isToday ? "var(--color-jade)" : "var(--color-muted)",
                              fontWeight: isToday ? 600 : 400,
                              fontFamily: isToday ? "var(--font-display)" : "var(--font-body)",
                              fontSize: isToday ? "0.95rem" : "0.875rem",
                            }}
                          >
                            {day}
                          </dt>
                          <dd
                            className="tabular"
                            style={{
                              color: isToday ? "var(--color-forest)" : "var(--color-text)",
                              fontWeight: isToday ? 600 : 500,
                            }}
                          >
                            {h}
                          </dd>
                        </div>
                      )
                    })}
                  </dl>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* ─── EXPLORE MORE ─── */}
      <div className="mx-auto max-w-7xl px-6 pb-16">
        <div className="border-t pt-10" style={{ borderTopColor: "var(--hairline)" }}>
          <p className="eyebrow">Explore more</p>
          <h2 className="h2-serif mt-2">Find similar spots</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {restaurant.neighborhood && boroughSlug && neighborhoodSlug && neighborhoodHubExists && (
              <ExploreCard
                eyebrow="Neighborhood"
                title={restaurant.neighborhood}
                href={`/nyc/${boroughSlug}/${neighborhoodSlug}/healthy-restaurants`}
              />
            )}
            {restaurant.borough && boroughSlug && (
              <ExploreCard
                eyebrow="Borough"
                title={restaurant.borough}
                href={`/nyc/${boroughSlug}/healthy-restaurants`}
              />
            )}
            {gradeANeighborhoodHref && restaurant.neighborhood && (
              <ExploreCard
                eyebrow="Grade A"
                title={`Grade A in ${restaurant.neighborhood}`}
                href={gradeANeighborhoodHref}
              />
            )}
            {tags.slice(0, 2).map((tag) => (
              <ExploreCard
                key={tag}
                eyebrow="Dietary"
                title={formatDietaryTag(tag)}
                href={`/healthy-restaurants/${tag}`}
              />
            ))}
          </div>
        </div>
      </div>

      {weeklyPicksExcluded(restaurant.slug) || closedNoReopen ? (
        <div className="border-t px-6 py-16" style={{ borderTopColor: "var(--hairline)", backgroundColor: "var(--color-cream)" }}>
          <div className="mx-auto max-w-7xl">
            <NewsletterSignup sourcePath={`/restaurants/${restaurant.slug}`} />
          </div>
        </div>
      ) : (
        <WeeklyGradeAPicks placement="restaurant" sourcePath={`/restaurants/${restaurant.slug}`} slug={restaurant.slug} />
      )}
    </>
  )
}

/* ─── Internal pieces ─── */

function ListingBodyLinks({
  restaurant,
  validHubs,
}: {
  restaurant: { slug: string; name: string; borough: string | null; neighborhood: string | null; dietary_tags: string | null }
  validHubs: Set<string>
}) {
  const links = getListingHubLinks(restaurant, validHubs).filter(
    ([, href]) => href.startsWith("/nyc/") || href.startsWith("/healthy-restaurants/")
  )
  if (links.length === 0) return null
  return (
    <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--color-text)", maxWidth: "65ch" }}>
      {restaurant.name} is listed with{" "}
      {links.map(([anchor, href], index) => (
        <span key={href}>
          {index > 0 && (index === links.length - 1 ? " and " : ", ")}
          <Link href={href} className="underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
            {anchor}
          </Link>
        </span>
      ))}
      .
    </p>
  )
}

function ContactRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      className="grid grid-cols-[5rem_1fr] items-baseline gap-3 border-b py-3 text-sm"
      style={{ borderBottomColor: "var(--hairline)" }}
    >
      <dt className="eyebrow" style={{ color: "var(--color-muted)" }}>
        {label}
      </dt>
      <dd style={{ color: "var(--color-text)", lineHeight: 1.5 }}>{children}</dd>
    </div>
  )
}

function ExploreCard({
  eyebrow,
  title,
  href,
}: {
  eyebrow: string
  title: string
  href: string
}) {
  return (
    <Link
      href={href}
      className="group block border p-5 transition-colors"
      style={{
        borderColor: "var(--hairline)",
        backgroundColor: "#FFFFFF",
        borderRadius: "4px",
      }}
    >
      <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
        {eyebrow}
      </p>
      <p
        className="mt-3"
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "1.125rem",
          fontWeight: 700,
          lineHeight: 1.2,
          color: "var(--color-forest)",
          letterSpacing: "-0.01em",
        }}
      >
        {title}
      </p>
      <p
        className="mt-3 inline-flex items-center gap-1.5 transition-colors"
        style={{ color: "var(--color-jade)" }}
      >
        <span className="eyebrow">See spots</span>
        <span aria-hidden="true">→</span>
      </p>
    </Link>
  )
}

async function NearbyGradeASection({
  restaurant,
}: {
  restaurant: {
    id: number
    slug: string
    name: string
    latitude: number | null
    longitude: number | null
    neighborhood: string | null
    borough: string | null
    dietary_tags: string | null
  }
}) {
  const rows = await listingNearby({
    id: restaurant.id,
    slug: restaurant.slug,
    latitude: restaurant.latitude,
    longitude: restaurant.longitude,
    neighborhood: restaurant.neighborhood,
    borough: restaurant.borough,
    dietaryTags: restaurant.dietary_tags,
  })
  return <NearbyGradeAList name={restaurant.name} rows={rows} />
}

async function RestaurantFaq({
  restaurant,
  glance,
  visits,
}: {
  glance: ReturnType<typeof buildInspectionGlance>
  visits?: StatusVisit[] | null
  restaurant: {
    name: string
    slug?: string | null
    inspection_grade: string | null
    inspection_score: number | null
    inspection_date: string | null
    address: string | null
    neighborhood: string | null
    borough: string | null
    dietary_tags: string | null
    working_hours: string | null
    rating: number | null
    reviews: number | null
    inspection_attribution?: string | null
    inspection_camis?: string | null
    inspection_permit_dba?: string | null
    latest_inspection_date?: string | null
    latest_inspection_score?: number | null
    website?: string | null
    company_instagram?: string | null
    id: number
    latitude: number | null
    longitude: number | null
  }
}) {
  const snapshot = await listingSnapshot()
  const nearby = await listingNearby({
    id: restaurant.id,
    slug: restaurant.slug,
    latitude: restaurant.latitude,
    longitude: restaurant.longitude,
    neighborhood: restaurant.neighborhood,
    borough: restaurant.borough,
    dietaryTags: restaurant.dietary_tags,
  })
  const faqs = restaurantFaqs({
    name: restaurant.name,
    slug: restaurant.slug,
    grade: restaurant.inspection_grade,
    score: restaurant.inspection_score,
    inspectionDate: restaurant.inspection_date,
    address: restaurant.address,
    neighborhood: restaurant.neighborhood,
    borough: restaurant.borough,
    dietaryTags: restaurant.dietary_tags,
    workingHours: restaurant.working_hours,
    rating: restaurant.rating,
    reviews: restaurant.reviews,
    dataMonth: snapshot.lastPublishLabel ?? formatMonthYear(new Date()),
    nearby,
    inspectionAttribution: restaurant.inspection_attribution,
    inspectionCamis: restaurant.inspection_camis,
    inspectionPermitDba: restaurant.inspection_permit_dba,
    latestInspectionDate: restaurant.latest_inspection_date,
    latestInspectionScore: restaurant.latest_inspection_score,
    visits,
    menuUrl: restaurant.website,
    instagramUrl: restaurant.company_instagram,
    inspectionGlance: glance,
  })
  if (faqs.length === 0) return null
  return <FAQSection faqs={faqs} heading={`${restaurant.name}`} />
}
