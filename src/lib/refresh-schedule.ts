import { DOHMH_REFRESH_CLOCK } from "@/lib/dohmh-cadence"

/** Visible refresh schedule on /about/our-data. Health Score weights are not part of this list. */
export const REFRESH_SCHEDULE: ReadonlyArray<{ item: string; cadence: string }> = [
  { item: "Inspection grades", cadence: `Daily at ${DOHMH_REFRESH_CLOCK}` },
  { item: "Directory listings", cadence: "Weekly" },
  { item: "Ratings", cadence: "Monthly" },
  { item: "Dietary tags", cadence: "Quarterly" },
  { item: "Owner and diner corrections", cadence: "Within 48 hours to 7 days" },
]

export const HOW_WE_MAKE_MONEY = {
  question: "How does Eat Real Food NYC make money?",
  answer:
    "Eat Real Food NYC is free for diners. Revenue comes from clearly labeled Partner placements and Compliance Weekly inspection alerts for restaurant owners. Payment never changes a restaurant's official NYC DOHMH grade or inspection record.",
}

export const NOT_AFFILIATED_LINE = "Not affiliated with Eat Real (eatreal.org) or Eat Real Halal."
