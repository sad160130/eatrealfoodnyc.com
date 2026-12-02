import { cache } from "react"
import { unstable_rethrow } from "next/navigation"
import { prisma } from "@/lib/db"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"

/** Published listings whose display name is shared by two or more rows. */
export const getSharedDisplayNameCounts = cache(async (): Promise<Map<string, number>> => {
  try {
    const rows = await prisma.restaurant.groupBy({
      by: ["name"],
      where: PUBLISHED_LISTING_WHERE,
      _count: { id: true },
    })
    const counts = new Map<string, number>()
    for (const row of rows) {
      if (row._count.id >= 2) counts.set(row.name, row._count.id)
    }
    return counts
  } catch (error) {
    unstable_rethrow(error)
    return new Map()
  }
})
