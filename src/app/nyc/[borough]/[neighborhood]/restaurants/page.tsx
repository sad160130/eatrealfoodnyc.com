import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { prisma } from "@/lib/db"
import { getCanonicalUrl } from "@/config/seo"
import { neighborhoodIndexPath, pageCount, resolveNeighborhood, loadNeighborhoodRoster, RESTAURANT_INDEX_PAGE_SIZE } from "@/lib/restaurant-index"
import { hubStamp } from "@/lib/hub-record"
import { fitTitle } from "@/lib/seo-titles"
import NeighborhoodRestaurantList from "@/components/neighborhood-restaurant-list"
import { LocalInspectionFacts } from "@/components/neighborhood-scorecard"
import { getNearbyNeighborhoodLinks, type NearbyNeighborhoodLink } from "@/lib/nearby-neighborhoods"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { boroughToSlug, neighborhoodToSlug } from "@/lib/utils"
import { neighborhoodGradeBreakdown } from "@/lib/neighborhood-grade-breakdown"
import { currentInspectionStatus, displayedGradeCode } from "@/lib/current-inspection-status"
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { isEnrichedNeighborhoodRestaurantPath, pageFreshnessDate } from "@/lib/page-freshness"

export const revalidate = 86400

export async function generateStaticParams() {
  const rows = await prisma.restaurant.groupBy({
    by: ["borough", "neighborhood"],
    where: { is_published: true, borough: { not: null }, neighborhood: { not: null } },
  })
  return rows.flatMap((row) => {
    if (!row.borough || !row.neighborhood) return []
    return [{ borough: boroughToSlug(row.borough), neighborhood: neighborhoodToSlug(row.neighborhood) }]
  })
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ borough: string; neighborhood: string }>
}): Promise<Metadata> {
  const { borough, neighborhood } = await params
  const resolved = await resolveNeighborhood(borough, neighborhood)
  if (!resolved) return { title: "Not Found" }
  const title = fitTitle([`All restaurants in ${resolved.neighborhoodName}`], { allowBrand: true })
  const canonical = getCanonicalUrl(neighborhoodIndexPath(resolved.boroughName, resolved.neighborhoodName))
  return {
    title: { absolute: title },
    description: `Every published restaurant in ${resolved.neighborhoodName}, ${resolved.boroughName}. Plain links, page by page.`,
    alternates: { canonical },
    openGraph: { title, url: canonical },
    robots: { index: true, follow: true },
  }
}

export default async function NeighborhoodRestaurantsPage({
  params,
}: {
  params: Promise<{ borough: string; neighborhood: string }>
}) {
  const { borough, neighborhood } = await params
  const resolved = await resolveNeighborhood(borough, neighborhood)
  if (!resolved) notFound()
  const roster = await loadNeighborhoodRoster(resolved.boroughName, resolved.neighborhoodName)
  const total = roster.length
  if (total === 0) notFound()
  const gradeA = roster.filter((row) => isCurrentGradeA(row)).length
  const gradeB = roster.filter((row) => currentInspectionStatus(row).status === "B").length
  const gradeC = roster.filter((row) => currentInspectionStatus(row).status === "C").length
  const updated = hubStamp(roster)
  const indexPath = neighborhoodIndexPath(resolved.boroughName, resolved.neighborhoodName)
  const enrich = isEnrichedNeighborhoodRestaurantPath(indexPath)
  const pageUpdated = enrich ? pageFreshnessDate(indexPath, updated) ?? updated : undefined
  const nearby = await getNearbyNeighborhoodLinks(resolved.boroughName, resolved.neighborhoodName)
  const pageRows = roster.slice(0, RESTAURANT_INDEX_PAGE_SIZE)
  return (
    <NeighborhoodRestaurantList
      borough={resolved.boroughName}
      neighborhood={resolved.neighborhoodName}
      restaurants={pageRows}
      page={1}
      pages={pageCount(total)}
      total={total}
      gradeA={gradeA}
      gradeB={gradeB}
      gradeC={gradeC}
      updated={updated}
      pageUpdated={pageUpdated}
      gradeBreakdown={enrich ? neighborhoodGradeBreakdown(roster) : undefined}
      listings={pageRows.map((row) => ({ name: row.name, grade: displayedGradeCode(row) }))}
      afterRecord={
        <>
          <LocalInspectionFacts
            place={resolved.neighborhoodName}
            published={total}
            gradeA={gradeA}
            gradeB={gradeB}
            gradeC={gradeC}
            graded={gradeA + gradeB + gradeC}
            inspected={roster.filter((row) => parseInspectionDate(row.inspection_date) != null).length}
            dataDate={updated ? formatLongDate(updated) : null}
          />
          <NearbyNeighborhoods links={nearby} />
        </>
      }
    />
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
