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
import rawRows from "@/data/polish-inspections-43nn-pn8j.json"
import listingMatches from "@/data/polish-listing-matches.json"
import unmatchedListings from "@/data/polish-unmatched-listings.json"
import ntaNames from "@/data/fall-2026-neighborhoods.json"
import nta2010Names from "@/data/nta-2010-names.json"

/**
 * Polish restaurants in NYC Open Data dataset 43nn-pn8j.
 * Pulled 2026-11-30 (America/New_York). Filter: cuisine_description
 * containing Polish. This pull returned cuisine description Polish only.
 * Dataset record_date and the newest inspection_date are the file-level
 * maxima from that same pull, not the maxima inside the Polish subset.
 * January 1, 1900 rows are the city's not-yet-inspected placeholder and are
 * excluded from inspected counts.
 * Published listings were matched on 2026-11-30 when the normalized name and
 * building number agreed with one CAMIS in the same borough.
 * Do not invent dishes, prices, hours, or quotes.
 */

export const POLISH_PATH = "/guides/polish-restaurants-nyc"
export const POLISH_KEYWORD = GUIDE_KEYWORDS["polish-restaurants-nyc"]
export const POLISH_TITLE = "Polish Restaurants NYC: Inspection Grades Checked (2026)"
export const POLISH_SHORT_TITLE = "Polish Restaurants NYC"
export const POLISH_PUBLISHED = "2026-11-30"
export const POLISH_UPDATED = "2026-11-30"
export const DOHMH_DATASET_ID = "43nn-pn8j"
export const DOHMH_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
export const DOHMH_RECORD_DATE = "2026-11-27T06:00:25.000"
export const DOHMH_NEWEST_INSPECTION_DATE = "2026-11-25"
export const DOHMH_FILE_ROWS = 295706
export const POLISH_PULLED_ON = "2026-11-30"
export const POLISH_WHERE = "upper(cuisine_description) like '%POLISH%'"
export const RETRO_CAMIS = "50137110"
export const RETRO_SLUG = "retro-polish-restaurant-and-wine-bar"
export const RETRO_SHORT_VIDEO_ID = "TnUO2QBQVcg"
export const BROOKLYN_HUB = "/nyc/brooklyn/healthy-restaurants"
export const GREENPOINT_HUB = `/nyc/brooklyn/${neighborhoodToSlug("Greenpoint")}/healthy-restaurants`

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

export interface PolishRestaurant {
  rank: number
  camis: string
  name: string
  officialDba: string
  borough: string
  neighborhood: string | null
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

function labelIso(iso: string): string {
  const date = parseInspectionDate(iso)
  if (!date) throw new Error(`bad date ${iso}`)
  return formatLongDate(date)
}

export const DOHMH_RECORD_DATE_LABEL = labelIso(DOHMH_RECORD_DATE)
export const DOHMH_NEWEST_INSPECTION_LABEL = labelIso(DOHMH_NEWEST_INSPECTION_DATE)
export const POLISH_PULLED_ON_LABEL = labelIso(POLISH_PULLED_ON)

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
  if (!match) return "City cuisine description: Polish. No published listing matched this name and address."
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

function containsPolish(value: string | undefined): boolean {
  return (value ?? "").toUpperCase().includes("POLISH")
}

function buildRestaurants(): PolishRestaurant[] {
  const rows = rawRows as RawRow[]
  const byCamis = new Map<string, RawRow[]>()
  for (const row of rows) {
    if (!containsPolish(row.cuisine_description)) {
      throw new Error(`row ${row.camis} is outside the Polish filter`)
    }
    const list = byCamis.get(row.camis) ?? []
    list.push(row)
    byCamis.set(row.camis, list)
  }

  const built: PolishRestaurant[] = []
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

function compareRestaurants(a: PolishRestaurant, b: PolishRestaurant): number {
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

export const POLISH_BOROUGHS = [...BOROUGH_ORDER, ...builtRestaurants.map((row) => row.borough).filter((borough) => !BOROUGH_ORDER.includes(borough))]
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

export const POLISH_RESTAURANTS = POLISH_BOROUGHS.flatMap((group) => group.restaurants)
export const POLISH_ESTABLISHMENT_COUNT = POLISH_RESTAURANTS.length
export const POLISH_INSPECTED_COUNT = POLISH_RESTAURANTS.filter((row) => row.kind === "inspection").length
export const POLISH_NOT_YET_INSPECTED_COUNT = POLISH_RESTAURANTS.filter((row) => row.kind === "not-yet-inspected").length
export const POLISH_GRADE_A_COUNT = POLISH_RESTAURANTS.filter((row) => row.gradeCode === "A").length
export const POLISH_GRADE_B_COUNT = POLISH_RESTAURANTS.filter((row) => row.gradeCode === "B").length
export const POLISH_GRADE_C_COUNT = POLISH_RESTAURANTS.filter((row) => row.gradeCode === "C").length
export const POLISH_GRADE_PENDING_COUNT = POLISH_RESTAURANTS.filter((row) => row.gradeLabel === "Grade Pending").length
export const POLISH_NOT_YET_GRADED_COUNT = POLISH_RESTAURANTS.filter((row) => row.gradeLabel === "Not Yet Graded").length
export const POLISH_PLACEHOLDER_ROW_COUNT = (rawRows as RawRow[]).filter((row) => (row.inspection_date ?? "").slice(0, 10) < "1901-01-01" && (row.inspection_date ?? "").length > 0).length
export const POLISH_ROW_COUNT = (rawRows as RawRow[]).length
export const POLISH_LINKED_COUNT = POLISH_RESTAURANTS.filter((row) => row.slug).length
export const POLISH_BOROUGH_ONLY = POLISH_RESTAURANTS.filter((row) => !row.neighborhood)
export const POLISH_UNMATCHED = unmatchedListings as UnmatchedListing[]
export const POLISH_GREENPOINT = POLISH_RESTAURANTS.filter((row) => row.neighborhood === "Greenpoint" && row.borough === "Brooklyn")
export const POLISH_GREENPOINT_COUNT = POLISH_GREENPOINT.length
export const POLISH_GREENPOINT_GRADE_A_COUNT = POLISH_GREENPOINT.filter((row) => row.gradeCode === "A").length

export const POLISH_DESCRIPTION = `${formatCount(POLISH_ESTABLISHMENT_COUNT)} Polish restaurants are in the NYC inspection file, ${formatCount(POLISH_GREENPOINT_COUNT)} of them in Greenpoint. ${formatCount(POLISH_GRADE_A_COUNT)} hold a Grade A. DOHMH dataset ${DOHMH_DATASET_ID}, record date ${DOHMH_RECORD_DATE_LABEL}.`

export const POLISH_INTRO = `${formatCount(POLISH_ESTABLISHMENT_COUNT)} establishments in the NYC inspection file list Polish cuisine; ${formatCount(POLISH_GREENPOINT_COUNT)} are in Greenpoint, Brooklyn. ${formatCount(POLISH_GREENPOINT_GRADE_A_COUNT)} of those ${formatCount(POLISH_GREENPOINT_COUNT)} hold a Grade A, and ${formatCount(POLISH_GRADE_A_COUNT)} hold a Grade A citywide. ${formatCount(POLISH_INSPECTED_COUNT)} have an inspection date after the January 1, 1900 placeholder. ${FOOD_SAFETY_SENTENCE}`

function olderGradePhrase(grade: string): string {
  if (grade === "A" || grade === "B" || grade === "C") return `Grade ${grade}`
  if (grade === "Z" || grade === "P") return "Grade Pending"
  return `grade code ${grade}`
}

function olderGradeSentence(row: PolishRestaurant): string | null {
  if (!row.olderGrade) return null
  const score = row.olderGrade.score == null ? "no score" : `score ${row.olderGrade.score}`
  return `${row.name} also has an older ${olderGradePhrase(row.olderGrade.grade)}, ${score}, on ${labelIso(row.olderGrade.inspectionDate)}. The table uses the later visit.`
}

function skippedBlankSentence(row: PolishRestaurant): string | null {
  if (!row.skippedBlankDate) return null
  return `${row.name} has a later row on ${labelIso(row.skippedBlankDate)} with no grade and no score. That row is not used. The table uses ${row.inspectionDateLabel}.`
}

export const POLISH_EXCEPTIONS = POLISH_RESTAURANTS.flatMap((row) => {
  const lines = [olderGradeSentence(row), skippedBlankSentence(row)].filter((line): line is string => Boolean(line))
  return lines
})

const retro = POLISH_RESTAURANTS.find((row) => row.camis === RETRO_CAMIS)
if (!retro) throw new Error("Retro Polish CAMIS missing from the Polish extract")
if (retro.gradeCode !== "A" || retro.score !== 11 || retro.inspectionDate !== "2026-06-30") {
  throw new Error(`Retro Polish record changed: ${retro.gradeCode} ${retro.score} ${retro.inspectionDate}`)
}

export const RETRO = retro

export const POLISH_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "How many Polish restaurants are in NYC?",
    answer: `The NYC Open Data restaurant inspection file, dataset ${DOHMH_DATASET_ID}, lists ${formatCount(POLISH_ESTABLISHMENT_COUNT)} distinct CAMIS values whose cuisine description contains Polish. Every row in this extract has cuisine description Polish. ${formatCount(POLISH_GREENPOINT_COUNT)} of them are in Greenpoint, Brooklyn. That count is establishments in the city file, not the number of published listings on this site. The dataset record_date is ${DOHMH_RECORD_DATE_LABEL} (${DOHMH_RECORD_DATE}). The newest inspection_date in the file is ${DOHMH_NEWEST_INSPECTION_LABEL}.`,
  },
  {
    question: "How many Polish restaurants in NYC hold a Grade A?",
    answer: `${formatCount(POLISH_GRADE_A_COUNT)} of the ${formatCount(POLISH_ESTABLISHMENT_COUNT)} hold a Grade A on the latest inspection that has a letter or a score. ${formatCount(POLISH_GREENPOINT_GRADE_A_COUNT)} of the ${formatCount(POLISH_GREENPOINT_COUNT)} in Greenpoint hold a Grade A. ${FOOD_SAFETY_SENTENCE} On this page a Grade A is the letter A on that inspection. A later visit that has a score and no letter is not counted as an A. The other current results are ${formatCount(POLISH_GRADE_B_COUNT)} Grade B, ${formatCount(POLISH_GRADE_PENDING_COUNT)} Grade Pending, and ${formatCount(POLISH_NOT_YET_GRADED_COUNT)} Not Yet Graded. Grade C on that latest inspection: ${formatCount(POLISH_GRADE_C_COUNT)}.`,
  },
  {
    question: "What is Retro Polish Restaurant and Wine Bar's latest NYC inspection grade?",
    answer: `Retro Polish Restaurant and Wine Bar at ${RETRO.address}, ${RETRO.place}, CAMIS ${RETRO_CAMIS}, scored ${RETRO.score} on ${RETRO.inspectionDateLabel}, and the letter on that inspection is ${RETRO.gradeCode}. A score of ${RETRO.score} is inside the Grade A band of 0 to 13. A score of 13 is the last point of the A band. A score of 14 starts the B band. The November 29, 2026 YouTube Short describes this record.`,
  },
  {
    question: "How many Polish restaurants in the city file are in Greenpoint?",
    answer: `Greenpoint has ${formatCount(POLISH_GREENPOINT_COUNT)} of the ${formatCount(POLISH_ESTABLISHMENT_COUNT)}, including ${formatCount(POLISH_GREENPOINT_GRADE_A_COUNT)} with a Grade A. ${POLISH_BOROUGHS.map(
      (group) =>
        `${group.borough} has ${formatCount(group.restaurants.length)}, including ${formatCount(group.gradeA)} with a Grade A and ${formatCount(group.inspected)} inspected`
    ).join(". ")}.`,
  },
  {
    question: "How many Polish restaurants in this file are still uninspected?",
    answer: `${formatCount(POLISH_NOT_YET_INSPECTED_COUNT)} of the ${formatCount(POLISH_ESTABLISHMENT_COUNT)} have only the January 1, 1900 placeholder, so they are not counted as inspected. ${formatCount(POLISH_INSPECTED_COUNT)} have an inspection date after that placeholder. The Polish extract has ${formatCount(POLISH_PLACEHOLDER_ROW_COUNT)} rows dated January 1, 1900.`,
  },
]

export function camisUrl(camis: string): string {
  return dohmhSourceUrl({ name: "", camis })
}

export function restaurantHref(slug: string): string {
  return `/restaurants/${slug}`
}

export const POLISH_RELATED_HREFS = [
  "/guides/nyc-health-grades-explained",
  "/guides/peruvian-restaurants-nyc",
  "/guides/ethiopian-restaurants-nyc",
  "/data/nyc-restaurant-score-13-cliff",
  "/data/nyc-restaurant-health-grade-report",
  BROOKLYN_HUB,
  GREENPOINT_HUB,
  "/about/our-data",
] as const

export function pageInternalHrefs(): string[] {
  const hrefs = new Set<string>(POLISH_RELATED_HREFS)
  for (const row of POLISH_RESTAURANTS) {
    if (row.slug) hrefs.add(restaurantHref(row.slug))
  }
  for (const listing of POLISH_UNMATCHED) hrefs.add(restaurantHref(listing.slug))
  for (const group of POLISH_BOROUGHS) hrefs.add(group.href)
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
  const url = `${siteUrl}${POLISH_PATH}`
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: POLISH_TITLE,
    description: POLISH_DESCRIPTION,
    datePublished: POLISH_PUBLISHED,
    dateModified: dateModified ?? POLISH_UPDATED,
    author: guideAuthors(),
    publisher: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  }
}

export function faqPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: POLISH_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  }
}
