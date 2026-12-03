import { DERA_LISTING_SLUG } from "@/data/dera-inspection-history"

/**
 * Jackson Heights (NTA QN28) from NYC Open Data 43nn-pn8j, record date
 * December 2, 2026. These are city-file establishments, not the published
 * directory. The page computes the directory subset from the rows it renders.
 */
export const JACKSON_HEIGHTS_NTA = "QN28"
export const JACKSON_HEIGHTS_RECORD_DATE_LABEL = "Dec 2, 2026"
export const JACKSON_HEIGHTS_CITY_TOTAL = 352
export const JACKSON_HEIGHTS_CITY_GRADED = 305
export const JACKSON_HEIGHTS_CITY_GRADE_A = 257
export const JACKSON_HEIGHTS_CITY_GRADE_A_SHARE = "84.3%"

export const JACKSON_HEIGHTS_CITY_ANSWER =
  "In the city inspection file (NTA QN28, record date Dec 2, 2026), 257 of 305 Jackson Heights establishments with a letter grade hold Grade A (84.3%). By South Asian cuisine in the city file: Bangladeshi 7 of 11, Pakistani 3 of 3, Indian 2 of 6. Source: NYC Open Data 43nn-pn8j."

const SOUTH_ASIAN_TYPE =
  /\b(indian|pakistani|bangladeshi|bengali|nepali|nepalese|sri lankan|himalayan|tibetan|afghan|south asian)\b/i

export interface SouthAsianListing {
  name: string
  slug: string
  type: string | null
}

export function isSouthAsianListing(row: { slug: string; type: string | null }): boolean {
  return row.slug === DERA_LISTING_SLUG || SOUTH_ASIAN_TYPE.test(row.type ?? "")
}

export function southAsianListings(rows: readonly SouthAsianListing[]): SouthAsianListing[] {
  const matched = rows.filter((row) => isSouthAsianListing(row)).map((row) => ({
    name: row.name,
    slug: row.slug,
    type: row.type,
  }))
  const hasDera = matched.some((row) => row.slug === DERA_LISTING_SLUG)
  const withDera = hasDera
    ? matched
    : [{ name: "Dera Restaurant", slug: DERA_LISTING_SLUG, type: "Pakistani restaurant" }, ...matched]
  return withDera.slice().sort((a, b) => {
    if (a.slug === DERA_LISTING_SLUG) return -1
    if (b.slug === DERA_LISTING_SLUG) return 1
    return a.name.localeCompare(b.name, "en")
  })
}

export function jacksonHeightsDirectoryNote(published: number, graded: number, gradeA: number): string {
  const count = (value: number) => value.toLocaleString("en-US")
  return `The citywide NTA file lists ${JACKSON_HEIGHTS_CITY_TOTAL.toLocaleString("en-US")} establishments in Jackson Heights (NTA ${JACKSON_HEIGHTS_NTA}), ${JACKSON_HEIGHTS_CITY_GRADED.toLocaleString("en-US")} of them with a letter grade. This page is the curated Eat Real Food NYC directory subset: ${count(published)} published listings, ${count(gradeA)} of ${count(graded)} graded listings hold Grade A.`
}

export function jacksonHeightsFaqs(counts: { graded: number; gradeA: number }): Array<{ question: string; answer: string }> {
  const gradeA = counts.gradeA.toLocaleString("en-US")
  const graded = counts.graded.toLocaleString("en-US")
  return [
    {
      question: "Is Dera Restaurant in Jackson Heights Grade A?",
      answer:
        "Yes. Dera holds an Official NYC DOHMH Grade A with a score of 12 from its Aug 5, 2026 re-inspection (after scoring 14 on its Feb 20, 2026 initial visit).",
    },
    {
      question: "How many Jackson Heights restaurants have an A grade?",
      answer: `In the citywide NYC DOHMH file (NTA ${JACKSON_HEIGHTS_NTA}), ${JACKSON_HEIGHTS_CITY_GRADE_A} of ${JACKSON_HEIGHTS_CITY_GRADED} graded establishments hold Grade A (${JACKSON_HEIGHTS_CITY_GRADE_A_SHARE}). In our curated Jackson Heights directory, ${gradeA} of ${graded} graded listings hold Grade A.`,
    },
  ]
}
