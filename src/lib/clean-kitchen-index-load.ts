import { prisma } from "@/lib/db"
import {
  buildCleanKitchenIndex,
  nycCalendarDay,
  unavailableCleanKitchenIndex,
  type CleanKitchenIndex,
  type CleanKitchenListing,
} from "@/lib/clean-kitchen-index"
import { loadCleanKitchenHistory } from "@/lib/clean-kitchen-history"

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
    orderBy: { name: "asc" },
  })
}

export async function loadCleanKitchenIndex(): Promise<CleanKitchenIndex> {
  const computedOn = nycCalendarDay()
  try {
    const listings = await loadPublishedCleanKitchenListings()
    if (listings.length === 0) {
      return unavailableCleanKitchenIndex(
        "The live directory query returned no published operational listings for this render.",
        computedOn
      )
    }
    const camisIds = listings
      .map((listing) => listing.inspection_camis?.trim() ?? "")
      .filter((id) => /^\d{1,12}$/.test(id))
    const history = await loadCleanKitchenHistory(camisIds)
    return buildCleanKitchenIndex({
      listings,
      historyByCamis: history.byCamis,
      computedOn,
      historySource: history.source,
    })
  } catch {
    return unavailableCleanKitchenIndex(
      "The live directory query was unavailable for this render.",
      computedOn
    )
  }
}
