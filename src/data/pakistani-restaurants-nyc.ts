import { dohmhSourceUrl } from "@/lib/dohmh-source-url"
import { guideAuthors } from "@/lib/founders"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import {
  gradeRank,
  inspectionGradeLabel,
  pickLatestInspection,
  type PickedInspection,
} from "@/lib/latest-scored-inspection"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { GUIDE_KEYWORDS } from "@/config/keywords"
import { boroughToSlug, neighborhoodToSlug } from "@/lib/utils"
import rawRows from "@/data/pakistani-inspections-43nn-pn8j.json"
import listingMatches from "@/data/pakistani-listing-matches.json"
import unmatchedListings from "@/data/pakistani-unmatched-listings.json"
import ntaNames from "@/data/fall-2026-neighborhoods.json"
import nta2010Names from "@/data/nta-2010-names.json"

/**
 * Pakistani restaurants in NYC Open Data dataset 43nn-pn8j.
 * Pulled 2026-12-02 (America/New_York). Filter: cuisine_description
 * equal to Pakistani. This pull returned that exact cuisine description only.
 * Dataset record_date and the newest inspection_date are the file-level
 * maxima from that same pull, not the maxima inside the Pakistani subset.
 * January 1, 1900 rows are the city's not-yet-inspected placeholder and are
 * excluded from inspected counts. This extract has none.
 * Published listings were matched on 2026-12-02 when the normalized name
 * and building number agreed with one CAMIS in the same borough. A listing
 * name that adds words after the city DBA can still match. A shared phone
 * number does not. Dera Restaurant is the one published listing at
 * 72-09 Broadway, Queens. The city DBA on that CAMIS is DERA.
 * Do not invent dishes, prices, hours, or quotes.
 */

export const PAKISTANI_PATH = "/guides/pakistani-restaurants-nyc"
export const PAKISTANI_KEYWORD = GUIDE_KEYWORDS["pakistani-restaurants-nyc"]
export const PAKISTANI_TITLE = "Pakistani Restaurants NYC: Inspection Grades Checked (2026)"
export const PAKISTANI_SHORT_TITLE = "Pakistani Restaurants NYC"
export const PAKISTANI_PUBLISHED = "2026-12-02"
export const PAKISTANI_UPDATED = "2026-12-02"
export const DOHMH_DATASET_ID = "43nn-pn8j"
export const DOHMH_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
export const NYC_HEALTH_GRADING_URL =
  "https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page"
export const DOHMH_RECORD_DATE = "2026-12-01T06:00:20.000"
export const DOHMH_NEWEST_INSPECTION_DATE = "2026-11-30"
export const DOHMH_FILE_ROWS = 294327
export const PAKISTANI_PULLED_ON = "2026-12-02"
export const PAKISTANI_WHERE = "cuisine_description = 'Pakistani'"
export const PAKISTANI_NOTABLE_MIN = 4
export const CONEY_STREET = "CONEY ISLAND AVENUE"
export const BATH_STREET = "BATH AVENUE"
export const DERA_CAMIS = "41376444"
export const DERA_SLUG = "dera-restaurant-jackson"
export const DERA_SHORT_VIDEO_ID = "Yx-dcjJIjrQ"
export const BROOKLYN_HUB = "/nyc/brooklyn/healthy-restaurants"
export const QUEENS_HUB = "/nyc/queens/healthy-restaurants"
export const JACKSON_HEIGHTS_HUB = `/nyc/queens/${neighborhoodToSlug("Jackson Heights")}/healthy-restaurants`
export const FLATBUSH_HUB = `/nyc/brooklyn/${neighborhoodToSlug("Flatbush")}/healthy-restaurants`

const BOROUGH_ORDER = ["Brooklyn", "Queens", "Manhattan", "Bronx", "Staten Island"]

interface RawRow {
  camis: string
  dba: string
  boro?: string
  building?: string
  street?: string
  zipcode?: string
  phone?: string
  cuisine_description?: string
  inspection_date?: string
  grade?: string
  score?: string
  nta?: string
}

export interface ListingMatch {
  camis: string
  slug: string
  listingName: string
  type: string
  neighborhood: string
  borough: string
  rating: number | null
  reviews: number | null
  tags: string[]
}

export interface UnmatchedListing {
  slug: string
  name: string
  type: string | null
  neighborhood: string | null
  borough: string | null
}

export interface PakistaniRestaurant {
  rank: number
  camis: string
  name: string
  officialDba: string
  borough: string
  neighborhood: string | null
  ntaCode: string | null
  ntaName: string | null
  street: string | null
  place: string
  address: string
  gradeCode: string | null
  gradeLabel: string
  score: number | null
  inspectionDate: string | null
  inspectionDateLabel: string | null
  kind: PickedInspection["kind"]
  slug: string | null
  factualLine: string
  olderGrade: PickedInspection["olderGrade"]
  skippedBlankDate: string | null
}

export interface NtaCount {
  code: string
  name: string
  borough: string
  count: number
  gradeA: number
}

function labelIso(iso: string): string {
  const date = parseInspectionDate(iso)
  if (!date) throw new Error(`bad date ${iso}`)
  return formatLongDate(date)
}

export const DOHMH_RECORD_DATE_LABEL = labelIso(DOHMH_RECORD_DATE)
export const DOHMH_NEWEST_INSPECTION_LABEL = labelIso(DOHMH_NEWEST_INSPECTION_DATE)
export const PAKISTANI_PULLED_ON_LABEL = labelIso(PAKISTANI_PULLED_ON)

const NTA_NAMES = new Map(ntaNames.map((row) => [row.code, row.name]))
const NTA_2010 = new Map(nta2010Names.map((row) => [row.code, row.name]))
const MATCHES = new Map((listingMatches as ListingMatch[]).map((match) => [match.camis, match]))

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word === "&") return "&"
      const ordinal = word.match(/^(\d+)(st|nd|rd|th)$/i)
      if (ordinal) return `${ordinal[1]}${ordinal[2].toLowerCase()}`
      if (/^\d/.test(word)) return word
      if (/^[ivx]+$/i.test(word) && word.length <= 4) return word.toUpperCase()
      const lower = word.toLowerCase()
      if (lower.startsWith("mac") && lower.length > 4) {
        return `Mac${lower.charAt(3).toUpperCase()}${lower.slice(4)}`
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(" ")
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US")
}

function formatRating(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value)
}

function tagPhrase(tags: string[]): string {
  if (tags.length === 0) return ""
  if (tags.length === 1) return `, with the ${tags[0]} tag`
  if (tags.length === 2) return `, with ${tags[0]} and ${tags[1]} tags`
  return `, with ${tags.slice(0, -1).join(", ")}, and ${tags[tags.length - 1]} tags`
}

function article(type: string): string {
  return /^[aeiou]/i.test(type) ? "an" : "a"
}

function factualLine(match: ListingMatch | undefined): string {
  if (!match) return "City cuisine description: Pakistani. No published listing matched this name and address."
  const rating =
    match.rating == null || match.reviews == null
      ? ""
      : `, rated ${formatRating(match.rating)} from ${formatCount(match.reviews)} reviews`
  return `Published as ${match.listingName} in ${match.neighborhood}, ${match.borough}, ${article(match.type)} ${match.type}${rating}${tagPhrase(match.tags)}.`
}

function addressFrom(row: RawRow): string {
  const street = row.street ? titleCase(row.street) : ""
  const building = row.building?.trim() ?? ""
  const line = [building, street].filter(Boolean).join(" ")
  const borough = row.boro?.trim() || ""
  const zip = row.zipcode?.trim()
  const tail = zip ? `${borough}, NY ${zip}` : borough
  return [line, tail].filter(Boolean).join(", ")
}

function isPakistani(value: string | undefined): boolean {
  return value === "Pakistani"
}

function buildRestaurants(): PakistaniRestaurant[] {
  const rows = rawRows as RawRow[]
  const byCamis = new Map<string, RawRow[]>()
  for (const row of rows) {
    if (!isPakistani(row.cuisine_description)) {
      throw new Error(`row ${row.camis} is outside the Pakistani filter`)
    }
    const list = byCamis.get(row.camis) ?? []
    list.push(row)
    byCamis.set(row.camis, list)
  }

  const built: PakistaniRestaurant[] = []
  for (const [camis, group] of byCamis) {
    const picked = pickLatestInspection(
      group.map((row) => ({
        inspectionDate: row.inspection_date,
        grade: row.grade,
        score: row.score,
      }))
    )
    const chosenDay = picked.inspectionDate
    const onDay = chosenDay ? group.filter((row) => row.inspection_date?.slice(0, 10) === chosenDay) : []
    const source = onDay.find((row) => row.dba && row.street) ?? onDay[0] ?? group.find((row) => row.dba) ?? group[0]
    const match = MATCHES.get(camis)
    const nta = source.nta || group.find((row) => row.nta)?.nta || null
    const ntaName = nta ? NTA_NAMES.get(nta) ?? NTA_2010.get(nta) ?? null : null
    if (nta && !ntaName) throw new Error(`missing NTA name ${nta}`)
    const neighborhood = match?.neighborhood ?? ntaName
    const borough = (source.boro ?? "").trim()
    const place = neighborhood ? `${neighborhood}, ${borough}` : borough
    built.push({
      rank: 0,
      camis,
      name: match?.listingName ?? titleCase(source.dba),
      officialDba: source.dba,
      borough,
      neighborhood,
      ntaCode: nta,
      ntaName,
      street: source.street?.trim() || null,
      place,
      address: addressFrom(source),
      gradeCode: picked.grade,
      gradeLabel: inspectionGradeLabel(picked.kind, picked.grade),
      score: picked.score,
      inspectionDate: picked.inspectionDate,
      inspectionDateLabel: picked.inspectionDate ? labelIso(picked.inspectionDate) : null,
      kind: picked.kind,
      slug: match?.slug ?? null,
      factualLine: factualLine(match),
      olderGrade: picked.olderGrade,
      skippedBlankDate: picked.skippedBlankDate,
    })
  }
  return built
}

function compareRestaurants(a: PakistaniRestaurant, b: PakistaniRestaurant): number {
  const byGrade = gradeRank(a.kind, a.gradeCode) - gradeRank(b.kind, b.gradeCode)
  if (byGrade !== 0) return byGrade
  const scoreA = a.score ?? Number.POSITIVE_INFINITY
  const scoreB = b.score ?? Number.POSITIVE_INFINITY
  if (scoreA !== scoreB) return scoreA - scoreB
  const dateA = a.inspectionDate ?? ""
  const dateB = b.inspectionDate ?? ""
  if (dateA !== dateB) return dateA < dateB ? 1 : -1
  return a.name.localeCompare(b.name)
}

const builtRestaurants = buildRestaurants()

export const PAKISTANI_BOROUGHS = [...BOROUGH_ORDER, ...builtRestaurants.map((row) => row.borough).filter((borough) => !BOROUGH_ORDER.includes(borough))]
  .filter((borough, index, list) => borough && list.indexOf(borough) === index)
  .map((borough) => {
    const restaurants = builtRestaurants.filter((row) => row.borough === borough).sort(compareRestaurants)
    restaurants.forEach((row, index) => {
      row.rank = index + 1
    })
    return {
      borough,
      href: `/nyc/${boroughToSlug(borough)}/healthy-restaurants`,
      restaurants,
      gradeA: restaurants.filter((row) => row.gradeCode === "A").length,
      inspected: restaurants.filter((row) => row.kind === "inspection").length,
    }
  })
  .filter((group) => group.restaurants.length > 0)

export const PAKISTANI_RESTAURANTS = PAKISTANI_BOROUGHS.flatMap((group) => group.restaurants)
export const PAKISTANI_ESTABLISHMENT_COUNT = PAKISTANI_RESTAURANTS.length
export const PAKISTANI_INSPECTED_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.kind === "inspection").length
export const PAKISTANI_NOT_YET_INSPECTED_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.kind === "not-yet-inspected").length
export const PAKISTANI_GRADE_A_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.gradeCode === "A").length
export const PAKISTANI_GRADE_B_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.gradeCode === "B").length
export const PAKISTANI_GRADE_C_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.gradeCode === "C").length
export const PAKISTANI_GRADE_PENDING_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.gradeLabel === "Grade Pending").length
export const PAKISTANI_NOT_YET_GRADED_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.gradeLabel === "Not Yet Graded").length
export const PAKISTANI_PLACEHOLDER_ROW_COUNT = (rawRows as RawRow[]).filter((row) => (row.inspection_date ?? "").slice(0, 10) < "1901-01-01" && (row.inspection_date ?? "").length > 0).length
export const PAKISTANI_ROW_COUNT = (rawRows as RawRow[]).length
export const PAKISTANI_LINKED_COUNT = PAKISTANI_RESTAURANTS.filter((row) => row.slug).length
export const PAKISTANI_BOROUGH_ONLY = PAKISTANI_RESTAURANTS.filter((row) => !row.neighborhood)
export const PAKISTANI_UNMATCHED = unmatchedListings as UnmatchedListing[]

function ntaCounts(): NtaCount[] {
  const grouped = new Map<string, NtaCount>()
  for (const row of PAKISTANI_RESTAURANTS) {
    if (!row.ntaCode || !row.ntaName) continue
    const current = grouped.get(row.ntaCode) ?? {
      code: row.ntaCode,
      name: row.ntaName,
      borough: row.borough,
      count: 0,
      gradeA: 0,
    }
    if (current.borough !== row.borough) throw new Error(`NTA ${row.ntaCode} spans boroughs`)
    current.count += 1
    if (row.gradeCode === "A") current.gradeA += 1
    grouped.set(row.ntaCode, current)
  }
  return [...grouped.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

export const PAKISTANI_NTAS = ntaCounts()
export const PAKISTANI_NOTABLE_NTAS = PAKISTANI_NTAS.filter((row) => row.count >= PAKISTANI_NOTABLE_MIN)

function requireNta(code: string): NtaCount {
  const row = PAKISTANI_NTAS.find((item) => item.code === code)
  if (!row) throw new Error(`missing NTA ${code}`)
  return row
}

export const FLATBUSH_NTA = requireNta("BK42")
export const JACKSON_HEIGHTS_NTA = requireNta("QN28")
export const BATH_BEACH_NTA = requireNta("BK27")
export const CONEY_OUTSIDE_NTA = requireNta("BK41")

export const PAKISTANI_CONEY = PAKISTANI_RESTAURANTS.filter((row) => row.street === CONEY_STREET)
export const PAKISTANI_CONEY_COUNT = PAKISTANI_CONEY.length
export const PAKISTANI_CONEY_IN_FLATBUSH = PAKISTANI_CONEY.filter((row) => row.ntaCode === FLATBUSH_NTA.code).length
export const PAKISTANI_BATH = PAKISTANI_RESTAURANTS.filter((row) => row.street === BATH_STREET)
export const PAKISTANI_BATH_COUNT = PAKISTANI_BATH.length
export const CONEY_STREET_LABEL = titleCase(CONEY_STREET)
export const BATH_STREET_LABEL = titleCase(BATH_STREET)

if (PAKISTANI_NTAS[0]?.code !== "BK42") throw new Error("top NTA changed; rewrite the intro")
if (JACKSON_HEIGHTS_NTA.count !== BATH_BEACH_NTA.count) {
  throw new Error("Jackson Heights and Bath Beach counts are not tied; rewrite the intro")
}
if (PAKISTANI_CONEY.some((row) => row.borough !== "Brooklyn")) {
  throw new Error("Coney Island Avenue is not entirely in Brooklyn; rewrite the intro")
}
if (PAKISTANI_CONEY_IN_FLATBUSH !== FLATBUSH_NTA.count) {
  throw new Error("Flatbush is not entirely on Coney Island Avenue; rewrite the neighborhood section")
}
if (PAKISTANI_CONEY_COUNT - PAKISTANI_CONEY_IN_FLATBUSH !== 1) {
  throw new Error("Coney Island Avenue split changed; rewrite the neighborhood section")
}
if (PAKISTANI_CONEY.some((row) => row.ntaCode !== "BK42" && row.ntaCode !== "BK41")) {
  throw new Error("Coney Island Avenue NTA split changed; rewrite the neighborhood section")
}
if (PAKISTANI_BATH_COUNT !== BATH_BEACH_NTA.count || PAKISTANI_BATH.some((row) => row.ntaCode !== "BK27")) {
  throw new Error("Bath Avenue is not the same set as Bath Beach; rewrite the Brooklyn section")
}
if (CONEY_STREET_LABEL !== "Coney Island Avenue" || BATH_STREET_LABEL !== "Bath Avenue") {
  throw new Error("street label changed; rewrite the copy")
}

const streetCounts = new Map<string, number>()
for (const row of PAKISTANI_RESTAURANTS) {
  if (!row.street) continue
  const key = `${row.borough}|${row.street}`
  streetCounts.set(key, (streetCounts.get(key) ?? 0) + 1)
}
const busiestStreet = Math.max(...streetCounts.values())
if (streetCounts.get(`Brooklyn|${CONEY_STREET}`) !== busiestStreet) {
  throw new Error("Coney Island Avenue is not the busiest street; rewrite the where answer")
}

const brooklynGroup = PAKISTANI_BOROUGHS.find((group) => group.borough === "Brooklyn")
if (!brooklynGroup) throw new Error("Brooklyn is missing from the Pakistani extract")
export const PAKISTANI_BROOKLYN_COUNT = brooklynGroup.restaurants.length
export const PAKISTANI_BROOKLYN_GRADE_A_COUNT = brooklynGroup.gradeA
if (PAKISTANI_BOROUGHS.some((group) => group.borough !== "Brooklyn" && group.restaurants.length >= PAKISTANI_BROOKLYN_COUNT)) {
  throw new Error("Brooklyn is not the largest borough; rewrite the where answer")
}

const queensGroup = PAKISTANI_BOROUGHS.find((group) => group.borough === "Queens")
if (!queensGroup) throw new Error("Queens is missing from the Pakistani extract")
export const PAKISTANI_QUEENS_COUNT = queensGroup.restaurants.length
export const PAKISTANI_QUEENS_GRADE_A_COUNT = queensGroup.gradeA

export const PAKISTANI_DESCRIPTION = `${formatCount(PAKISTANI_ESTABLISHMENT_COUNT)} Pakistani restaurants are in the NYC inspection file, ${formatCount(PAKISTANI_BROOKLYN_COUNT)} of them in Brooklyn. ${formatCount(PAKISTANI_GRADE_A_COUNT)} hold a Grade A. DOHMH dataset ${DOHMH_DATASET_ID}, record date ${DOHMH_RECORD_DATE_LABEL}.`

export const PAKISTANI_INTRO = `${formatCount(PAKISTANI_ESTABLISHMENT_COUNT)} establishments in the NYC inspection file list Pakistani cuisine; ${formatCount(PAKISTANI_BROOKLYN_COUNT)} are in Brooklyn. ${formatCount(PAKISTANI_CONEY_COUNT)} are on ${CONEY_STREET_LABEL} in Brooklyn. ${FLATBUSH_NTA.name} (${FLATBUSH_NTA.code}) has ${formatCount(FLATBUSH_NTA.count)}, and ${formatCount(FLATBUSH_NTA.gradeA)} of those hold a Grade A. ${JACKSON_HEIGHTS_NTA.name} (${JACKSON_HEIGHTS_NTA.code}) and ${BATH_BEACH_NTA.name} (${BATH_BEACH_NTA.code}) each have ${formatCount(JACKSON_HEIGHTS_NTA.count)}. ${formatCount(PAKISTANI_GRADE_A_COUNT)} hold a Grade A citywide. ${formatCount(PAKISTANI_INSPECTED_COUNT)} have an inspection date after the January 1, 1900 placeholder. ${FOOD_SAFETY_SENTENCE}`

function olderGradePhrase(grade: string): string {
  if (grade === "A" || grade === "B" || grade === "C") return `Grade ${grade}`
  if (grade === "Z" || grade === "P") return "Grade Pending"
  return `grade code ${grade}`
}

function olderGradeSentence(row: PakistaniRestaurant): string | null {
  if (!row.olderGrade) return null
  const score = row.olderGrade.score == null ? "no score" : `score ${row.olderGrade.score}`
  return `${row.name} also has an older ${olderGradePhrase(row.olderGrade.grade)}, ${score}, on ${labelIso(row.olderGrade.inspectionDate)}. The table uses the later visit.`
}

function skippedBlankSentence(row: PakistaniRestaurant): string | null {
  if (!row.skippedBlankDate) return null
  return `${row.name} has a later row on ${labelIso(row.skippedBlankDate)} with no grade and no score. That row is not used. The table uses ${row.inspectionDateLabel}.`
}

export const PAKISTANI_EXCEPTIONS = PAKISTANI_RESTAURANTS.flatMap((row) => {
  const lines = [olderGradeSentence(row), skippedBlankSentence(row)].filter((line): line is string => Boolean(line))
  return lines
})

const dera = PAKISTANI_RESTAURANTS.find((row) => row.camis === DERA_CAMIS)
if (!dera) throw new Error("Dera CAMIS missing from the Pakistani extract")
if (dera.slug !== DERA_SLUG) throw new Error(`Dera listing slug changed: ${dera.slug}`)
if (dera.gradeCode !== "A" || dera.score !== 12 || dera.inspectionDate !== "2026-08-05") {
  throw new Error(`Dera record changed: ${dera.gradeCode} ${dera.score} ${dera.inspectionDate}`)
}
if (dera.ntaCode !== "QN28" || dera.officialDba !== "DERA") {
  throw new Error(`Dera place changed: ${dera.ntaCode} ${dera.officialDba}`)
}

export const DERA = dera

export const PAKISTANI_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "How many Pakistani restaurants are in NYC?",
    answer: `The NYC Open Data restaurant inspection file, dataset ${DOHMH_DATASET_ID}, lists ${formatCount(PAKISTANI_ESTABLISHMENT_COUNT)} distinct CAMIS values whose cuisine description is Pakistani. Every row in this extract has cuisine description Pakistani. ${formatCount(PAKISTANI_BROOKLYN_COUNT)} of them are in Brooklyn. ${formatCount(PAKISTANI_CONEY_COUNT)} are on ${CONEY_STREET_LABEL} in Brooklyn. That count is establishments in the city file, not the number of published listings on this site. The dataset record_date is ${DOHMH_RECORD_DATE_LABEL} (${DOHMH_RECORD_DATE}). The newest inspection_date in the file is ${DOHMH_NEWEST_INSPECTION_LABEL}.`,
  },
  {
    question: "How many Pakistani restaurants in NYC hold a Grade A?",
    answer: `${formatCount(PAKISTANI_GRADE_A_COUNT)} of the ${formatCount(PAKISTANI_ESTABLISHMENT_COUNT)} hold a Grade A on the latest inspection that has a letter or a score. ${formatCount(FLATBUSH_NTA.gradeA)} of the ${formatCount(FLATBUSH_NTA.count)} in ${FLATBUSH_NTA.name} hold a Grade A. ${formatCount(JACKSON_HEIGHTS_NTA.gradeA)} of the ${formatCount(JACKSON_HEIGHTS_NTA.count)} in ${JACKSON_HEIGHTS_NTA.name} hold a Grade A. ${FOOD_SAFETY_SENTENCE} On this page a Grade A is the letter A on that inspection. A later visit that has a score and no letter is not counted as an A. The other current results are ${formatCount(PAKISTANI_GRADE_B_COUNT)} Grade B, ${formatCount(PAKISTANI_GRADE_PENDING_COUNT)} Grade Pending, and ${formatCount(PAKISTANI_NOT_YET_GRADED_COUNT)} Not Yet Graded. Grade C on that latest inspection: ${formatCount(PAKISTANI_GRADE_C_COUNT)}.`,
  },
  {
    question: "What does an inspection score of 12 mean?",
    answer: `A score of 12 is inside the Grade A band of 0 to 13. A score of 13 is the last point of the A band. A score of 14 starts the B band. ${FOOD_SAFETY_SENTENCE} Dera Restaurant at ${DERA.address}, ${DERA.place}, CAMIS ${DERA_CAMIS}, scored ${DERA.score} on ${DERA.inspectionDateLabel}, and the letter on that inspection is ${DERA.gradeCode}. The December 1, 2026 YouTube Short describes this record.`,
  },
  {
    question: "Where in NYC are the Pakistani restaurants in the city file?",
    answer: `${PAKISTANI_BOROUGHS.map(
      (group) =>
        `${group.borough} has ${formatCount(group.restaurants.length)}, including ${formatCount(group.gradeA)} with a Grade A and ${formatCount(group.inspected)} inspected`
    ).join(". ")}. Brooklyn has the most. ${CONEY_STREET_LABEL} in Brooklyn has ${formatCount(PAKISTANI_CONEY_COUNT)}, the most of any street in this extract. ${formatCount(PAKISTANI_CONEY_IN_FLATBUSH)} of those ${formatCount(PAKISTANI_CONEY_COUNT)} are in ${FLATBUSH_NTA.name} (${FLATBUSH_NTA.code}). ${JACKSON_HEIGHTS_NTA.name} (${JACKSON_HEIGHTS_NTA.code}) and ${BATH_BEACH_NTA.name} (${BATH_BEACH_NTA.code}) each have ${formatCount(JACKSON_HEIGHTS_NTA.count)}.`,
  },
  {
    question: "How many Pakistani restaurants in this file are still uninspected?",
    answer: `${formatCount(PAKISTANI_NOT_YET_INSPECTED_COUNT)} of the ${formatCount(PAKISTANI_ESTABLISHMENT_COUNT)} have only the January 1, 1900 placeholder, so they are not counted as inspected. ${formatCount(PAKISTANI_INSPECTED_COUNT)} have an inspection date after that placeholder. The Pakistani extract has ${formatCount(PAKISTANI_PLACEHOLDER_ROW_COUNT)} rows dated January 1, 1900.`,
  },
]

export function camisUrl(camis: string): string {
  return dohmhSourceUrl({ name: "", camis })
}

export function restaurantHref(slug: string): string {
  return `/restaurants/${slug}`
}

export const PAKISTANI_RELATED_HREFS = [
  "/guides/nyc-health-grades-explained",
  "/guides/turkish-restaurants-nyc",
  "/guides/polish-restaurants-nyc",
  "/guides/peruvian-restaurants-nyc",
  "/guides/ethiopian-restaurants-nyc",
  "/data/nyc-restaurant-score-13-cliff",
  "/data/nyc-restaurant-health-grade-report",
  BROOKLYN_HUB,
  FLATBUSH_HUB,
  QUEENS_HUB,
  JACKSON_HEIGHTS_HUB,
  "/about/our-data",
] as const

export function pageInternalHrefs(): string[] {
  const hrefs = new Set<string>(PAKISTANI_RELATED_HREFS)
  for (const row of PAKISTANI_RESTAURANTS) {
    if (row.slug) hrefs.add(restaurantHref(row.slug))
  }
  for (const listing of PAKISTANI_UNMATCHED) hrefs.add(restaurantHref(listing.slug))
  for (const group of PAKISTANI_BOROUGHS) hrefs.add(group.href)
  return [...hrefs]
}

export function organizationSchema(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Eat Real Food NYC",
    url: siteUrl,
    logo: `${siteUrl}/logo.png`,
  }
}

export function articleSchema(siteUrl: string, dateModified?: string) {
  const url = `${siteUrl}${PAKISTANI_PATH}`
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: PAKISTANI_TITLE,
    description: PAKISTANI_DESCRIPTION,
    datePublished: PAKISTANI_PUBLISHED,
    dateModified: dateModified ?? PAKISTANI_UPDATED,
    author: guideAuthors(),
    publisher: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  }
}

export function faqPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: PAKISTANI_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  }
}
