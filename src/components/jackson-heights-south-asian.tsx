import Link from "next/link"
import YoutubeShortEmbed from "@/components/youtube-short-embed"
import { getCanonicalUrl } from "@/config/seo"
import {
  DERA_SHORT_CAPTION,
  DERA_SHORT_CONTENT_URL,
  DERA_SHORT_DESCRIPTION,
  DERA_LISTING_SLUG,
} from "@/data/dera-inspection-history"
import {
  JACKSON_HEIGHTS_CITY_ANSWER,
  jacksonHeightsDirectoryNote,
  southAsianListings,
  type SouthAsianListing,
} from "@/data/jackson-heights-south-asian"

const linkStyle = {
  color: "var(--color-jade)",
  textDecoration: "underline",
  textUnderlineOffset: "2px",
} as const

const HUB_PATH = "/nyc/queens/jackson-heights/healthy-restaurants"

/**
 * City-file Grade A share for Jackson Heights, then the smaller published
 * directory on this page. One YouTube Short, server caption, one VideoObject.
 */
export default function JacksonHeightsSouthAsian({
  restaurants,
  published,
  graded,
  gradeA,
}: {
  restaurants: readonly SouthAsianListing[]
  published: number
  graded: number
  gradeA: number
}) {
  const listings = southAsianListings(restaurants)
  return (
    <section className="mt-8" aria-labelledby="jackson-heights-south-asian">
      <h2 id="jackson-heights-south-asian" className="h2-serif">
        Jackson Heights&apos; South Asian restaurants: inspection grades
      </h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
        {JACKSON_HEIGHTS_CITY_ANSWER}
      </p>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
        {jacksonHeightsDirectoryNote(published, graded, gradeA)} The city file counts every establishment in the
        neighborhood tabulation area. This page counts only the curated listings Eat Real Food NYC has published.
      </p>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
        Published South Asian listings in Jackson Heights:{" "}
        {listings.map((row, index) => (
          <span key={row.slug}>
            {index > 0 ? ", " : ""}
            <Link href={`/restaurants/${row.slug}`} style={linkStyle}>
              {row.name}
            </Link>
          </span>
        ))}
        .
      </p>
      <div className="mt-6">
        <YoutubeShortEmbed
          slug={DERA_LISTING_SLUG}
          restaurantName="Dera Restaurant"
          inspectionDate="2026-08-05"
          caption={DERA_SHORT_CAPTION}
          description={DERA_SHORT_DESCRIPTION}
          contentUrl={DERA_SHORT_CONTENT_URL}
          pageUrl={getCanonicalUrl(HUB_PATH)}
          markListingCurrent={false}
        />
      </div>
    </section>
  )
}
