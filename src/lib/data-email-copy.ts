import { HIGH_SCORE } from "@/lib/compliance-csv"

/** Analytics `source` on the existing `data_cta_click` event. */
export const EMAIL_CONTENTS_CTA_SOURCE = "what_in_email"

export const EMAIL_CONTENTS_HEADING = "The week's list is already filtered"

export const EMAIL_CONTENTS_SUBHEAD =
  "Two CSVs arrive each Monday. One is inspection leads. One is new openings."

export const PRE_PERMIT_SENTENCE =
  "Pre-permit status isn't in the city file we use, so that column stays blank."

export type EmailContentsCounts = {
  pending: number
  highScore: number
  closed: number
  notInspected: number
  sampleLimit: number
}

export type EmailContentsCopy = {
  heading: string
  subhead: string
  outcome: string[]
  leadsTitle: string
  leads: string[]
  openingsTitle: string
  openings: string[]
  cta: string
}

/**
 * Buyer copy for the /data "what is in the email" block.
 * Counts come from the page queries. A count of 0 is omitted.
 */
export function emailContentsCopy(counts: EmailContentsCounts): EmailContentsCopy {
  const pendingLine = databaseCount(counts.pending, "Grade Pending row", "Grade Pending rows")
  const highLine = databaseCount(
    counts.highScore,
    `row at ${HIGH_SCORE} points or more`,
    `rows at ${HIGH_SCORE} points or more`
  )
  const closedLine = databaseCount(counts.closed, "non-operational row", "non-operational rows")
  const openingsLine = matchCount(counts.notInspected)

  return {
    heading: EMAIL_CONTENTS_HEADING,
    subhead: EMAIL_CONTENTS_SUBHEAD,
    outcome: [
      "Matching restaurants are filtered before the email arrives.",
      "You do not have to download the city file or build the filter.",
    ],
    leadsTitle: "Inspection leads",
    leads: [
      "The Monday file is inspection-leads.csv.",
      "A row is included when the grade is Z or P.",
      "Z and P mean Grade Pending.",
      `A row is included when the score is ${HIGH_SCORE} or more.`,
      "That is the city's Grade C threshold.",
      "A row is included when the business status is not operational.",
      ...compact(pendingLine, highLine, closedLine),
    ],
    openingsTitle: "New openings",
    openings: [
      "The Monday file is new-openings.csv.",
      "These are published listings that have not been inspected yet.",
      "No inspection date is on file, and the grade is blank or N.",
      "N means not yet graded.",
      ...compact(openingsLine),
      PRE_PERMIT_SENTENCE,
    ],
    cta: sampleCta(counts.sampleLimit),
  }
}

function sampleCta(sampleLimit: number): string {
  const n = wholeCount(sampleLimit)
  if (n == null) return "See a free sample of real rows."
  return `See ${n.toLocaleString("en-US")} real rows in a free sample.`
}

function databaseCount(count: number, singular: string, plural: string): string | null {
  const n = wholeCount(count)
  if (n == null) return null
  return `This database has ${n.toLocaleString("en-US")} ${n === 1 ? singular : plural}.`
}

function matchCount(count: number): string | null {
  const n = wholeCount(count)
  if (n == null) return null
  const noun = n === 1 ? "listing matches" : "listings match"
  return `${n.toLocaleString("en-US")} published ${noun} this rule.`
}

function wholeCount(count: number): number | null {
  if (!Number.isFinite(count) || count <= 0) return null
  return Math.floor(count)
}

function compact(...lines: Array<string | null>): string[] {
  return lines.filter((line): line is string => line != null)
}
