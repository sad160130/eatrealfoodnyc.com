/**
 * Hero copy for /data.
 *
 * Counts and the "rows as of" date are passed in from the same queries the
 * rest of /data already renders. A missing date is omitted. A count that is
 * not a whole number is omitted rather than printed. Zero is a real count
 * on this page (non-operational rows) and stays visible.
 *
 * The button is the free sample. Prices and Stripe links live elsewhere.
 */

import { HIGH_SCORE } from "@/lib/compliance-csv"

export const DATA_HERO_HEADING =
  "Two Monday CSVs: Grade Pending, high scores, closures, and new openings."

export const DATA_HERO_CTA_LABEL = "Email me 10 free rows"

const SPLIT =
  "Grade Pending, high scores, and non-operational rows share one CSV. New openings are the other."

export interface DataHeroCopyInput {
  pending: number
  highScore: number
  closed: number
  notInspected: number
  /** Long date already shown as "Rows as of …", or null. */
  rowsAsOfLabel: string | null
}

export interface DataHeroCopy {
  heading: string
  subhead: string
  ctaLabel: string
}

function whole(value: number): number | null {
  if (!Number.isInteger(value) || value < 0) return null
  return value
}

function noun(count: number, singular: string, plural: string): string {
  const label = count === 1 ? singular : plural
  return `${count.toLocaleString("en-US")} ${label}`
}

function rowsAsOf(label: string | null): string | null {
  const trimmed = label?.trim() ?? ""
  if (!trimmed || trimmed.includes("—") || trimmed.includes("--")) return null
  return `Rows as of ${trimmed}.`
}

/**
 * Headline names the two files and the four cuts. Subhead is the counts
 * this page already shows, then which cuts share a file.
 */
export function dataHeroCopy(input: DataHeroCopyInput): DataHeroCopy {
  const pending = whole(input.pending)
  const highScore = whole(input.highScore)
  const closed = whole(input.closed)
  const notInspected = whole(input.notInspected)
  const dated = rowsAsOf(input.rowsAsOfLabel)
  const countsKnown = pending != null && highScore != null && closed != null && notInspected != null
  const sentences = countsKnown
    ? [
        `${noun(pending, "Grade Pending row", "Grade Pending rows")}.`,
        `${noun(highScore, `row at ${HIGH_SCORE} or more points`, `rows at ${HIGH_SCORE} or more points`)}.`,
        `${noun(closed, "non-operational row", "non-operational rows")}.`,
        `${noun(notInspected, "published listing not yet inspected", "published listings not yet inspected")}.`,
        SPLIT,
      ]
    : [SPLIT]
  if (dated) sentences.push(dated)
  return {
    heading: DATA_HERO_HEADING,
    subhead: sentences.join(" "),
    ctaLabel: DATA_HERO_CTA_LABEL,
  }
}
