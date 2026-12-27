/**
 * Title tag formula: Keyword | Benefit | Brand.
 *
 * The root layout template appends " | Eat Real Food NYC", so this module
 * returns the keyword and the benefit only. The rendered <title> is
 * `${inner} | Eat Real Food NYC` and is kept at or under 60 characters.
 * A benefit is included only when it fits and the caller has a true value
 * (a real Grade A count, a stored inspection month). Missing data drops
 * the benefit instead of inventing one.
 */

import { CITYWIDE_RESTAURANT_GRADES } from "../data/citywide-restaurant-grades"
import { percentOneDecimal } from "./citywide-grades"
import { parseInspectionDate } from "./inspection-dates"
import { formatInspectionDay, pendingReinspection } from "./latest-city-inspection"
import { spokenBorough } from "./utils"

const CITY_GRADE_FILE = CITYWIDE_RESTAURANT_GRADES
const CITY_GRADE_A_SHARE = percentOneDecimal(CITY_GRADE_FILE.a, CITY_GRADE_FILE.letterGraded)

export function shortMonth(date: Date | null | undefined): string | null {
  if (!date) return null
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(date)
}

export function formatInspectionMonth(raw: string | null | undefined): string | null {
  const date = parseInspectionDate(raw ?? null)
  if (!date) return null
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(date)
}

export const BRAND_NAME = "Eat Real Food NYC"
export const TITLE_TEMPLATE_SUFFIX = ` | ${BRAND_NAME}`
export const TITLE_MAX = 60
export const TITLE_CAP = 65
export const DESCRIPTION_MAX = 160

export function fitTitle(
  rungs: Array<string | null | undefined>,
  options?: { allowBrand?: boolean; max?: number; cap?: number }
): string {
  const max = options?.max ?? TITLE_MAX
  const cap = options?.cap ?? TITLE_CAP
  const allowBrand = options?.allowBrand ?? false
  const cleaned = rungs
    .map((rung) => rung?.replace(/\s+/g, " ").trim())
    .filter((rung): rung is string => Boolean(rung))
  const branded = (rung: string) => {
    if (!allowBrand || rung.endsWith(BRAND_NAME)) return rung
    const withBrand = `${rung}${TITLE_TEMPLATE_SUFFIX}`
    return withBrand.length <= max ? withBrand : rung
  }
  for (const rung of cleaned) {
    const title = branded(rung)
    if (title.length <= max) return title
  }
  for (const rung of cleaned) {
    const title = branded(rung)
    if (title.length <= cap) {
      console.warn(`title ${title.length} chars (over ${max}): ${title}`)
      return title
    }
  }
  const bare = cleaned[cleaned.length - 1] ?? ""
  if (bare.length > cap) console.warn(`title exceeds ${cap}: ${bare}`)
  return bare
}

export function fitDescription(head: string[], tails: string[], max = DESCRIPTION_MAX): string {
  const sentences = head.map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean)
  while (sentences.length > 1 && sentences.join(" ").length > max) sentences.pop()
  let text = sentences.join(" ")
  for (const tail of tails) {
    const next = `${text} ${tail}`.replace(/\s+/g, " ").trim()
    if (next.length <= max) return next
  }
  return text.length <= max ? text : clipText(text, max)
}

const INNER_MAX = TITLE_MAX - TITLE_TEMPLATE_SUFFIX.length

export function withBrand(inner: string): string {
  return `${inner}${TITLE_TEMPLATE_SUFFIX}`
}

export function renderedTitleLength(inner: string): number {
  return withBrand(inner).length
}

/**
 * Keep a restaurant title at or under `max` characters.
 * A " | " inside the name is a suffix: drop whole suffixes before cutting a word.
 */
export function clipListingTitle(text: string, max = TITLE_MAX): string {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (cleaned.length <= max) return cleaned
  const parts = cleaned.split(" | ")
  let kept = ""
  for (const part of parts) {
    const next = kept ? `${kept} | ${part}` : part
    if (next.length > max) break
    kept = next
  }
  if (kept && kept.length <= max && kept.length < cleaned.length) return kept
  const slice = cleaned.slice(0, max)
  const space = slice.lastIndexOf(" ")
  const base = (space > 12 ? slice.slice(0, space) : slice).trimEnd()
  return base.replace(/[\s|\u2013\u2014-]+$/u, "").trim()
}

/** Clip on a word boundary and add an ellipsis when the text is too long. */
export function clipText(text: string, max: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (cleaned.length <= max) return cleaned
  const slice = cleaned.slice(0, max - 1)
  const word = slice.lastIndexOf(" ")
  const base = (word > 40 ? slice.slice(0, word) : slice).trimEnd()
  return `${base}…`
}

/**
 * Fit "keyword | benefit" into the characters left after the brand suffix.
 * The keyword stays at the front. The benefit is dropped before the keyword
 * is shortened.
 */
export function buildPipeTitle(keyword: string, benefit: string | null | undefined): string {
  const key = keyword.replace(/\s+/g, " ").trim()
  const extra = benefit?.replace(/\s+/g, " ").trim()
  if (extra) {
    const both = `${key} | ${extra}`
    if (both.length <= INNER_MAX) return both
  }
  if (key.length <= INNER_MAX) return key
  const room = INNER_MAX - 1
  const cut = key.slice(0, room)
  const word = cut.lastIndexOf(" ")
  const base = (word > 12 ? cut.slice(0, word) : cut).trimEnd()
  return `${base}…`
}

export function neighborhoodTitle(neighborhood: string, gradeA: number): string {
  const benefit = gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null
  const candidates = [
    `Healthy Restaurants in ${neighborhood}`,
    `Healthy Restaurants, ${neighborhood}`,
  ]
  for (const keyword of candidates) {
    const withBenefit = benefit ? buildPipeTitle(keyword, benefit) : null
    if (withBenefit && withBenefit.includes("|")) return withBenefit
  }
  for (const keyword of candidates) {
    const plain = buildPipeTitle(keyword, null)
    if (!plain.endsWith("…")) return plain
  }
  return buildPipeTitle(candidates[0], null)
}

export function dietTitle(label: string, gradeA: number): string {
  const benefit = gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null
  const candidates = [
    `${label} Restaurants NYC`,
    `${label} Restaurants`,
  ]
  for (const keyword of candidates) {
    const titled = buildPipeTitle(keyword, benefit)
    if (!benefit || titled.includes("|")) return titled
  }
  return buildPipeTitle(candidates[0], null)
}

export function boroughTitle(borough: string, gradeA: number): string {
  return neighborhoodTitle(borough, gradeA)
}

export function dietBoroughTitle(label: string, borough: string, gradeA: number): string {
  const benefit = gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null
  const candidates = [
    `${label} Restaurants in ${borough}`,
    `${label} in ${borough}`,
  ]
  for (const keyword of candidates) {
    const titled = buildPipeTitle(keyword, benefit)
    if (!benefit || titled.includes("|")) return titled
  }
  for (const keyword of candidates) {
    const plain = buildPipeTitle(keyword, null)
    if (!plain.endsWith("…")) return plain
  }
  return buildPipeTitle(candidates[candidates.length - 1], null)
}

export function restaurantTitle(input: {
  name: string
  inspectionGrade: string | null
  inspectionDate: string | null
  neighborhood: string | null
}): string {
  const month = formatInspectionMonth(input.inspectionDate)
  const grade = input.inspectionGrade?.trim()
  const benefits: string[] = []
  if (grade && month) benefits.push(`Grade ${grade}, ${month}`)
  if (grade) benefits.push(`Grade ${grade}`)
  if (month) benefits.push(`Inspected ${month}`)
  if (input.neighborhood) benefits.push(input.neighborhood)
  for (const benefit of benefits) {
    const titled = buildPipeTitle(input.name, benefit)
    if (titled.includes("|")) return titled
  }
  return buildPipeTitle(input.name, null)
}

export function hubMetaDescription(input: {
  count: number
  place: string
  gradeA: number
  latestMonth: string | null
  dietLabel?: string | null
}): string {
  const subject = input.dietLabel
    ? `${input.count.toLocaleString("en-US")} ${input.dietLabel.toLowerCase()} restaurants in ${input.place}`
    : `${input.count.toLocaleString("en-US")} healthy restaurants in ${input.place}`
  const parts = [`${subject}.`]
  if (input.gradeA > 0) {
    parts.push(`${input.gradeA.toLocaleString("en-US")} hold a NYC DOHMH Grade A.`)
  } else {
    parts.push("A NYC DOHMH grade is shown when a record is matched.")
  }
  if (input.latestMonth) parts.push(`Latest matched inspection: ${input.latestMonth}.`)
  return clipText(parts.join(" "), DESCRIPTION_MAX)
}

export function restaurantMetaDescription(input: {
  name: string
  neighborhood: string | null
  borough: string | null
  inspectionGrade: string | null
  inspectionScore: number | null
  inspectionDate: string | null
  tags: string[]
}): string {
  const where = [input.neighborhood, input.borough].filter(Boolean).join(", ") || "New York City"
  const parts = [`${input.name} in ${where}.`]
  const month = formatInspectionMonth(input.inspectionDate)
  const grade = input.inspectionGrade?.trim()
  if (grade && input.inspectionScore != null && month) {
    parts.push(`NYC DOHMH Grade ${grade}, score ${input.inspectionScore}, inspected ${month}.`)
  } else if (grade && month) {
    parts.push(`NYC DOHMH Grade ${grade}, inspected ${month}.`)
  } else if (grade && input.inspectionScore != null) {
    parts.push(`NYC DOHMH Grade ${grade}, score ${input.inspectionScore}.`)
  } else if (grade) {
    parts.push(`NYC DOHMH Grade ${grade}.`)
  } else if (month) {
    parts.push(`Latest matched NYC DOHMH inspection: ${month}. No letter grade is stored.`)
  } else {
    parts.push("No NYC DOHMH grade is matched on this listing.")
  }
  if (input.tags.length > 0) {
    parts.push(`Tagged ${input.tags.slice(0, 3).join(", ")}.`)
  }
  return clipText(parts.join(" "), DESCRIPTION_MAX)
}

/** Guide title inners. Benefit phrases state what the page actually explains. */
export const GUIDE_TITLE_PARTS: Record<string, { keyword: string; benefit: string }> = {
  "nyc-restaurant-inspection-process": {
    keyword: "NYC Restaurant Inspection Process & Grade Pending Meaning",
    benefit: "",
  },
  "vegan-nyc-borough-guide": { keyword: "Vegan Restaurants NYC", benefit: "By Borough" },
  "halal-food-guide-nyc": { keyword: "Halal Restaurants NYC", benefit: "Five Boroughs" },
  "gluten-free-dining-nyc": { keyword: "Gluten-Free NYC", benefit: "What We Tag" },
  "how-eat-healthy-nyc-15-dollars": { keyword: "Eat Healthy NYC for $15", benefit: "A Guide" },
  "best-healthy-neighborhoods-nyc": { keyword: "Healthy NYC Neighborhoods 2026", benefit: "Ranked" },
  "hidden-gem-restaurants-nyc": { keyword: "Hidden Gems NYC", benefit: "How We Find Them" },
  "kosher-dining-nyc-guide": { keyword: "Kosher Restaurants NYC", benefit: "By Borough" },
  "late-night-healthy-eating-nyc": { keyword: "Healthy Restaurants Open Late in NYC", benefit: "2026 Grade A" },
  "seafood-healthy-restaurants-nyc": { keyword: "Healthy Seafood NYC", benefit: "A Diner's Guide" },
  "healthy-breakfast-nyc": { keyword: "Healthy Breakfast Near Me", benefit: "NYC" },
  "high-protein-meals-nyc": { keyword: "High Protein Meals NYC", benefit: "Grade A Picks" },
  "healthy-office-catering-nyc": { keyword: "Healthy Office Catering NYC", benefit: "Grade A Kitchens" },
}

export function guideTitle(slug: string, fallback: string): string {
  const parts = GUIDE_TITLE_PARTS[slug]
  if (!parts) return fitTitle([fallback], { allowBrand: true })
  const exact = parts.benefit ? `${parts.keyword} | ${parts.benefit}` : parts.keyword
  return fitTitle([exact, parts.keyword], { allowBrand: false })
}

const LETTERS = new Set(["A", "B", "C"])

export function letterGrade(grade: string | null | undefined): "A" | "B" | "C" | null {
  const code = grade?.trim().toUpperCase()
  return code && LETTERS.has(code) ? (code as "A" | "B" | "C") : null
}

export function monthsBefore(later: Date, earlier: Date): number {
  return (later.getUTCFullYear() - earlier.getUTCFullYear()) * 12 + (later.getUTCMonth() - earlier.getUTCMonth())
}

export function inspectionIsRecent(raw: string | null | undefined, snapshot: Date): boolean {
  const date = parseInspectionDate(raw ?? null)
  if (!date) return false
  return monthsBefore(snapshot, date) <= 18
}

const LISTING_DESCRIPTION_MAX = 155

/**
 * One primary keyword: the restaurant name. "Reviews" matches the query.
 * A letter is included only when an A, B, or C is stored. The layout does
 * not append a brand suffix, so this title does not add one either.
 */
export function restaurantListingTitle(input: {
  name: string
  neighborhood: string | null
  borough: string | null
  grade: string | null
  inspectionDate: string | null
  type: string | null
  snapshot: Date
  rating?: number | null
  reviews?: number | null
  hostPermit?: boolean
}): string {
  const grade = letterGrade(input.grade)
  const place = input.neighborhood?.trim() || input.borough?.trim() || null
  const name = input.name.replace(/\s+/g, " ").trim()
  const graded = grade
    ? input.hostPermit
      ? [
          place ? `${name} Reviews & Grade ${grade}, Host Kitchen (${place})` : null,
          `${name} Reviews & Grade ${grade}, Host Kitchen`,
          place ? `${name} | Grade ${grade}, Host Kitchen (${place})` : null,
          `${name} | Grade ${grade}, Host Kitchen`,
          `${name} | Grade ${grade}`,
        ]
      : [
          place ? `${name} Reviews & Health Grade ${grade} (${place})` : null,
          place ? `${name} Reviews & Grade ${grade} (${place})` : null,
          `${name} Reviews & Health Grade ${grade}`,
          `${name} Reviews & Grade ${grade}`,
          place ? `${name} Reviews & Health Grade (${place})` : null,
          `${name} Reviews & Health Grade`,
        ]
    : [
        place ? `${name} Reviews & Health Grade (${place})` : null,
        `${name} Reviews & Health Grade`,
        place ? `${name} Reviews, ${place}` : null,
      ]
  const titled = fitTitle(
    [
      ...graded,
      `${name} Reviews`,
      grade && !input.hostPermit ? `${name} | Grade ${grade}` : null,
      place ? `${name}, ${place}` : null,
      clipListingTitle(name),
    ],
    { allowBrand: false, max: TITLE_MAX, cap: TITLE_MAX }
  )
  return clipListingTitle(titled)
}

/**
 * Reviews-led title for one listing that has a stored rating and no
 * inspection of its own. The layout does not append a brand suffix.
 * A neighborhood is included only when the whole title stays within TITLE_MAX.
 */
export function uninspectedReviewsTitle(input: {
  name: string
  neighborhood: string | null
  rating: number
  reviews: number
}): string {
  const name = input.name.replace(/\s+/g, " ").trim()
  const rating = input.rating.toFixed(1)
  const reviews = input.reviews.toLocaleString("en-US")
  const place = input.neighborhood?.trim() || null
  const titled = fitTitle(
    [
      `${name} Reviews: ${rating} Stars (${reviews} Reviews)`,
      `${name} Reviews: ${rating} Stars (${reviews})`,
      place ? `${name} Reviews, ${place}` : null,
      `${name} Reviews`,
      clipListingTitle(name),
    ],
    { allowBrand: false, max: TITLE_MAX, cap: TITLE_MAX }
  )
  return clipListingTitle(titled)
}

/**
 * One Search Console query for a single listing. The keyword leads.
 * A letter and month are added only when that grade and date are stored.
 * A null grade does not claim one. Any other slug returns null so its
 * current title stays.
 */
export const LISTING_QUERY_KEYWORDS = {
  astro: "Astro Diner New York",
  coatzingo: "Coatzingo Restaurant, 79-11 Roosevelt Ave",
} as const

export function listingQueryKeyword(slug: string | null | undefined): string | null {
  if (!slug || !(slug in LISTING_QUERY_KEYWORDS)) return null
  return LISTING_QUERY_KEYWORDS[slug as keyof typeof LISTING_QUERY_KEYWORDS]
}

export function listingQueryTitle(input: {
  slug: string
  grade: string | null
  inspectionDate: string | null
}): string | null {
  const keyword = listingQueryKeyword(input.slug)
  if (!keyword) return null
  const grade = letterGrade(input.grade)
  const month = formatInspectionMonth(input.inspectionDate)
  const benefits: string[] = []
  if (grade && month) benefits.push(`Grade ${grade}, ${month}`)
  if (grade) benefits.push(`Grade ${grade}`)
  if (month) benefits.push(`Inspected ${month}`)
  const rungs = benefits.map((benefit) => `${keyword} | ${benefit}`)
  rungs.push(keyword)
  return fitTitle(rungs, { allowBrand: false, max: TITLE_MAX, cap: TITLE_MAX })
}

/** Same inspection sentences as restaurantMetaDescription, with the query as the name. */
export function listingQueryDescription(input: {
  slug: string
  neighborhood: string | null
  borough: string | null
  grade: string | null
  score: number | null
  inspectionDate: string | null
}): string | null {
  const keyword = listingQueryKeyword(input.slug)
  if (!keyword) return null
  return restaurantMetaDescription({
    name: keyword,
    neighborhood: input.neighborhood,
    borough: input.borough,
    inspectionGrade: letterGrade(input.grade),
    inspectionScore: input.score,
    inspectionDate: input.inspectionDate,
    tags: [],
  })
}

/**
 * One listing title rewrite for the reviews query. Grade A is not this
 * listing's grade: CAMIS 50189225 has only the city not-yet-inspected
 * placeholder. Other slugs return null so their current snippet stays.
 */
export const BONY_FIDI_LISTING_SLUG = "bonys-fidi-deli"
export const BONY_FIDI_LISTING_TITLE = "Bony's FiDi Deli Reviews & FiDi NYC Health Grade"

export function listingSnippetOverride(input: {
  slug: string | null | undefined
  rating: number | null | undefined
  reviews: number | null | undefined
}): { title: string; description: string } | null {
  if (input.slug !== BONY_FIDI_LISTING_SLUG) return null
  const title = BONY_FIDI_LISTING_TITLE
  const reviews = input.reviews ?? 0
  const rated = input.rating != null && input.rating > 0 && reviews > 0
  const noun = reviews === 1 ? "Google review" : "Google reviews"
  const description = rated
    ? `Bony's FiDi Deli reviews: ${input.rating!.toFixed(1)} stars from ${reviews.toLocaleString("en-US")} ${noun} in Financial District, NYC. NYC Health Department inspection: not yet inspected.`
    : "Bony's FiDi Deli reviews and NYC Health Department inspection details for this Financial District, NYC listing. Inspection status: not yet inspected."
  return { title, description }
}

/** Listings whose Search Console query is the reviews intent. Other listings stay on the inspection title. */
export const REVIEWS_INTENT_SLUGS = ["annapurna-bhavan", "boon-dee-moo-ka-ta-thai-bbq"] as const

export function reviewsIntentSnippet(
  slug: string | null | undefined,
  rating: number | null | undefined,
  reviews: number | null | undefined,
): boolean {
  if (!slug || !(REVIEWS_INTENT_SLUGS as readonly string[]).includes(slug)) return false
  return rating != null && rating > 0 && (reviews ?? 0) > 0
}

/**
 * Same title formula as the uninspected reviews snippet. The listing still
 * has an inspection, so that fact stays in the description. The title answers
 * the reviews query and does not name a letter grade.
 */
export function reviewsIntentTitle(input: {
  name: string
  neighborhood: string | null
  rating: number
  reviews: number
}): string {
  return withoutCopyDash(uninspectedReviewsTitle(input))
}

function withoutCopyDash(text: string): string {
  return text.replace(/\u2014/g, ", ").replace(/ -- /g, ", ").replace(/\s+/g, " ").trim()
}

function reviewsInspectionSentence(input: {
  inspectedOn: string | null
  score: number | null
  gradePending: boolean
}): string | null {
  const when = input.inspectedOn
  const score = input.score
  if (when && score != null && input.gradePending) return `Last inspected ${when}, score ${score} (grade pending).`
  if (when && score != null) return `Last inspected ${when}, score ${score}.`
  if (when && input.gradePending) return `Last inspected ${when} (grade pending).`
  if (score != null && input.gradePending) return `Score ${score} (grade pending).`
  if (when) return `Last inspected ${when}.`
  if (input.gradePending) return "Grade pending."
  return null
}

/**
 * Reviews query first, then the inspection the page already shows.
 * A letter grade is never written here. Grade pending is included only
 * when that is the status on the glance.
 */
export function reviewsIntentDescription(input: {
  name: string
  neighborhood: string | null
  borough: string | null
  rating: number
  reviews: number
  inspectedOn: string | null
  score: number | null
  gradeBit: string | null
}): string {
  const name = input.name.replace(/\s+/g, " ").trim()
  const place = input.neighborhood?.trim() || input.borough?.trim() || null
  const rating = input.rating.toFixed(1)
  const reviews = input.reviews.toLocaleString("en-US")
  const noun = input.reviews === 1 ? "Google review" : "Google reviews"
  const gradePending = (input.gradeBit ?? "").replace(/\s+/g, " ").trim().toLowerCase() === "grade pending"
  const leads = [
    place ? `${name} reviews: ${rating} stars from ${reviews} ${noun} in ${place}.` : null,
    `${name} reviews: ${rating} stars from ${reviews} ${noun}.`,
  ].filter((line): line is string => Boolean(line))
  const inspection = reviewsInspectionSentence({
    inspectedOn: input.inspectedOn?.replace(/\s+/g, " ").trim() || null,
    score: input.score,
    gradePending,
  })
  const tail = "See violations and grade history."
  const candidates: string[] = []
  for (const lead of leads) {
    if (inspection) {
      candidates.push(`${lead} ${inspection} ${tail}`)
      candidates.push(`${lead} ${inspection}`)
    }
    candidates.push(lead)
  }
  for (const text of candidates) {
    const plain = withoutCopyDash(text)
    if (plain.length <= LISTING_DESCRIPTION_MAX) return plain
  }
  return clipText(withoutCopyDash(leads[leads.length - 1] ?? ""), LISTING_DESCRIPTION_MAX)
}

/**
 * Five listings in the 13 Dec 2026 snippet test. The letter is the variant
 * to try first. A variant is used only when that claim is true for the
 * listing and the title is within TITLE_MAX. Otherwise the current title stays.
 * Annapurna Bhavan is not in this set.
 */
export const CTR_LISTING_PREFERENCE = {
  "charcoal-grill-modern-buffet": "A",
  "overthrow-hospitality": "B",
  akino: "B",
  "tonys-di-napoli": "A",
  nomad: "B",
} as const

export type CtrListingVariant = "A" | "B"

export function ctrListingPreference(slug: string | null | undefined): CtrListingVariant | null {
  if (!slug || !(slug in CTR_LISTING_PREFERENCE)) return null
  return CTR_LISTING_PREFERENCE[slug as keyof typeof CTR_LISTING_PREFERENCE]
}

const CTR_VARIANT_TITLE: Record<CtrListingVariant, (name: string) => string> = {
  A: (name) => `${name} Reviews, Hours and Health Grade`,
  B: (name) => `${name}: Health Inspection Record and Reviews`,
}

function ctrClaimHolds(
  variant: CtrListingVariant,
  input: {
    hasHours: boolean
    gradeBit: string | null
    rating: number | null
    reviews: number | null
    inspectedOn: string | null
    score: number | null
  },
): boolean {
  const rated = input.rating != null && input.rating > 0 && (input.reviews ?? 0) > 0
  if (!rated) return false
  if (variant === "A") return input.hasHours && /^Grade [ABC]$/.test(input.gradeBit ?? "")
  return Boolean(input.inspectedOn?.trim()) || input.score != null
}

/**
 * Variant A names reviews, hours, and a letter grade. Variant B names an
 * inspection record and reviews. A title that does not fit, or a claim the
 * listing does not show, returns null so the caller keeps the current title.
 */
export function ctrListingTitle(input: {
  slug: string
  name: string
  hasHours: boolean
  gradeBit: string | null
  rating: number | null
  reviews: number | null
  inspectedOn: string | null
  score: number | null
}): string | null {
  const preferred = ctrListingPreference(input.slug)
  if (!preferred) return null
  const name = input.name.replace(/\s+/g, " ").trim()
  const order: CtrListingVariant[] = preferred === "A" ? ["A", "B"] : ["B", "A"]
  for (const variant of order) {
    if (!ctrClaimHolds(variant, input)) continue
    const title = withoutCopyDash(CTR_VARIANT_TITLE[variant](name))
    if (title.length <= TITLE_MAX) return title
  }
  return null
}

function ctrInspectionLine(input: {
  inspectedOn: string | null
  score: number | null
  gradeBit: string | null
}): string {
  const when = input.inspectedOn?.replace(/\s+/g, " ").trim() || null
  const bit = input.gradeBit?.replace(/\s+/g, " ").trim() || null
  const grade = bit && (/^Grade [ABC]$/.test(bit) || bit.toLowerCase() === "grade pending")
    ? bit.toLowerCase() === "grade pending" ? "grade pending" : bit
    : null
  const score = input.score
  if (when && score != null && grade) return `Last inspected ${when}, score ${score} (${grade}).`
  if (when && score != null) return `Last inspected ${when}, score ${score}.`
  if (when && grade) return `Last inspected ${when} (${grade}).`
  if (score != null && grade) return `Score ${score} (${grade}).`
  if (when) return `Last inspected ${when}.`
  if (grade) return grade === "grade pending" ? "Grade pending." : `${grade}.`
  return "No inspection date or score is on file."
}

/** Factual meta for a CTR listing. A letter is included only when gradeBit is Grade A, B, or C. */
export function ctrListingDescription(input: {
  name: string
  neighborhood: string | null
  borough: string | null
  rating: number | null
  reviews: number | null
  inspectedOn: string | null
  score: number | null
  gradeBit: string | null
}): string {
  const name = input.name.replace(/\s+/g, " ").trim()
  const place = input.neighborhood?.trim() || input.borough?.trim() || null
  const reviews = input.reviews ?? 0
  const rated = input.rating != null && input.rating > 0 && reviews > 0
  const noun = reviews === 1 ? "Google review" : "Google reviews"
  const where = place ? ` in ${place}` : ""
  const lead = rated
    ? `${input.rating!.toFixed(1)} stars from ${reviews.toLocaleString("en-US")} ${noun} for ${name}${where}.`
    : `${name}${where}.`
  const inspection = ctrInspectionLine(input)
  const withPlace = `${lead} ${inspection}`
  const withoutPlace = rated
    ? `${input.rating!.toFixed(1)} stars from ${reviews.toLocaleString("en-US")} ${noun} for ${name}. ${inspection}`
    : `${name}. ${inspection}`
  for (const text of [withPlace, withoutPlace, lead]) {
    const plain = withoutCopyDash(text)
    if (plain.length <= LISTING_DESCRIPTION_MAX) return plain
  }
  return clipText(withoutCopyDash(lead), LISTING_DESCRIPTION_MAX)
}

/**
 * Meta for a listing with a stored rating and no inspection of its own.
 * The CAMIS stays on the listing page and out of this sentence.
 */
export function uninspectedReviewsDescription(input: {
  name: string
  neighborhood: string | null
  borough: string | null
  rating: number
  reviews: number
  camis: string
}): string {
  const name = input.name.replace(/\s+/g, " ").trim()
  const place = input.neighborhood?.trim() || input.borough?.trim() || null
  const rating = input.rating.toFixed(1)
  const reviews = input.reviews.toLocaleString("en-US")
  const noun = input.reviews === 1 ? "Google review" : "Google reviews"
  const where = place ? ` in ${place}` : ""
  const lead = `${rating} stars from ${reviews} ${noun} for ${name}${where}.`
  const tails = [
    "Hours, address and NYC health inspection status.",
    "Hours and address are on the page.",
  ]
  for (const tail of tails) {
    const text = `${lead} ${tail}`
    if (text.length <= LISTING_DESCRIPTION_MAX) return text
  }
  return lead.length <= LISTING_DESCRIPTION_MAX ? lead : clipText(lead, LISTING_DESCRIPTION_MAX)
}

function clipListingName(name: string, max: number): string {
  const cleaned = name.replace(/\s+/g, " ").trim()
  if (cleaned.length <= max) return cleaned
  const slice = cleaned.slice(0, max)
  const space = slice.lastIndexOf(" ")
  return (space > 12 ? slice.slice(0, space) : slice).trim()
}

function listingDescriptionSentence(input: {
  name: string
  place: string | null
  when: string | null
  score: number | null
  gradeBit: string | null
  host: string
  tail: string
}): string {
  const where = input.place ? ` in ${input.place}` : ""
  const head = `${input.name}${where}: NYC health inspection review`
  if (!input.when && input.score == null && !input.gradeBit) {
    const base = `${head}. No inspection date or score is on file.`
    return input.tail ? `${base} ${input.tail}` : base
  }
  const parts: string[] = []
  if (input.when) parts.push(`last inspected ${input.when}`)
  if (input.score != null) parts.push(`score ${input.score}`)
  let core = parts.join(", ")
  if (input.gradeBit) core = core ? `${core} (${input.gradeBit})` : input.gradeBit
  const sentence = `${head}. ${core.charAt(0).toUpperCase()}${core.slice(1)}${input.host}.`
  return input.tail ? `${sentence} ${input.tail}` : sentence
}

export function restaurantListingDescription(input: {
  name: string
  type: string | null
  address: string | null
  neighborhood: string | null
  borough: string | null
  grade: string | null
  score: number | null
  inspectionDate: string | null
  snapshot?: Date
  rating: number | null
  reviews: number | null
  tags: string[]
  hostPermit?: { camis: string; dba: string } | null
  pendingReinspection?: string | null
  latestInspectionDate?: string | null
  latestInspectionScore?: number | null
  /** When the glance already chose the latest inspection, the snippet uses those numbers. */
  shown?: { dateLabel: string | null; score: number | null; gradeBit: string | null } | null
}): string {
  const pending = input.shown || !input.latestInspectionDate
    ? null
    : pendingReinspection({
        gradeDate: input.inspectionDate,
        latestDate: input.latestInspectionDate,
        latestScore: input.latestInspectionScore,
      })
  const parsed = pending ? null : parseInspectionDate(input.inspectionDate)
  const when = input.shown ? input.shown.dateLabel : pending ? pending.date : parsed ? formatInspectionDay(parsed) : null
  const score = input.shown ? input.shown.score : pending ? pending.score : input.score
  const letter = pending || input.shown ? null : letterGrade(input.grade)
  const code = input.grade?.trim().toUpperCase() || ""
  const gradeBit = input.shown
    ? input.shown.gradeBit
    : letter
      ? `Grade ${letter}`
      : pending || code === "Z" || code === "P" || code === "N" || score != null
        ? "grade pending"
        : null
  const host = input.hostPermit
    ? `, under host kitchen permit ${input.hostPermit.dba}, CAMIS ${input.hostPermit.camis}`
    : ""
  const tails = [
    "See violations, grade history and nearby Grade A spots.",
    "See violations and grade history.",
    "See nearby Grade A spots.",
    "",
  ]
  const names = [input.name, clipListingName(input.name, 40), clipListingName(input.name, 24)]
  const places = [input.neighborhood?.trim() || null, input.borough?.trim() || null, null]
  // Keep the host-permit clause ahead of a shorter sentence that would
  // describe the grade as the brand's own.
  const hosts = host ? [host, ""] : [""]
  const seen = new Set<string>()
  for (const hostClause of hosts) {
    for (const listingName of names) {
      for (const place of places) {
        for (const tail of tails) {
          const text = listingDescriptionSentence({
            name: listingName,
            place,
            when,
            score,
            gradeBit,
            host: hostClause,
            tail,
          }).replace(/\s+/g, " ").trim()
          if (!text || seen.has(text)) continue
          seen.add(text)
          if (text.length <= LISTING_DESCRIPTION_MAX) return text
        }
      }
    }
  }
  const fallback = listingDescriptionSentence({
    name: clipListingName(input.name, 40),
    place: null,
    when,
    score,
    gradeBit,
    host: "",
    tail: "",
  })
  return fallback.length <= LISTING_DESCRIPTION_MAX ? fallback : clipText(fallback, LISTING_DESCRIPTION_MAX)
}

const CTR_DESCRIPTION_MAX = 155

function formatCount(value: number): string {
  return value.toLocaleString("en-US")
}

/**
 * Titles for the pages that already earn the clicks. The lead is the query.
 * The benefit is a count that page already computes. Nothing here is invented.
 */
export function breakfastGuideTitle(gradeA: number): string {
  const count = formatCount(gradeA)
  return fitTitle(
    [
      gradeA > 0 ? `Healthy Breakfast Near Me in NYC: ${count} Grade A by 8 AM` : null,
      "Healthy Breakfast Near Me in NYC",
      "Healthy Breakfast NYC",
    ],
    { allowBrand: false, max: TITLE_MAX, cap: TITLE_MAX },
  )
}

export function lateNightGuideTitle(_neighborhoods?: number): string {
  return fitTitle(
    [
      "Healthy Restaurants Open Late in NYC (2026): DOHMH Grade A",
      "Healthy Restaurants Open Late NYC (2026): DOHMH Grade A",
      "Healthy Restaurants Open Late in NYC: DOHMH Grade A",
    ],
    { allowBrand: false },
  )
}

const HEALTH_GRADES_ASK = "What Does an NYC Restaurant Grade Mean? A, B, C and Grade Pending"
const HEALTH_GRADES_ASK_SHORT = "What Does an NYC Grade Mean? A, B, C and Grade Pending"
const HEALTH_GRADES_QUESTION = "What Does an NYC Restaurant Grade Mean?"

export const HEALTH_GRADES_GUIDE_TITLE = fitTitle(
  [
    `${HEALTH_GRADES_ASK} (${CITY_GRADE_A_SHARE} A)`,
    HEALTH_GRADES_ASK,
    `${HEALTH_GRADES_ASK_SHORT} (${CITY_GRADE_A_SHARE} A)`,
    HEALTH_GRADES_ASK_SHORT,
    `${HEALTH_GRADES_QUESTION} (${CITY_GRADE_A_SHARE} A)`,
    HEALTH_GRADES_QUESTION,
  ],
  { allowBrand: false, max: TITLE_MAX, cap: TITLE_MAX },
)

export function healthGradesGuideTitle(): string {
  return HEALTH_GRADES_GUIDE_TITLE
}

export const DIETITIAN_GRADES_GUIDE_TITLE = "How a Dietitian Reads NYC Restaurant Grades"

export const GRADE_PENDING_GUIDE_TITLE = "What Does Grade Pending Mean? NYC Restaurant Signs Explained"

export const GRADE_PENDING_GUIDE_DESCRIPTION =
  "What does Grade Pending mean in NYC? A card posted after a reinspection of 14 or more points, with a B or C, until an OATH hearing. Not a new-restaurant label."

export function dietitianGradesGuideTitle(): string {
  return fitTitle([DIETITIAN_GRADES_GUIDE_TITLE], { allowBrand: false })
}

export function dietCtrTitle(label: string, gradeA: number, count: number): string {
  const graded = gradeA > 0 ? `${formatCount(gradeA)} Grade A` : null
  const listed = count > 0 ? `${formatCount(count)} Listed` : null
  return fitTitle(
    [
      graded ? `${label} Restaurants NYC | ${graded}` : null,
      listed ? `${label} Restaurants NYC | ${listed}` : null,
      `${label} Restaurants NYC`,
    ],
    { allowBrand: false },
  )
}

/**
 * Snippet for "healthy breakfast near me". The query leads. Counts are the
 * caller's Grade A and early-opener totals. A neighborhood leader is added
 * only when that name and count fit the 135 to 155 character band. Official
 * NYC Health Department Grade A is the inspection letter the page already
 * shows. Nothing here is invented.
 */
export function breakfastGuideDescription(input: {
  earlyOpeners: number
  gradeA: number
  boroughName?: string | null
  boroughGradeA?: number | null
  neighborhoodName?: string | null
  neighborhoodGradeA?: number | null
  /** The updated line the page already shows, such as "Updated December 4, 2026." */
  updatedLabel?: string | null
}): string {
  const restaurants = input.gradeA === 1 ? "restaurant" : "restaurants"
  const count = formatCount(input.gradeA)
  const neighborhood = input.neighborhoodName?.replace(/\s+/g, " ").trim() || null
  const neighborhoodGradeA = input.neighborhoodGradeA ?? 0
  const neighborhoodBit = neighborhood && neighborhoodGradeA > 0
    ? `${neighborhood} has ${formatCount(neighborhoodGradeA)} Grade A.`
    : null
  const borough = input.boroughName?.replace(/\s+/g, " ").trim() || null
  const boroughGradeA = input.boroughGradeA ?? 0
  const boroughBit = borough && boroughGradeA > 0
    ? `${borough} has ${formatCount(boroughGradeA)} Grade A.`
    : null
  const candidates: string[] = []
  if (input.gradeA > 0) {
    const lead = `Healthy breakfast near me in NYC: ${count} Grade A ${restaurants} open by 8 AM on weekdays.`
    if (neighborhoodBit) {
      candidates.push(`${lead} ${neighborhoodBit} Official NYC Health Department grades.`)
    }
    if (boroughBit) {
      candidates.push(`${lead} ${boroughBit} Official NYC Health Department grades.`)
    }
    candidates.push(`${lead} Official NYC Health Department grades, listed by neighborhood.`)
    if (input.earlyOpeners > 0) {
      const hold = input.gradeA === 1 ? "holds" : "hold"
      candidates.push(
        `Healthy breakfast near me in NYC: ${count} of ${formatCount(input.earlyOpeners)} restaurants open by 8 AM ${hold} official NYC Health Department Grade A. Listed by neighborhood.`,
      )
    }
  } else {
    candidates.push(
      "Healthy breakfast near me in NYC: published restaurants open by 8 AM on weekdays, listed by neighborhood with official NYC Health Department grades.",
    )
  }
  for (const text of candidates) {
    const plain = text.replace(/\s+/g, " ").trim()
    if (plain.length >= 135 && plain.length <= CTR_DESCRIPTION_MAX) return plain
  }
  for (const text of candidates) {
    const plain = text.replace(/\s+/g, " ").trim()
    if (plain.length <= CTR_DESCRIPTION_MAX) return plain
  }
  return fitCtrBand(candidates[0] ?? "")
}

export function lateNightGuideLede(input: { openLate: number; gradeA: number }): string {
  const listings = input.openLate === 1 ? "published listing is" : "published listings are"
  const hold = input.gradeA === 1 ? "holds" : "hold"
  const openLate = input.openLate.toLocaleString("en-US")
  const gradeA = input.gradeA.toLocaleString("en-US")
  return `Healthy restaurants open late in NYC means a meal after 10pm. ${openLate} ${listings} open past 10pm on at least one day, and ${gradeA} of them ${hold} a matched Grade A. Grade A is a food-safety grade, not a health claim. Hours are the working hours stored on the listing. A close at exactly 10:00 PM does not count.`
}

const LATE_NIGHT_GUIDE_DESCRIPTION_FALLBACK =
  "Healthy restaurants open late in NYC in 2026: listings open past 10pm, late-night takeout and fast-casual across all 5 boroughs, official NYC DOHMH grades."

export function lateNightGuideDescription(input?: { openLate?: number; gradeA?: number }): string {
  const openLate = input?.openLate ?? 0
  const gradeA = input?.gradeA ?? 0
  if (openLate <= 0) return LATE_NIGHT_GUIDE_DESCRIPTION_FALLBACK
  const listings = openLate === 1 ? "published listing is" : "published listings are"
  const hold = gradeA === 1 ? "holds" : "hold"
  const counted = `${formatCount(openLate)} ${listings} open past 10pm in NYC in 2026. ${formatCount(gradeA)} of them ${hold} a matched official NYC DOHMH Grade A.`
  const shorter = openLate === 1
    ? `${formatCount(openLate)} listing is open past 10pm in NYC in 2026. ${formatCount(gradeA)} of them ${hold} official NYC DOHMH Grade A.`
    : `${formatCount(openLate)} listings open past 10pm in NYC in 2026. ${formatCount(gradeA)} of them ${hold} official NYC DOHMH Grade A.`
  const candidates = [
    `${counted} Late-night takeout and fast-casual across all 5 boroughs.`,
    `${shorter} Late-night takeout and fast-casual across all 5 boroughs.`,
    `${counted} Takeout and fast-casual across all 5 boroughs.`,
    `${counted} Late-night takeout and fast-casual, 5 boroughs.`,
    `${shorter} Late-night takeout and fast-casual, 5 boroughs.`,
    `${counted} Takeout and fast-casual, 5 boroughs.`,
    `${shorter} Takeout and fast-casual, 5 boroughs.`,
    `${counted} Takeout, 5 boroughs.`,
    counted,
  ]
  for (const text of candidates) {
    if (text.length >= 140 && text.length <= CTR_DESCRIPTION_MAX) return text
  }
  return LATE_NIGHT_GUIDE_DESCRIPTION_FALLBACK
}

/**
 * Guide keeps the "kosher restaurants nyc" query. The count is the published
 * kosher tag total the guide already renders. Year comes from the live
 * directory record date. A missing year drops the parenthetical. It is never
 * filled from the build clock.
 */
export function kosherGuideTitle(_count: number, year: number | null): string {
  const yearBit = year != null ? ` (${year})` : ""
  return fitTitle(
    [
      `Kosher Restaurants NYC: Grade A 0-13, by Borough${yearBit}`,
      `Kosher Restaurants NYC: Grade A, 0-13 pts${yearBit}`,
      "Kosher Restaurants NYC",
    ],
    { allowBrand: false },
  )
}

/**
 * Neighborhood kosher pages. The neighborhood leads, so the title is not the
 * citywide "Kosher Restaurants NYC" query the guide owns.
 */
export function kosherNeighborhoodTitle(neighborhood: string, gradeA: number): string {
  const place = neighborhood.replace(/\s+/g, " ").trim()
  const benefit = gradeA > 0 ? `${formatCount(gradeA)} Grade A` : null
  const lead = `${place} Kosher Restaurants`
  return fitTitle(
    [benefit ? `${lead} | ${benefit}` : null, lead, place || "Kosher"],
    { allowBrand: false },
  )
}

export function kosherGuideDescription(count: number): string {
  const listed = count === 1
    ? "1 published listing"
    : count > 0
      ? `${formatCount(count)} published listings`
      : "published listings"
  const full = `Kosher Restaurants NYC: ${listed} by borough. Grade A NYC DOHMH inspection grades are 0-13 points. 2026 directory.`
  if (full.length < 155) return full
  return "Kosher Restaurants NYC: Grade A NYC DOHMH inspection grades, 0-13 points, listed by borough. 2026."
}

/**
 * Kosher dietary hub only. Grade A and graded come from the hub’s existing
 * letter-grade counts. Other diet hubs stay on dietHubTitle or dietCtrTitle.
 */
export function kosherHealthGradesTitle(gradeA: number, graded: number): string {
  const ratio = graded > 0 ? `${formatCount(gradeA)} of ${formatCount(graded)} Grade A` : null
  const short = graded > 0 && gradeA > 0 ? `${formatCount(gradeA)} Grade A` : null
  return fitTitle(
    [
      ratio ? `Kosher Restaurant Health Grades NYC: ${ratio}` : null,
      ratio ? `Kosher Health Grades NYC: ${ratio}` : null,
      short ? `Kosher Restaurant Health Grades NYC | ${short}` : null,
      "Kosher Restaurant Health Grades NYC",
    ],
    { allowBrand: false },
  )
}

export function kosherHealthGradesDescription(input: { count: number; gradeA: number; graded: number }): string {
  const ratio = input.graded > 0
    ? `${formatCount(input.gradeA)} of ${formatCount(input.graded)} graded kosher restaurants hold an official NYC DOHMH Grade A.`
    : "No published kosher restaurant has a matched NYC DOHMH letter grade."
  const listed = input.count > 0
    ? `${formatCount(input.count)} published ${input.count === 1 ? "listing carries" : "listings carry"} the kosher tag.`
    : ""
  return fitDescription([`Kosher restaurant health grades in NYC. ${ratio}`], [listed])
}

function citywidePulledLabel(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return CITY_GRADE_FILE.pulledOnLabel
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)
}

export const HEALTH_GRADES_GUIDE_DESCRIPTION = (() => {
  const graded = CITY_GRADE_FILE.letterGraded.toLocaleString("en-US")
  const when = citywidePulledLabel(CITY_GRADE_FILE.pulledOn)
  const text = `A is 0-13 points, B is 14-27, C is 28 or more. Grade Pending is not a letter. ${CITY_GRADE_A_SHARE} of ${graded} graded NYC restaurants are A (DOHMH, ${when}).`
  return text.length <= DESCRIPTION_MAX
    ? text
    : fitDescription(
        ["A is 0-13 points, B is 14-27, C is 28 or more. Grade Pending is not a letter."],
        [`${CITY_GRADE_A_SHARE} of ${graded} graded NYC restaurants are A (DOHMH, ${when}).`],
      )
})()

export const DIETITIAN_GRADES_GUIDE_DESCRIPTION =
  "How a dietitian reads NYC restaurant grades and menu tags, with Lisa Moskovitz, RD, CDN, and six Grade A stops near The NY Nutrition Group."

export const CLEAN_EATING_MANHATTAN_GUIDE_TITLE = "How to Choose a Clean-Eating Restaurant in Manhattan (2026)"

export const CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION =
  "How to judge a Manhattan clean-eating restaurant by its NYC DOHMH grade, score, inspection date, and menu, plus eight Grade A picks."

export function healthGradesGuideDescription(): string {
  return HEALTH_GRADES_GUIDE_DESCRIPTION
}

/**
 * Citywide /healthy-restaurants/low-calorie only.
 * Borough combo pages stay on dietBoroughHubTitle.
 * The lead is the query. The benefit is a count the page already computed.
 */
export const LOW_CALORIE_NEAR_ME_LEAD = "Low Calorie Food Near Me (NYC)"

export function lowCalorieNearMeTitle(gradeA: number, count: number): string {
  const benefit = gradeA > 0
    ? `${formatCount(gradeA)} Grade A`
    : count > 0
      ? `${formatCount(count)} Listed`
      : null
  return fitTitle(
    [
      benefit ? `${LOW_CALORIE_NEAR_ME_LEAD} | ${benefit}` : null,
      LOW_CALORIE_NEAR_ME_LEAD,
    ],
    { allowBrand: false },
  )
}

export function lowCalorieNearMeDescription(input: { gradeA: number; latestDate: string | null }): string {
  const grade = input.gradeA > 0
    ? `${formatCount(input.gradeA)} ${input.gradeA === 1 ? "holds" : "hold"} a NYC DOHMH Grade A.`
    : "None of these listings holds a NYC DOHMH Grade A."
  const dated = input.latestDate ? `Latest inspection ${input.latestDate}.` : ""
  const text = ["Find low calorie food near you in NYC: pick a borough or neighborhood.", grade, dated]
    .filter(Boolean)
    .join(" ")
  if (text.length <= CTR_DESCRIPTION_MAX) return text
  const compactDate = input.latestDate ? `Inspected ${input.latestDate}.` : ""
  const compact = ["Find low calorie food near you in NYC: pick a borough or neighborhood.", grade, compactDate]
    .filter(Boolean)
    .join(" ")
  if (compact.length <= CTR_DESCRIPTION_MAX) return compact
  return fitCtrBand(compact)
}

export function dietCtrDescription(label: string, count: number, gradeA: number): string {
  const name = label.toLowerCase()
  const noun = count === 1 ? "restaurant" : "restaurants"
  const listed = formatCount(count)
  if (gradeA > 0) {
    const verb = gradeA === 1 ? "holds" : "hold"
    return fitCtrBand(
      `${listed} ${name} ${noun} in NYC. ${formatCount(gradeA)} ${verb} an official NYC DOHMH Grade A. The letter on each listing is the latest matched NYC DOHMH inspection.`,
    )
  }
  return fitCtrBand(
    `${listed} ${name} ${noun} in NYC. An official NYC DOHMH grade is shown when a record is matched, and none of these listings hold Grade A on the page.`,
  )
}

/** Keep a finished sentence inside the CTR description band. Do not clip mid-thought. */
function fitCtrBand(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (cleaned.length <= CTR_DESCRIPTION_MAX) return cleaned
  const sentences = cleaned.split(/(?<=\.)\s+/)
  let cut = ""
  for (const sentence of sentences) {
    const next = cut ? `${cut} ${sentence}` : sentence
    if (next.length > CTR_DESCRIPTION_MAX) break
    cut = next
  }
  return cut || cleaned
}

export function homeTitle(gradeA: number, year: number): string {
  const count = gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null
  return fitTitle(
    [
      count ? `Healthy Restaurants NYC ${year} | ${count}` : null,
      `Healthy Restaurants NYC ${year}`,
    ],
    { allowBrand: false }
  )
}

export function neighborhoodHubTitle(hood: string, borough: string, gradeA: number, year: number): string {
  const place = `${hood}, ${spokenBorough(borough)}`
  const count = gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null
  return fitTitle(
    [
      count ? `Healthy Restaurants in ${place} | ${count}` : null,
      count ? `Healthy Restaurants in ${hood} ${year} | ${count}` : null,
      count ? `Healthy Restaurants in ${hood} | ${count}` : null,
      count ? `Healthy Restaurants, ${hood} | ${count}` : null,
      `Healthy Restaurants in ${hood}`,
    ],
    { allowBrand: false }
  )
}

export function boroughHubTitle(
  borough: string,
  gradeA: number,
  year: number,
  listed?: number | null,
  monthLabel?: string | null,
): string {
  const place = spokenBorough(borough)
  const count = gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null
  const ratio = borough.trim().toLowerCase() === "manhattan" && gradeA > 0 && listed != null && listed > 0
    ? `${count} of ${listed.toLocaleString("en-US")}`
    : null
  const dated = monthLabel?.replace(/\s+/g, " ").trim() || null
  return fitTitle(
    [
      ratio && dated ? `Healthy Restaurants in ${place}: ${ratio} (${dated})` : null,
      ratio ? `Healthy Restaurants in ${place}: ${ratio}` : null,
      count && dated && borough.trim().toLowerCase() === "manhattan"
        ? `Healthy Restaurants in ${place}: ${count} (${dated})`
        : null,
      count ? `Healthy Restaurants in ${place} ${year} | ${count}` : null,
      count ? `Healthy Restaurants in ${place} | ${count}` : null,
      `Healthy Restaurants in ${place} ${year}`,
      `Healthy Restaurants in ${place}`,
    ],
    { allowBrand: false }
  )
}

/** Manhattan hub meta. Other borough hubs keep the description built on the page. */
export function manhattanHubDescription(count: number, gradeA: number): string {
  const listed = formatCount(count)
  const hold = gradeA === 0
    ? "None hold Grade A."
    : `${formatCount(gradeA)} ${gradeA === 1 ? "holds" : "hold"} Grade A.`
  return fitDescription(
    [`Browse ${listed} Manhattan restaurants by official NYC Grade A, diet and neighborhood. ${hold}`],
    [],
  )
}

/** "Nov 2026" from a "November 2026" inspection month. */
export function shortGradeMonth(label: string | null): string | null {
  if (!label) return null
  const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(label.trim())
  if (!match) return label
  return `${match[1].slice(0, 3)} ${match[2]}`
}

/** Grade A hub title: "Grade A Restaurants in {Area} ({n}, {Mon YYYY})". */
export function gradeAHubTitle(area: string, total: number, month: string | null): string {
  const count = total.toLocaleString("en-US")
  const dated = month ? `${count}, ${month}` : count
  return fitTitle(
    [
      `Grade A Restaurants in ${area} (${dated})`,
      `Grade A in ${area} (${dated})`,
      `Grade A in ${area} (${count})`,
      `Grade A in ${area}`,
    ],
    { allowBrand: false, max: TITLE_MAX, cap: TITLE_MAX }
  )
}

export function dietHubTitle(label: string, count: number, gradeA: number, year: number): string {
  const bits = [
    count > 0 ? `${count.toLocaleString("en-US")} Listed` : null,
    gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null,
  ].filter(Boolean)
  const benefit = bits.join(", ")
  return fitTitle(
    [
      benefit ? `${label} Restaurants NYC ${year} | ${benefit}` : null,
      benefit ? `${label} Restaurants NYC | ${benefit}` : null,
      `${label} Restaurants NYC ${year}`,
      `${label} Restaurants NYC`,
    ],
    { allowBrand: false }
  )
}

/**
 * Staten Island borough hub only. Other boroughs stay on boroughHubTitle.
 * Counts come from the hub's published Grade A query.
 */
export function statenIslandHealthyTitle(gradeA: number, count: number): string {
  const nycGrade = gradeA > 0 ? `${formatCount(gradeA)} NYC Grade A` : null
  const listed = count > 0 && gradeA > 0 ? `${formatCount(count)} Listed, ${formatCount(gradeA)} Grade A` : null
  return fitTitle(
    [
      nycGrade ? `Healthy Restaurants in Staten Island: ${nycGrade}` : null,
      listed ? `Healthy Restaurants Staten Island | ${listed}` : null,
      gradeA > 0 ? `Healthy Restaurants in Staten Island | ${formatCount(gradeA)} Grade A` : null,
      "Healthy Restaurants in Staten Island",
    ],
    { allowBrand: false },
  )
}

export function statenIslandHealthyDescription(input: {
  count: number
  gradeA: number
  dataMonth: string | null
}): string {
  const listed = `${formatCount(input.count)} healthy restaurants in Staten Island.`
  const grade = input.gradeA > 0
    ? `${formatCount(input.gradeA)} hold an official NYC DOHMH Grade A.`
    : "A NYC DOHMH grade is shown when a record is matched."
  return fitDescription(
    [`${listed} ${grade} Browse by neighborhood and inspection letter.`],
    [input.dataMonth ? `Matched inspections as of ${input.dataMonth}.` : ""].filter(Boolean),
  )
}

/**
 * Citywide halal hub only. Other diet hubs stay on dietHubTitle or dietCtrTitle.
 */
export function halalHubTitle(count: number, gradeA: number): string {
  const ratio = count > 0 && gradeA > 0 ? `${formatCount(gradeA)} of ${formatCount(count)} Grade A` : null
  const nycGrade = gradeA > 0 ? `${formatCount(gradeA)} NYC Grade A` : null
  return fitTitle(
    [
      ratio ? `Halal Restaurants NYC: ${ratio}` : null,
      nycGrade ? `Halal Restaurants NYC | ${nycGrade}` : null,
      "Halal Restaurants NYC",
    ],
    { allowBrand: false },
  )
}

export function halalHubDescription(input: {
  count: number
  gradeA: number
  graded: number
  split: string
  dataMonth: string | null
}): string {
  const grade = input.graded > 0 && input.gradeA > 0
    ? `${formatCount(input.gradeA)} of ${formatCount(input.graded)} graded halal restaurants in NYC hold a NYC DOHMH Grade A.`
    : `${formatCount(input.count)} halal restaurants in NYC.`
  const listed = input.split
    ? `${formatCount(input.count)} published listings: ${input.split}.`
    : `${formatCount(input.count)} published listings.`
  return fitDescription(
    [grade, listed],
    [input.dataMonth ? `Data as of ${input.dataMonth}.` : ""].filter(Boolean),
  )
}

/** SoHo neighborhood halal hub only. Other neighborhood diet pages stay on buildPipeTitle. */
export function sohoHalalTitle(count: number, gradeA: number): string {
  const nycGrade = gradeA > 0 ? `${formatCount(gradeA)} NYC Grade A` : null
  const listed = count > 0 && gradeA > 0 ? `${formatCount(count)} Listed, ${formatCount(gradeA)} Grade A` : null
  return fitTitle(
    [
      nycGrade ? `Halal Food in SoHo | ${nycGrade}` : null,
      listed ? `Halal Food in SoHo: ${listed}` : null,
      "Halal Food in SoHo",
    ],
    { allowBrand: false },
  )
}

export function sohoHalalDescription(input: { count: number; gradeA: number }): string {
  const listed = `${formatCount(input.count)} published halal ${input.count === 1 ? "restaurant" : "restaurants"}`
  const grade = input.gradeA > 0
    ? `${formatCount(input.gradeA)} hold a NYC DOHMH Grade A.`
    : "A NYC DOHMH grade is shown when a record is matched."
  return fitDescription(
    [`Halal food in SoHo: ${listed}. ${grade} See inspection grades and ratings on each listing.`],
    [],
  )
}

/** Paginated Grade A title. Includes "| Page N" and stays within 60 characters. */
export function gradeAPagedTitle(place: string, page: number): string {
  const pageLabel = `Page ${page}`
  const brand = BRAND_NAME
  const candidates = [
    `Grade A Restaurants in ${place}`,
    `Grade A in ${place}`,
    `${place} Grade A`,
    "Grade A Restaurants",
    "Grade A",
  ]
  for (const keyword of candidates) {
    const full = `${keyword} | ${pageLabel} | ${brand}`
    if (full.length <= TITLE_MAX) return full
  }
  return `Grade A | ${pageLabel}`
}

export function gradeAPageDescription(input: {
  total: number
  place: string
  page: number
  pages: number
}): string {
  const lead = `${input.total.toLocaleString("en-US")} published restaurants in ${input.place} hold a NYC DOHMH Grade A.`
  const source = "Grades come from the city's inspection dataset."
  const pageBit = input.page > 1 ? `Page ${input.page} of ${input.pages}.` : ""
  const full = [lead, source, pageBit].filter(Boolean).join(" ")
  if (full.length <= DESCRIPTION_MAX) return full
  const shorter = [lead, pageBit].filter(Boolean).join(" ")
  if (shorter.length <= DESCRIPTION_MAX) return shorter
  return clipText(pageBit || lead, DESCRIPTION_MAX)
}

export function dietBoroughHubTitle(label: string, borough: string, count: number, gradeA: number, year: number): string {
  const place = spokenBorough(borough)
  const bits = [
    count > 0 ? `${count.toLocaleString("en-US")} Listed` : null,
    gradeA > 0 ? `${gradeA.toLocaleString("en-US")} Grade A` : null,
  ].filter(Boolean)
  const listed = bits.join(", ")
  return fitTitle(
    [
      listed ? `${label} Restaurants in ${place} ${year} | ${listed}` : null,
      listed ? `${label} Restaurants in ${place} | ${listed}` : null,
      listed ? `${label} in ${place} | ${listed}` : null,
      `${label} Restaurants in ${place}`,
    ],
    { allowBrand: false }
  )
}

export const GUIDE_DESCRIPTIONS: Record<string, string> = {
  "nyc-health-grades-explained": HEALTH_GRADES_GUIDE_DESCRIPTION,
  "what-does-grade-pending-mean": GRADE_PENDING_GUIDE_DESCRIPTION,
  "how-a-dietitian-reads-nyc-restaurant-grades": DIETITIAN_GRADES_GUIDE_DESCRIPTION,
  "how-to-choose-clean-eating-restaurants-manhattan": CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION,
  "nyc-restaurant-inspection-process":
    "NYC DOHMH restaurant inspections in 2026: 0-13 pts is Grade A, 14-27 is B, 28+ is C. What Grade Pending means after a 14+ reinspection.",
  "vegan-nyc-borough-guide":
    "How Eat Real Food NYC tags vegan restaurants, and how those tagged kitchens are spread across the five boroughs.",
  "halal-food-guide-nyc":
    "How this directory tags halal restaurants in NYC, what we can and cannot verify about certification, and where tagged kitchens cluster.",
  "gluten-free-dining-nyc":
    "How this directory tags gluten-free restaurants in NYC. A health grade does not measure cross-contact.",
  "how-eat-healthy-nyc-15-dollars":
    "Practical ways to eat in NYC on about $15, using published listings you can filter by neighborhood and diet tag.",
  "best-healthy-neighborhoods-nyc":
    "NYC neighborhoods with at least 10 published listings, ranked in 2026 by the share holding a NYC DOHMH Grade A.",
  "hidden-gem-restaurants-nyc":
    "Hidden gems here are restaurants rated 4.5 or higher with fewer than 200 reviews. This page explains that rule.",
  "kosher-dining-nyc-guide":
    "Kosher Restaurants NYC by borough. Grade A NYC DOHMH inspection grades are 0-13 points. 2026 directory.",
  "late-night-healthy-eating-nyc":
    "Healthy restaurants open late in NYC in 2026: listings open past 10pm, late-night takeout and fast-casual across all 5 boroughs, official NYC DOHMH grades.",
  "seafood-healthy-restaurants-nyc":
    "Seafood-focused listings in the NYC directory, with the matched NYC DOHMH grade shown when we have one.",
  "healthy-breakfast-nyc":
    "Healthy breakfast near me in NYC: published Grade A restaurants open by 8 AM on weekdays, listed by borough and neighborhood.",
  "high-protein-meals-nyc":
    "High protein meals in NYC: steak, seafood, poke, chicken, and grill restaurants that hold a current NYC DOHMH Grade A, by borough.",
  "healthy-office-catering-nyc":
    "Healthy office catering in NYC: Grade A restaurants in eight business districts, with dietary tag counts and how a catering request works.",
}
