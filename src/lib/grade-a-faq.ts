const ABCEATS_LOOKUP = "https://a816-health.nyc.gov/ABCEatsRestaurants"
const GRADES_GUIDE = "https://www.eatrealfoodnyc.com/guides/nyc-health-grades-explained"
const CANONICAL_SITE = "https://www.eatrealfoodnyc.com"

/** Names in the "which restaurants" answer. Alphabetical, not a ranking. */
export const GRADE_A_FAQ_NAME_LIMIT = 8

export interface GradeAFaqListing {
  name: string
  /** Directory path such as /restaurants/isla-co-williamsburg. Null for a city-file row. */
  path: string | null
  /** Long inspection date already formatted, or null when the row has no parsed date. */
  inspectionDate: string | null
}

export interface GradeAListAnswerInput {
  total: number
  place: string
  /** Phrase after "in", such as "the neighborhood this directory calls Williamsburg". */
  geography: string
  listings: GradeAFaqListing[]
  /** Newest inspection date or record edit among the published listings, or null. */
  countAsOf: string | null
  /** Published directory rows are preferred. City-file rows are the fallback. */
  source: "published" | "city-file"
}

export type GradeAAnswerPart =
  | { kind: "text"; text: string }
  | { kind: "listing"; listing: GradeAFaqListing }

/** Exact question for the Grade A hub FAQ. Citywide has no place clause. */
export function gradeAListQuestion(scope: { boroughName?: string; neighborhoodName?: string }): string {
  const place = scope.neighborhoodName ?? scope.boroughName
  if (place) return `Which NYC restaurants have an A grade in ${place}?`
  return "Which NYC restaurants have an A grade?"
}

export function gradeAPlaceGeography(
  scope: { boroughName?: string; neighborhoodName?: string },
  place: string,
): string {
  if (scope.neighborhoodName) return `the neighborhood this directory calls ${place}`
  return place
}

export function gradeAListingUrl(path: string | null): string | null {
  if (!path || !/^\/restaurants\/[a-z0-9-]+$/.test(path)) return null
  return `${CANONICAL_SITE}${path}`
}

export function compareGradeAFaqListings(a: GradeAFaqListing, b: GradeAFaqListing): number {
  const byName = a.name.localeCompare(b.name, "en", { sensitivity: "base" })
  if (byName !== 0) return byName
  return (a.path ?? "").localeCompare(b.path ?? "")
}

function listSeparator(index: number, total: number): string {
  if (index === 0) return ""
  if (total === 2) return " and "
  if (index === total - 1) return ", and "
  return ", "
}

/**
 * Published-listing count with its definition, geography, and record date.
 * This is the directory set, not the city inspection file.
 */
export function gradeACountSentences(input: {
  total: number
  place: string
  geography: string
  countAsOf: string | null
}): string {
  const count = input.total.toLocaleString("en-US")
  const dated = input.countAsOf
    ? `The newest inspection date or record edit among those listings is ${input.countAsOf}.`
    : "No inspection date or record edit is stored on those listings."
  return `${count} published operational restaurants in this directory, in ${input.geography}, have a matched NYC Department of Health and Mental Hygiene Grade A. ${dated} That count is not every restaurant in ${input.place} with a Grade A. The city's complete lookup is ABCEats at ${ABCEATS_LOOKUP}.`
}

export function gradeAListingLabel(listing: GradeAFaqListing): string {
  const date = listing.inspectionDate ?? "no inspection date on file"
  const url = gradeAListingUrl(listing.path)
  return url
    ? `${listing.name} (latest inspection ${date}; ${url})`
    : `${listing.name} (latest inspection ${date})`
}

export function gradeAListAnswerParts(input: GradeAListAnswerInput): GradeAAnswerPart[] {
  const selected = [...input.listings].sort(compareGradeAFaqListings).slice(0, GRADE_A_FAQ_NAME_LIMIT)
  const parts: GradeAAnswerPart[] = []
  if (selected.length > 0) {
    const verb = selected.length === 1 ? "has" : "have"
    const where = input.source === "city-file"
      ? "a latest grade of A in the city-file table on this page"
      : "a matched NYC Department of Health and Mental Hygiene Grade A in the published listings on this page"
    selected.forEach((listing, index) => {
      const sep = listSeparator(index, selected.length)
      if (sep) parts.push({ kind: "text", text: sep })
      parts.push({
        kind: "listing",
        listing: input.source === "city-file" ? { ...listing, path: null } : listing,
      })
    })
    let note = " These names are in alphabetical order."
    if (input.listings.length > selected.length) {
      note += input.source === "city-file"
        ? " They are not every row in that table."
        : " They are not every published listing on this page."
    }
    parts.push({ kind: "text", text: ` ${verb} ${where}.${note} ` })
  }
  parts.push({
    kind: "text",
    text: `${gradeACountSentences(input)} What an A means is on the NYC health grades guide at ${GRADES_GUIDE}.`,
  })
  return parts
}

/** Plain text for the visible FAQ and the FAQPage acceptedAnswer. Keep them the same string. */
export function gradeAAnswerText(parts: GradeAAnswerPart[]): string {
  return parts.map((part) => (part.kind === "text" ? part.text : gradeAListingLabel(part.listing))).join("")
}

export function gradeAListAnswer(input: GradeAListAnswerInput): string {
  return gradeAAnswerText(gradeAListAnswerParts(input))
}
