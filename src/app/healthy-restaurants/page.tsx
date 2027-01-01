import Link from "next/link"
import { prisma } from "@/lib/db"
import { DIET_CONFIG } from "@/config/dietary-tags"
import { pageMeta } from "@/lib/page-meta"
import { buildPipeTitle } from "@/lib/seo-titles"
import TopicalBreadcrumb from "@/components/topical-breadcrumb"
import AboutThisData from "@/components/about-this-data"
import PillarVideo from "@/components/pillar-video"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import WeeklyGradeAPicks from "@/components/weekly-grade-a-picks"
import PilotGradeALinks from "@/components/pilot-grade-a-links"
import { getSiteStats } from "@/lib/site-stats"
import { filterRowsByEffectiveTag } from "@/lib/kosher-tag"

export const revalidate = 86400

const title = buildPipeTitle("Healthy restaurants in NYC by diet", null)

export const metadata = pageMeta({
  path: "/healthy-restaurants",
  title,
  description:
    "Twelve dietary directories for New York City. Each hub lists published restaurants that carry that tag, with the NYC DOHMH inspection grade on the listing.",
})

export default async function HealthyRestaurantsIndexPage() {
  const tags = Object.entries(DIET_CONFIG)
  const [counts, stats] = await Promise.all([
    Promise.all(
      tags.map(async ([tag]) => {
        if (tag === "kosher") {
          const rows = await prisma.restaurant.findMany({
            where: { ...PUBLISHED_LISTING_WHERE, dietary_tags: { contains: tag } },
            select: { slug: true, dietary_tags: true },
          })
          return [tag, filterRowsByEffectiveTag(rows, "kosher").length] as const
        }
        const count = await prisma.restaurant.count({
          where: { ...PUBLISHED_LISTING_WHERE, dietary_tags: { contains: tag } },
        })
        return [tag, count] as const
      })
    ),
    getSiteStats(),
  ])
  const countByTag = new Map(counts)

  return (
    <div style={{ backgroundColor: "var(--color-cream)" }}>
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-7xl px-6 pb-10 pt-6">
          <TopicalBreadcrumb items={[{ label: "Healthy Restaurants" }]} />
          <p className="eyebrow mt-6">Dietary directories</p>
          <h1 className="display-1 mt-3">Healthy restaurants in NYC by diet</h1>
          <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
            Each diet hub lists published restaurants that carry that tag. A tag is applied only when the restaurant says so, or when the menu has substantial coverage. The inspection grade on each listing is the matched NYC DOHMH record. The city explains its letter grades on the{" "}
            <a href="https://www.nyc.gov/site/doh/services/restaurant-grades.page" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }} rel="noopener">
              NYC Health restaurant grades page
            </a>
            .
          </p>
          <p className="dek mt-4" style={{ maxWidth: "62ch" }}>
            {stats.gradeAListings.toLocaleString("en-US")} of {stats.publishedListings.toLocaleString("en-US")} published listings hold a matched NYC DOHMH Grade A.{" "}
            <Link href="/healthy-restaurants/grade-a" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              Grade A restaurants in NYC
            </Link>
            {" "}lists those published Grade A pages.
          </p>
        </div>
      </header>
      <PilotGradeALinks path="/healthy-restaurants" citywide powerPage />
      <section className="mx-auto max-w-7xl px-6 py-12">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tags.map(([tag, config]) => {
            const count = countByTag.get(tag) ?? 0
            const countLine = (
              <p className="mt-2 text-sm tabular" style={{ color: "var(--color-muted)" }}>
                {count.toLocaleString("en-US")} published {count === 1 ? "listing" : "listings"}
              </p>
            )
            if (tag === "kosher") {
              return (
                <li key={tag} className="border p-5" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                  <p className="eyebrow" style={{ color: "var(--color-jade)" }}>{config.label}</p>
                  <p className="mt-2 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
                    <Link href="/guides/kosher-dining-nyc-guide" className="underline underline-offset-2 hover:text-jade">
                      Kosher restaurants in NYC
                    </Link>
                  </p>
                  <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
                    <Link href="/healthy-restaurants/kosher" className="underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
                      Kosher restaurant health grades
                    </Link>
                  </p>
                  {countLine}
                </li>
              )
            }
            return (
              <li key={tag}>
                <Link
                  href={`/healthy-restaurants/${tag}`}
                  className="block h-full border p-5 transition-colors hover:border-jade"
                  style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}
                >
                  <p className="eyebrow" style={{ color: "var(--color-jade)" }}>{config.label}</p>
                  <p className="mt-2 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
                    {config.label} restaurants in NYC
                  </p>
                  {countLine}
                </Link>
              </li>
            )
          })}
        </ul>
        <h2 className="h2-serif mt-12">Guides built on these listings</h2>
        <ul className="mt-4 space-y-2 text-base leading-relaxed">
          <li>
            <Link href="/guides/high-protein-meals-nyc" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              High protein meals in NYC
            </Link>
            : Grade A steak, seafood, poke, chicken, and grill restaurants by borough.
          </li>
          <li>
            <Link href="/guides/healthy-office-catering-nyc" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              Healthy office catering in NYC
            </Link>
            : Grade A restaurants in eight business districts.
          </li>
          <li>
            <Link href="/guides/best-healthy-neighborhoods-nyc" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
              The best healthy neighborhoods in NYC
            </Link>
            : neighborhoods ranked by Grade A share.
          </li>
        </ul>
        <PillarVideo pagePath="/healthy-restaurants" />
      </section>
      <div className="mx-auto max-w-3xl px-6 pb-16">
        <AboutThisData variant="hub" />
      </div>
      <WeeklyGradeAPicks placement="neighborhood" sourcePath="/healthy-restaurants" />
    </div>
  )
}
