import { cache } from "react"
import { prisma } from "@/lib/db"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { buildBreakfastGuideData, type BreakfastGuideData } from "@/lib/breakfast-hours"
import { loadClosedNoReopenIndex } from "@/lib/closure-status-load"
import { frozenCtrOutputPath } from "@/lib/frozen-ctr-pages"

export type { BreakfastBorough, BreakfastGuideData, BreakfastNeighborhood, BreakfastSpot } from "@/lib/breakfast-hours"
export { BREAKFAST_NEIGHBORHOOD_TABLE_LIMIT } from "@/lib/breakfast-hours"

/**
 * Published operational listings open by 8:00 AM on every weekday.
 * `cache()` dedupes the query between generateMetadata and the page.
 * The route exports `revalidate = 86400`, so the HTML refreshes daily.
 * `unstable_cache` is not used: Next 16 deprecates it, and its revalidate
 * interval is copied onto the prerender store.
 */
export const getBreakfastGuideData = cache(async (): Promise<BreakfastGuideData> => {
  await loadClosedNoReopenIndex()
  const rows = await prisma.restaurant.findMany({
    where: {
      ...PUBLISHED_LISTING_WHERE,
      working_hours: { not: null },
    },
    select: {
      name: true,
      slug: true,
      borough: true,
      neighborhood: true,
      dietary_tags: true,
      rating: true,
      reviews: true,
      inspection_grade: true,
      inspection_camis: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      inspection_score: true,
      inspection_date: true,
      working_hours: true,
      address: true,
    },
  })
  return buildBreakfastGuideData(rows, {
    production: frozenCtrOutputPath("/guides/healthy-breakfast-nyc"),
  })
})
