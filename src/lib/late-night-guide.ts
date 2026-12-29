import { cache } from "react"
import { prisma } from "@/lib/db"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { buildLateNightGuideData, type LateNightGuideData } from "@/lib/late-hours"

export type { LateBorough, LateNightGuideData, LateSpot } from "@/lib/late-hours"
export { LATE_HOURS_RULE, LATE_LIST_LIMIT } from "@/lib/late-hours"

/**
 * Published operational listings open past 10pm on at least one day.
 * `cache()` dedupes the query between generateMetadata and the page.
 * The route exports `revalidate = 86400`, so the HTML refreshes daily.
 * `unstable_cache` is not used: Next 16 deprecates it, and its revalidate
 * interval is copied onto the prerender store.
 */
export const getLateNightGuideData = cache(async (): Promise<LateNightGuideData> => {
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
      rating: true,
      reviews: true,
      inspection_grade: true,
      inspection_date: true,
      inspection_score: true,
      inspection_camis: true,
      inspection_attribution: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      address: true,
      working_hours: true,
    },
  })
  return buildLateNightGuideData(rows)
})
