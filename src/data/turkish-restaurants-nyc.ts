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
import rawRows from "@/data/turkish-inspections-43nn-pn8j.json"
import listingMatches from "@/data/turkish-listing-matches.json"
import unmatchedListings from "@/data/turkish-unmatched-listings.json"
import ntaNames from "@/data/fall-2026-neighborhoods.json"
import nta2010Names from "@/data/nta-2010-names.json"

/**
 * Turkish restaurants in NYC Open Data dataset 43nn-pn8j.
 * Pulled 2026-12-01 (America/New_York). Filter: cuisine_description
 * equal to Turkish. This pull returned that exact cuisine description only.
 * Dataset record_date and the newest inspection_date are the file-level
 * maxima from that same pull, not the maxima inside the Turkish subset.
 * January 1, 1900 rows are the city's not-yet-inspected placeholder and are
 * excluded from inspected counts. This extract has none.
 * Establishments whose latest visit is a pre-permit non-operational
 * inspection, or a closure action still in the active file, stay in the
 * count. The Polish guide keeps every CAMIS in its cuisine extract, and
 * this page does the same.
 * Published listings were matched on 2026-12-01 when the normalized name
 * and building number agreed with one CAMIS in the same borough. A listing
 * name that adds words after the city DBA can still match. A shared phone
 * number does not. Pera Soho's stored address begins "corner of, 54 Thompson
 * Street"; the building number 54 and Thompson Street agree with one CAMIS.
 * Riva Mediterranean & Turkish Cuisine is the one published listing at
 * 4318 Amboy Road, Staten Island. The city DBA on that CAMIS is RIVA CAFE NYC.
 * Do not invent dishes, prices, hours, or quotes.
 */

export const TURKISH_PATH = "/guides/turkish-restaurants-nyc"
export const TURKISH_KEYWORD = GUIDE_KEYWORDS["turkish-restaurants-nyc"]
export const TURKISH_TITLE = "Turkish Restaurants NYC: Inspection Grades Checked (2026)"
export const TURKISH_SHORT_TITLE = "Turkish Restaurants NYC"
export const TURKISH_PUBLISHED = "2026-12-01"
export const TURKISH_UPDATED = "2026-12-01"
export const DOHMH_DATASET_ID = "43nn-pn8j"
export const DOHMH_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
export const NYC_HEALTH_GRADING_URL =
  "https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page"
export const DOHMH_RECORD_DATE = "2026-11-30T06:00:15.000"
export const DOHMH_NEWEST_INSPECTION_DATE = "2026-11-28"
export const DOHMH_FILE_ROWS = 295570
export const TURKISH_PULLED_ON = "2026-12-01"
export const TURKISH_WHERE = "cuisine_description = 'Turkish'"
export const TURKISH_NOTABLE_MIN = 4
export const RIVA_CAMIS = "50141566"
export const RIVA_SLUG = "riva-mediterranean-turkish-cuisine"
export const RIVA_SHORT_VIDEO_ID = "a6n0zpO07Fs"
export const BROOKLYN_HUB = "/nyc/brooklyn/healthy-restaurants"
export const STATEN_ISLAND_HUB = "/nyc/staten-island/healthy-restaurants"
export const SHEEPSHEAD_HUB = `/nyc/brooklyn/${neighborhoodToSlug("Sheepshead Bay")}/healthy-restaurants`
export const GREAT_KILLS_HUB = `/nyc/staten-island/${neighborhoodToSlug("Great Kills")}/healthy-restaurants`

const BOROUGH_ORDER = ["Brooklyn", "Manhattan", "Queens", "Staten Island"]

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

export interface TurkishRestaurant {
  rank: number
  camis: string
  name: string
  officialDba: string
  borough: string
  neighborhood: string | null
  ntaCode: string | null
  ntaName: string | null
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
export const TURKISH_PULLED_ON_LABEL = labelIso(TURKISH_PULLED_ON)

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
  if (!match) return "City cuisine description: Turkish. No published listing matched this name and address."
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

function isTurkish(value: string | undefined): boolean {
  return value === "Turkish"
}

function buildRestaurants(): TurkishRestaurant[] {
  const rows = rawRows as RawRow[]
  const byCamis = new Map<string, RawRow[]>()
  for (const row of rows) {
    if (!isTurkish(row.cuisine_description)) {
      throw new Error(`row ${row.camis} is outside the Turkish filter`)
    }
    const list = byCamis.get(row.camis) ?? []
    list.push(row)
    byCamis.set(row.camis, list)
  }

  const built: TurkishRestaurant[] = []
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

function compareRestaurants(a: TurkishRestaurant, b: TurkishRestaurant): number {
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

export const TURKISH_BOROUGHS = [...BOROUGH_ORDER, ...builtRestaurants.map((row) => row.borough).filter((borough) => !BOROUGH_ORDER.includes(borough))]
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

export const TURKISH_RESTAURANTS = TURKISH_BOROUGHS.flatMap((group) => group.restaurants)
export const TURKISH_ESTABLISHMENT_COUNT = TURKISH_RESTAURANTS.length
export const TURKISH_INSPECTED_COUNT = TURKISH_RESTAURANTS.filter((row) => row.kind === "inspection").length
export const TURKISH_NOT_YET_INSPECTED_COUNT = TURKISH_RESTAURANTS.filter((row) => row.kind === "not-yet-inspected").length
export const TURKISH_GRADE_A_COUNT = TURKISH_RESTAURANTS.filter((row) => row.gradeCode === "A").length
export const TURKISH_GRADE_B_COUNT = TURKISH_RESTAURANTS.filter((row) => row.gradeCode === "B").length
export const TURKISH_GRADE_C_COUNT = TURKISH_RESTAURANTS.filter((row) => row.gradeCode === "C").length
export const TURKISH_GRADE_PENDING_COUNT = TURKISH_RESTAURANTS.filter((row) => row.gradeLabel === "Grade Pending").length
export const TURKISH_NOT_YET_GRADED_COUNT = TURKISH_RESTAURANTS.filter((row) => row.gradeLabel === "Not Yet Graded").length
export const TURKISH_PLACEHOLDER_ROW_COUNT = (rawRows as RawRow[]).filter((row) => (row.inspection_date ?? "").slice(0, 10) < "1901-01-01" && (row.inspection_date ?? "").length > 0).length
export const TURKISH_ROW_COUNT = (rawRows as RawRow[]).length
export const TURKISH_LINKED_COUNT = TURKISH_RESTAURANTS.filter((row) => row.slug).length
export const TURKISH_BOROUGH_ONLY = TURKISH_RESTAURANTS.filter((row) => !row.neighborhood)
export const TURKISH_UNMATCHED = unmatchedListings as UnmatchedListing[]

function ntaCounts(): NtaCount[] {
  const grouped = new Map<string, NtaCount>()
  for (const row of TURKISH_RESTAURANTS) {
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

export const TURKISH_NTAS = ntaCounts()
export const TURKISH_NOTABLE_NTAS = TURKISH_NTAS.filter((row) => row.count >= TURKISH_NOTABLE_MIN)

function requireNta(code: string): NtaCount {
  const row = TURKISH_NTAS.find((item) => item.code === code)
  if (!row) throw new Error(`missing NTA ${code}`)
  return row
}

export const SHEEPSHEAD_NTA = requireNta("BK17")
export const CLINTON_NTA = requireNta("MN15")
export const GREAT_KILLS_NTA = requireNta("SI54")
export const TURKISH_GREAT_KILLS_COUNT = GREAT_KILLS_NTA.count
export const TURKISH_GREAT_KILLS_GRADE_A_COUNT = GREAT_KILLS_NTA.gradeA

const brooklynGroup = TURKISH_BOROUGHS.find((group) => group.borough === "Brooklyn")
if (!brooklynGroup) throw new Error("Brooklyn is missing from the Turkish extract")
export const TURKISH_BROOKLYN_COUNT = brooklynGroup.restaurants.length
export const TURKISH_BROOKLYN_GRADE_A_COUNT = brooklynGroup.gradeA

if (CLINTON_NTA.count !== SHEEPSHEAD_NTA.count) {
  throw new Error("top NTA counts are not tied; rewrite the intro")
}

export const TURKISH_DESCRIPTION = `${formatCount(TURKISH_ESTABLISHMENT_COUNT)} Turkish restaurants are in the NYC inspection file, ${formatCount(TURKISH_BROOKLYN_COUNT)} of them in Brooklyn. ${formatCount(TURKISH_GRADE_A_COUNT)} hold a Grade A. DOHMH dataset ${DOHMH_DATASET_ID}, record date ${DOHMH_RECORD_DATE_LABEL}.`

export const TURKISH_INTRO = `${formatCount(TURKISH_ESTABLISHMENT_COUNT)} establishments in the NYC inspection file list Turkish cuisine; ${formatCount(TURKISH_BROOKLYN_COUNT)} are in Brooklyn. ${CLINTON_NTA.name} and ${SHEEPSHEAD_NTA.name} each have ${formatCount(CLINTON_NTA.count)}. ${formatCount(TURKISH_GRADE_A_COUNT)} hold a Grade A citywide. ${formatCount(TURKISH_INSPECTED_COUNT)} have an inspection date after the January 1, 1900 placeholder. ${FOOD_SAFETY_SENTENCE}`

function olderGradePhrase(grade: string): string {
  if (grade === "A" || grade === "B" || grade === "C") return `Grade ${grade}`
  if (grade === "Z" || grade === "P") return "Grade Pending"
  return `grade code ${grade}`
}

function olderGradeSentence(row: TurkishRestaurant): string | null {
  if (!row.olderGrade) return null
  const score = row.olderGrade.score == null ? "no score" : `score ${row.olderGrade.score}`
  return `${row.name} also has an older ${olderGradePhrase(row.olderGrade.grade)}, ${score}, on ${labelIso(row.olderGrade.inspectionDate)}. The table uses the later visit.`
}

function skippedBlankSentence(row: TurkishRestaurant): string | null {
  if (!row.skippedBlankDate) return null
  return `${row.name} has a later row on ${labelIso(row.skippedBlankDate)} with no grade and no score. That row is not used. The table uses ${row.inspectionDateLabel}.`
}

export const TURKISH_EXCEPTIONS = TURKISH_RESTAURANTS.flatMap((row) => {
  const lines = [olderGradeSentence(row), skippedBlankSentence(row)].filter((line): line is string => Boolean(line))
  return lines
})

const riva = TURKISH_RESTAURANTS.find((row) => row.camis === RIVA_CAMIS)
if (!riva) throw new Error("Riva CAMIS missing from the Turkish extract")
if (riva.slug !== RIVA_SLUG) throw new Error(`Riva listing slug changed: ${riva.slug}`)
if (riva.gradeCode !== "A" || riva.score !== 10 || riva.inspectionDate !== "2026-11-23") {
  throw new Error(`Riva record changed: ${riva.gradeCode} ${riva.score} ${riva.inspectionDate}`)
}

export const RIVA = riva

export const TURKISH_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "How many Turkish restaurants are in NYC?",
    answer: `The NYC Open Data restaurant inspection file, dataset ${DOHMH_DATASET_ID}, lists ${formatCount(TURKISH_ESTABLISHMENT_COUNT)} distinct CAMIS values whose cuisine description is Turkish. Every row in this extract has cuisine description Turkish. ${formatCount(TURKISH_BROOKLYN_COUNT)} of them are in Brooklyn. That count is establishments in the city file, not the number of published listings on this site. The dataset record_date is ${DOHMH_RECORD_DATE_LABEL} (${DOHMH_RECORD_DATE}). The newest inspection_date in the file is ${DOHMH_NEWEST_INSPECTION_LABEL}.`,
  },
  {
    question: "How many Turkish restaurants in NYC hold a Grade A?",
    answer: `${formatCount(TURKISH_GRADE_A_COUNT)} of the ${formatCount(TURKISH_ESTABLISHMENT_COUNT)} hold a Grade A on the latest inspection that has a letter or a score. ${formatCount(SHEEPSHEAD_NTA.gradeA)} of the ${formatCount(SHEEPSHEAD_NTA.count)} in ${SHEEPSHEAD_NTA.name} hold a Grade A. ${FOOD_SAFETY_SENTENCE} On this page a Grade A is the letter A on that inspection. A later visit that has a score and no letter is not counted as an A. The other current results are ${formatCount(TURKISH_GRADE_B_COUNT)} Grade B, ${formatCount(TURKISH_GRADE_PENDING_COUNT)} Grade Pending, and ${formatCount(TURKISH_NOT_YET_GRADED_COUNT)} Not Yet Graded. Grade C on that latest inspection: ${formatCount(TURKISH_GRADE_C_COUNT)}.`,
  },
  {
    question: "What does an inspection score of 10 mean?",
    answer: `A score of 10 is inside the Grade A band of 0 to 13. A score of 13 is the last point of the A band. A score of 14 starts the B band. ${FOOD_SAFETY_SENTENCE} Riva Mediterranean & Turkish Cuisine at ${RIVA.address}, ${RIVA.place}, CAMIS ${RIVA_CAMIS}, scored ${RIVA.score} on ${RIVA.inspectionDateLabel}, and the letter on that inspection is ${RIVA.gradeCode}. The November 30, 2026 YouTube Short describes this record.`,
  },
  {
    question: "Which borough has the most Turkish restaurants?",
    answer: `${TURKISH_BOROUGHS.map(
      (group) =>
        `${group.borough} has ${formatCount(group.restaurants.length)}, including ${formatCount(group.gradeA)} with a Grade A and ${formatCount(group.inspected)} inspected`
    ).join(". ")}. Brooklyn has the most. The Bronx has 0. ${CLINTON_NTA.name} (${CLINTON_NTA.code}) and ${SHEEPSHEAD_NTA.name} (${SHEEPSHEAD_NTA.code}) each have ${formatCount(CLINTON_NTA.count)}, the most of any neighborhood tabulation area in this extract.`,
  },
  {
    question: "How many Turkish restaurants in this file are still uninspected?",
    answer: `${formatCount(TURKISH_NOT_YET_INSPECTED_COUNT)} of the ${formatCount(TURKISH_ESTABLISHMENT_COUNT)} have only the January 1, 1900 placeholder, so they are not counted as inspected. ${formatCount(TURKISH_INSPECTED_COUNT)} have an inspection date after that placeholder. The Turkish extract has ${formatCount(TURKISH_PLACEHOLDER_ROW_COUNT)} rows dated January 1, 1900.`,
  },
]

export function camisUrl(camis: string): string {
  return dohmhSourceUrl({ name: "", camis })
}

export function restaurantHref(slug: string): string {
  return `/restaurants/${slug}`
}

export const TURKISH_RELATED_HREFS = [
  "/guides/nyc-health-grades-explained",
  "/guides/peruvian-restaurants-nyc",
  "/guides/ethiopian-restaurants-nyc",
  "/guides/polish-restaurants-nyc",
  "/data/nyc-restaurant-score-13-cliff",
  "/data/nyc-restaurant-health-grade-report",
  BROOKLYN_HUB,
  SHEEPSHEAD_HUB,
  STATEN_ISLAND_HUB,
  GREAT_KILLS_HUB,
  "/about/our-data",
] as const

export function pageInternalHrefs(): string[] {
  const hrefs = new Set<string>(TURKISH_RELATED_HREFS)
  for (const row of TURKISH_RESTAURANTS) {
    if (row.slug) hrefs.add(restaurantHref(row.slug))
  }
  for (const listing of TURKISH_UNMATCHED) hrefs.add(restaurantHref(listing.slug))
  for (const group of TURKISH_BOROUGHS) hrefs.add(group.href)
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
  const url = `${siteUrl}${TURKISH_PATH}`
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: TURKISH_TITLE,
    description: TURKISH_DESCRIPTION,
    datePublished: TURKISH_PUBLISHED,
    dateModified: dateModified ?? TURKISH_UPDATED,
    author: guideAuthors(),
    publisher: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  }
}

export function faqPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: TURKISH_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  }
}
