import { notFound } from "next/navigation"
import Link from "next/link"
import { pageMeta } from "@/lib/page-meta"
import { fitDescription, fitTitle } from "@/lib/seo-titles"
import { buildHubItemList } from "@/lib/schema"
import { withPartnerStatus } from "@/lib/partner-status-db"
import RestaurantCard from "@/components/restaurant-card"
import { withUsablePhoto } from "@/lib/photo-url"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import DirectoryProvenance from "@/components/directory-provenance"
import { displayListingName } from "@/lib/listing-display-name"
import { getSharedDisplayNameCounts } from "@/lib/listing-name-counts"
import { displayedGradeCode } from "@/lib/current-inspection-status"
import { hubStamp } from "@/lib/hub-record"
import { formatLongDate } from "@/lib/inspection-dates"
import { boroughToSlug, spokenBorough } from "@/lib/utils"
import {
  GRADE_A_CUISINE_MIN,
  countGradeACuisine,
  gradeACuisineHeading,
  gradeACuisineNeighborhoodGradeAPath,
  gradeACuisineNeighborhoodHubPath,
  gradeACuisinePath,
  gradeACuisineStaticParams,
  listGradeACuisineListings,
  resolveGradeACuisineStarter,
} from "@/lib/grade-a-cuisine"

export const revalidate = 86400
export const dynamicParams = false

export function generateStaticParams() {
  return gradeACuisineStaticParams()
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ neighborhood: string; cuisine: string }>
}) {
  const { neighborhood, cuisine } = await params
  const starter = resolveGradeACuisineStarter(neighborhood, cuisine)
  if (!starter) return { title: "Not Found" }
  const total = await countGradeACuisine(starter)
  if (total < GRADE_A_CUISINE_MIN) return { title: "Not Found" }
  const path = gradeACuisinePath(starter)
  const title = fitTitle(
    [
      gradeACuisineHeading(starter),
      `Grade A ${starter.cuisineLabel} in ${starter.neighborhood}`,
    ],
    { allowBrand: false }
  )
  const description = fitDescription(
    [
      `${total.toLocaleString("en-US")} published ${starter.cuisineLabel} restaurants in ${starter.neighborhood}, ${spokenBorough(starter.borough)}, hold a matched NYC DOHMH Grade A.`,
    ],
    [
      "The letter is the city inspection grade, not a rating assigned by this directory.",
    ]
  )
  return pageMeta({ path, title, description })
}

export default async function GradeACuisinePage({
  params,
}: {
  params: Promise<{ neighborhood: string; cuisine: string }>
}) {
  const { neighborhood, cuisine } = await params
  const starter = resolveGradeACuisineStarter(neighborhood, cuisine)
  if (!starter) notFound()
  const total = await countGradeACuisine(starter)
  if (total < GRADE_A_CUISINE_MIN) notFound()

  const [rows, nameCounts] = await Promise.all([
    listGradeACuisineListings(starter),
    getSharedDisplayNameCounts(),
  ])
  const restaurants = await withPartnerStatus(rows)
  const listingUpdated = hubStamp(rows)
  const path = gradeACuisinePath(starter)
  const heading = gradeACuisineHeading(starter)
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
  const itemList = buildHubItemList({
    name: heading,
    description: `${total.toLocaleString("en-US")} published ${starter.cuisineLabel} restaurants in ${starter.neighborhood} with a matched NYC DOHMH Grade A.`,
    siteUrl,
    restaurants: restaurants.slice(0, 10),
  })
  const collectionPage = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: heading,
    description: itemList.description,
    url: `${siteUrl}${path}`,
    isPartOf: { "@type": "WebSite", name: "Eat Real Food NYC", url: siteUrl },
  }

  return (
    <div style={{ backgroundColor: "var(--color-cream)" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([collectionPage, itemList]) }}
      />
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-7xl px-6 pb-10 pt-6">
          <TopicalBreadcrumb
            items={[
              { label: "Grade A restaurants", href: "/healthy-restaurants/grade-a" },
              {
                label: starter.neighborhood,
                href: gradeACuisineNeighborhoodHubPath(starter),
              },
              { label: starter.cuisineLabel },
            ]}
          />
          <p className="eyebrow mt-6">NYC DOHMH Grade A</p>
          <h1 className="display-1 mt-3">{heading}</h1>
          <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
            {`${total.toLocaleString("en-US")} published listings in ${starter.neighborhood}, ${spokenBorough(starter.borough)}, have the stored type ${starter.cuisineLabel} restaurant and a matched NYC Department of Health and Mental Hygiene Grade A.`}
            {listingUpdated ? ` The newest listing stamp on this page is ${formatLongDate(listingUpdated)}.` : ""}
            {" That count is not every restaurant of this type in the neighborhood. A blank, pending, or ungraded record is not listed here."}
          </p>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-6 py-12">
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
        <p className="mt-10 text-sm">
          <Link
            href={gradeACuisineNeighborhoodGradeAPath(starter)}
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            Grade A restaurants in {starter.neighborhood}
          </Link>
          {" · "}
          <Link
            href={`/nyc/${boroughToSlug(starter.borough)}/grade-a-restaurants`}
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            Grade A restaurants in {spokenBorough(starter.borough)}
          </Link>
          {" · "}
          <Link
            href="/healthy-restaurants/grade-a"
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            Grade A restaurants in New York City
          </Link>
        </p>
        <DirectoryProvenance correctionHref="/contact" />
      </section>
    </div>
  )
}
