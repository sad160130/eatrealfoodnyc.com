import type { RestaurantReview, ReviewsSummary } from "./reviews"
import { currentInspectionStatus, type StatusVisit } from "@/lib/current-inspection-status"
import { presentGrade } from "@/lib/grade-display"
import { inspectionCorrectionFor, notYetInspectedPresentation, notYetInspectedStatus } from "@/lib/inspection-correction"
import { hostKitchenGradeValue, isHostKitchenPermit } from "@/lib/host-kitchen"
import { officialGradeFacts } from "@/lib/official-grade"
import { HEAVY_PLATE_PHOTO_CREDIT, HEAVY_PLATE_PHOTOS } from "@/lib/heavy-plate-photos"
import { listingRecordPhoto, usablePhotoUrl } from "@/lib/photo-url"
import { SOOM_SOOM_PHOTO_CREDIT, SOOM_SOOM_PHOTOS, SOOM_SOOM_SLUG } from "@/lib/soom-soom-photos"
import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"
import { ownerLogo } from "@/config/listing-overrides"
import { founderPersons, guideAuthors } from "@/lib/founders"
import { listingStamp } from "@/lib/listing-stamp"
import { restaurantTelephone } from "@/lib/phone"
import { stripReviewMarkup } from "@/lib/review-text"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"

/**
 * Brand identity for the site. Layout, /about, and the clean-eating guide
 * all emit this object. Publisher refs use the same @id. Do not add a
 * service area or a topic list: a PostalAddress on the organization is not
 * a street address.
 */
export const ORGANIZATION_SCHEMA = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "Eat Real Food NYC",
  url: SITE_URL,
  logo: { "@type": "ImageObject", "@id": `${SITE_URL}/#logo`, url: `${SITE_URL}/logo.png`, contentUrl: `${SITE_URL}/logo.png`, caption: "Eat Real Food NYC" },
  email: PARTNER_INQUIRY_EMAIL,
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: PARTNER_INQUIRY_EMAIL },
  sameAs: ["https://www.youtube.com/@EatRealFoodNYC"],
  founder: founderPersons(),
}

/** NYC Open Data terms that cover dataset 43nn-pn8j. */
export const NYC_OPEN_DATA_TERMS_URL = "https://www.nyc.gov/home/terms-of-use.page"

export const DOHMH_INSPECTION_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"

const DOHMH_ORG = {
  "@type": "Organization" as const,
  name: "NYC Department of Health and Mental Hygiene",
}

/**
 * Nested Dataset for isBasedOn. Google's Dataset rich result requires
 * description, and publisher must be Organization or Person.
 */
export function dohmhInspectionDataset(identifier?: string) {
  return {
    "@type": "Dataset" as const,
    name: "DOHMH New York City Restaurant Inspection Results",
    description:
      "Restaurant inspection results published by the NYC Department of Health and Mental Hygiene on NYC Open Data, including grades, scores, and violation records.",
    url: DOHMH_INSPECTION_DATASET_URL,
    license: NYC_OPEN_DATA_TERMS_URL,
    creator: DOHMH_ORG,
    publisher: DOHMH_ORG,
    ...(identifier ? { identifier } : {}),
  }
}

export const WEBSITE_SCHEMA = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "Eat Real Food NYC",
  url: SITE_URL,
  publisher: { "@id": `${SITE_URL}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
}

export const PUBLISHER_REF = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "Eat Real Food NYC",
  url: SITE_URL,
}

export function stateCode(state: string | null | undefined): string {
  const value = (state ?? "").trim()
  if (!value || /^new york$/i.test(value) || value.toUpperCase() === "NY") return "NY"
  if (/^[A-Za-z]{2}$/.test(value)) return value.toUpperCase()
  return "NY"
}

function clockToken(token: string): string | null {
  const match = token.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i)
  if (!match) return null
  let hour = Number(match[1])
  const minute = match[2] ?? "00"
  const meridiem = match[3].toUpperCase()
  if (hour < 1 || hour > 12 || Number(minute) > 59) return null
  if (meridiem === "AM") hour = hour === 12 ? 0 : hour
  else if (hour !== 12) hour += 12
  return `${String(hour).padStart(2, "0")}:${minute}`
}

export function openingHoursSpecification(raw: string | null | undefined) {
  if (!raw) return undefined
  let parsed: Record<string, string[]>
  try {
    parsed = JSON.parse(raw) as Record<string, string[]>
  } catch {
    return undefined
  }
  const specs: Array<{ "@type": "OpeningHoursSpecification"; dayOfWeek: string; opens: string; closes: string }> = []
  for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) {
    for (const range of parsed[day] ?? []) {
      const [openRaw, closeRaw] = range.split(/\s*[–-]\s*/)
      if (!openRaw || !closeRaw) continue
      const opens = clockToken(openRaw)
      const closes = clockToken(closeRaw)
      if (!opens || !closes) continue
      specs.push({ "@type": "OpeningHoursSpecification", dayOfWeek: day, opens, closes })
    }
  }
  return specs.length > 0 ? specs : undefined
}

function postalCode(address: string | null | undefined): string | undefined {
  return address?.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1]
}

function absoluteAsset(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

function ownerLogoImage(slug: string) {
  const logo = ownerLogo(slug)
  if (!logo) return null
  return {
    "@type": "ImageObject" as const,
    url: absoluteAsset(logo.src),
    width: logo.width,
    height: logo.height,
    caption: logo.alt,
  }
}

function restaurantMedia(restaurant: { slug: string; photo?: string | null }) {
  if (restaurant.slug === "the-heavy-plate-midtown-east") return heavyPlateImages()
  if (restaurant.slug === SOOM_SOOM_SLUG) return soomSoomImages(restaurant.photo)
  const mark = ownerLogoImage(restaurant.slug)
  const photo = listingRecordPhoto(restaurant.slug, restaurant.photo)
  if (mark && photo) return { image: [photo, mark], logo: mark }
  if (mark) return { image: mark, logo: mark }
  if (photo) return { image: photo }
  return {}
}

function soomSoomImages(photo: string | null | undefined) {
  const dishes = SOOM_SOOM_PHOTOS.map((item) => ({
    "@type": "ImageObject" as const,
    url: absoluteAsset(item.src),
    width: item.width,
    height: item.height,
    caption: SOOM_SOOM_PHOTO_CREDIT,
    description: item.alt,
  }))
  const mark = ownerLogoImage(SOOM_SOOM_SLUG)
  const google = usablePhotoUrl(photo)
  return {
    image: [...dishes, ...(google ? [google] : []), ...(mark ? [mark] : [])],
    ...(mark ? { logo: mark } : {}),
  }
}

function heavyPlateImages() {
  const { hero, second, logo } = HEAVY_PLATE_PHOTOS
  const dish = (photo: { src: string; width: number; height: number; alt: string }) => ({
    "@type": "ImageObject" as const,
    url: absoluteAsset(photo.src),
    width: photo.width,
    height: photo.height,
    caption: HEAVY_PLATE_PHOTO_CREDIT,
    description: photo.alt,
  })
  return {
    image: [dish(hero), dish(second), {
      "@type": "ImageObject" as const,
      url: absoluteAsset(logo.src),
      contentUrl: absoluteAsset(logo.svg),
      width: logo.width,
      height: logo.height,
      caption: logo.alt,
    }],
    logo: {
      "@type": "ImageObject" as const,
      url: absoluteAsset(logo.src),
      contentUrl: absoluteAsset(logo.svg),
      width: logo.width,
      height: logo.height,
      caption: logo.alt,
    },
  }
}

export function buildRestaurantSchema(restaurant: {
  name: string; slug: string; address: string; street?: string | null; city?: string | null; state?: string | null;
  latitude: number | null; longitude: number | null;
  phone: string | null; website: string | null; company_instagram?: string | null;
  type: string | null; rating: number | null;
  reviews: number | null; inspection_grade: string | null; inspection_score?: number | null;
  inspection_date?: string | null;
  inspection_camis?: string | null;
  inspection_permit_dba?: string | null;
  inspection_attribution?: string | null;
  latest_inspection_date?: string | null;
  latest_inspection_score?: number | null;
  visits?: StatusVisit[] | null;
  photo?: string | null;
  working_hours?: string | null;
  updated_at: string | Date;
}) {
  const correction = inspectionCorrectionFor(restaurant.slug)
  const notYet = correction?.notYetInspected === true
  const current = currentInspectionStatus(restaurant)
  const gradeView = notYet && correction
    ? notYetInspectedPresentation(restaurant.name, correction.camis)
    : presentGrade(
        current.status === "A" || current.status === "B" || current.status === "C" ? current.status : restaurant.inspection_grade
      )
  const hostPermit = isHostKitchenPermit(restaurant.inspection_attribution)
  const official = current.status === "A" || current.status === "B" || current.status === "C"
    ? officialGradeFacts({
        grade: current.status,
        camis: restaurant.inspection_camis,
        attribution: restaurant.inspection_attribution,
        score: current.score,
        inspectionDate: current.dateIso,
      })
    : null
  const shownScore = notYet ? null : current.score != null ? current.score : restaurant.inspection_score
  const gradeValue = notYet && correction
    ? notYetInspectedStatus(restaurant.name, correction.camis)
    : current.status === "grade pending"
      ? "Grade pending"
      : hostPermit
        ? hostKitchenGradeValue(gradeView.title)
        : gradeView.title
  const lastLetter = current.pendingNewer && current.lastLetter
    ? `Grade ${current.lastLetter.letter}${current.lastLetter.dateIso ? `, ${current.lastLetter.dateIso}` : ""}${current.lastLetter.score != null ? `, score ${current.lastLetter.score}` : ""}`
    : null
  const hours = openingHoursSpecification(restaurant.working_hours)
  const street = restaurant.street?.trim()
  const zip = street ? postalCode(restaurant.address) : undefined
  const sameAs = [restaurant.website, restaurant.company_instagram]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
  const additionalProperty = [
    {
      "@type": "PropertyValue" as const,
      name: notYet
        ? "NYC DOHMH inspection status"
        : current.status === "grade pending"
          ? "NYC Health Inspection Grade"
          : official
            ? "Official NYC DOHMH inspection grade"
            : "NYC Health Inspection Grade",
      value: gradeValue,
    },
    ...(notYet && correction
      ? [{ "@type": "PropertyValue" as const, name: "NYC DOHMH CAMIS", value: correction.camis }]
      : []),
    ...(shownScore != null
      ? [{ "@type": "PropertyValue" as const, name: "NYC Health Inspection Score", value: shownScore }]
      : []),
    ...(official
      ? [
          { "@type": "PropertyValue" as const, name: "NYC DOHMH inspection score", value: String(official.score) },
          { "@type": "PropertyValue" as const, name: "NYC DOHMH inspection date", value: official.dateIso },
        ]
      : []),
    ...(current.pendingLine
      ? [{ "@type": "PropertyValue" as const, name: "Latest NYC DOHMH inspection", value: current.pendingLine }]
      : []),
    ...(lastLetter
      ? [{ "@type": "PropertyValue" as const, name: "Last letter on file", value: lastLetter }]
      : []),
    ...(hostPermit && restaurant.inspection_camis
      ? [{ "@type": "PropertyValue" as const, name: "Host kitchen permit CAMIS", value: restaurant.inspection_camis }]
      : []),
    ...(hostPermit && restaurant.inspection_permit_dba
      ? [{ "@type": "PropertyValue" as const, name: "Host kitchen permit DBA", value: restaurant.inspection_permit_dba }]
      : []),
    ...(hostPermit
      ? [{ "@type": "PropertyValue" as const, name: "Inspection attribution", value: restaurant.inspection_attribution }]
      : []),
  ]
  return {
    "@type": "Restaurant",
    "@id": `${SITE_URL}/restaurants/${restaurant.slug}#restaurant`,
    name: restaurant.name,
    url: `${SITE_URL}/restaurants/${restaurant.slug}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: street || restaurant.address,
      addressLocality: restaurant.city || "New York",
      addressRegion: stateCode(restaurant.state),
      ...(zip ? { postalCode: zip } : {}),
      addressCountry: "US",
    },
    ...restaurantMedia(restaurant),
    ...(restaurant.latitude && restaurant.longitude && { geo: { "@type": "GeoCoordinates", latitude: restaurant.latitude, longitude: restaurant.longitude } }),
    ...(restaurant.phone && { telephone: restaurantTelephone(restaurant.phone) }),
    ...(sameAs.length === 1 ? { sameAs: sameAs[0] } : sameAs.length > 1 ? { sameAs } : {}),
    ...(hours ? { openingHoursSpecification: hours } : {}),
    ...(restaurant.type ? { servesCuisine: [restaurant.type] } : {}),
    additionalProperty,
    publisher: PUBLISHER_REF,
    dateModified: (listingStamp(restaurant) ?? new Date(restaurant.updated_at)).toISOString(),
  }
}

export function buildHubItemList(input: {
  name: string
  description: string
  siteUrl: string
  restaurants: Array<{ name: string; slug: string; rating: number | null; reviews: number | null }>
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    description: input.description,
    numberOfItems: input.restaurants.length,
    itemListElement: input.restaurants.map((restaurant, index) => {
        return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Restaurant",
          name: restaurant.name,
          url: `${input.siteUrl}/restaurants/${restaurant.slug}`,
        },
      }
    }),
  }
}

export function buildBreadcrumbList(
  items: Array<{ name: string; path?: string }>,
  siteUrl: string = SITE_URL
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.path && { item: `${siteUrl}${item.path}` }),
    })),
  }
}

export function siteGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA],
  }
}

export function buildArticleSchema(guide: { title: string; slug: string; description: string; publishedDate: string; dateModified?: string }) {
  return {
    "@type": "Article",
    "@id": `${SITE_URL}/guides/${guide.slug}#article`,
    headline: guide.title,
    description: guide.description,
    url: `${SITE_URL}/guides/${guide.slug}`,
    datePublished: guide.publishedDate,
    dateModified: guide.dateModified ?? guide.publishedDate,
    author: guideAuthors(),
    publisher: PUBLISHER_REF,
    isPartOf: { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Eat Real Food NYC" },
  }
}

/**
 * Builds Review schema objects to nest inside the Restaurant schema.
 * This is what makes Google show star ratings + review snippets in SERPs
 * and captures review-intent queries.
 *
 * IMPORTANT: Only include real reviews. Never fabricate. AggregateRating
 * must reflect the actual review set on the page.
 */
export function buildReviewSchema(reviews: RestaurantReview[]) {
  return reviews
    .filter((r) => r.text && r.stars >= 1 && r.stars <= 5)
    .map((r) => ({
      "@type": "Review",
      reviewRating: {
        "@type": "Rating",
        ratingValue: r.stars,
        bestRating: 5,
        worstRating: 1,
      },
      author: {
        "@type": "Person",
        name: r.reviewerName || "Google user",
      },
      ...(r.publishedAt
        ? { datePublished: r.publishedAt.toISOString().split("T")[0] }
        : {}),
      reviewBody: (() => {
        const text = stripReviewMarkup(r.text)
        return text.length > 500 ? text.slice(0, 497) + "..." : text
      })(),
    }))
}

/**
 * Builds AggregateRating from the real review set on the page.
 * Use the Google-sourced rating/count when available; otherwise derive
 * from the reviews actually shown.
 */
export function buildReviewAggregateRating(summary: ReviewsSummary) {
  if (!summary.hasReviews || summary.averageStars === null) return null
  return {
    "@type": "AggregateRating",
    ratingValue: summary.averageStars,
    reviewCount: summary.totalCount,
    bestRating: 5,
    worstRating: 1,
  }
}
