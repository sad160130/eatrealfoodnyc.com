import { cache } from "react"
import { unstable_cache } from "next/cache"
import { prisma } from "@/lib/db"
import {
  buildCleanKitchenIndex,
  nycCalendarDay,
  unavailableCleanKitchenIndex,
  type CleanKitchenIndex,
  type CleanKitchenListing,
} from "@/lib/clean-kitchen-index"
import { loadCleanKitchenHistory } from "@/lib/clean-kitchen-history"

/** Shared by the HTML page and both CSV routes. Next reads the route literal separately. */
export const CLEAN_KITCHEN_REVALIDATE_SECONDS = 86400
export const CLEAN_KITCHEN_CACHE_KEY = "nyc-clean-kitchen-index"
export const CLEAN_KITCHEN_CACHE_TAG = "nyc-clean-kitchen-index"

export async function loadPublishedCleanKitchenListings(): Promise<CleanKitchenListing[]> {
  return prisma.restaurant.findMany({
    where: { is_published: true, business_status: "OPERATIONAL" },
    select: {
      name: true,
      slug: true,
      type: true,
      borough: true,
      neighborhood: true,
      address: true,
      inspection_grade: true,
      inspection_date: true,
      inspection_camis: true,
      inspection_attribution: true,
    },
    orderBy: [{ name: "asc" }, { slug: "asc" }],
  })
}

async function computeCleanKitchenIndex(): Promise<CleanKitchenIndex> {
  const computedOn = nycCalendarDay()
  const listings = await loadPublishedCleanKitchenListings()
  if (listings.length === 0) {
    throw new Error("The live directory query returned no published operational listings for this render.")
  }
  const camisIds = listings
    .map((listing) => listing.inspection_camis?.trim() ?? "")
    .filter((id) => /^\d{1,12}$/.test(id))
    .sort()
  const history = await loadCleanKitchenHistory(camisIds)
  return buildCleanKitchenIndex({
    listings,
    historyByCamis: history.byCamis,
    computedOn,
    historySource: history.source,
  })
}

const loadCachedCleanKitchenIndex = unstable_cache(
  computeCleanKitchenIndex,
  [CLEAN_KITCHEN_CACHE_KEY],
  {
    revalidate: CLEAN_KITCHEN_REVALIDATE_SECONDS,
    tags: [CLEAN_KITCHEN_CACHE_TAG],
  }
)

/**
 * One cached computation feeds the page and both CSV routes.
 * React cache() collapses generateMetadata and the page onto that same read.
 * Failures are not stored, so a transient directory miss is retried.
 */
export const loadCleanKitchenIndex = cache(async (): Promise<CleanKitchenIndex> => {
  const computedOn = nycCalendarDay()
  try {
    return await loadCachedCleanKitchenIndex()
  } catch (error) {
    const empty = error instanceof Error && error.message.includes("no published operational listings")
    return unavailableCleanKitchenIndex(
      empty
        ? "The live directory query returned no published operational listings for this render."
        : "The live directory query was unavailable for this render.",
      computedOn
    )
  }
})
