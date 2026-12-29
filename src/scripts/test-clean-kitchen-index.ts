import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  ANSWER_MAX_WORDS,
  ANSWER_MIN_WORDS,
  CLEAN_KITCHEN_CSV_PATH,
  CLEAN_KITCHEN_PATH,
  MIN_SAMPLE,
  buildCleanKitchenIndex,
  cleanKitchenAnswer,
  cleanKitchenCsv,
  cleanKitchenStamp,
  cuisineLabel,
  gradeAStreak,
  hasForbiddenDash,
  rankRateRows,
  unavailableCleanKitchenIndex,
  zipFromAddress,
  type CleanKitchenHistory,
  type CleanKitchenIndex,
  type CleanKitchenListing,
  type RateRow,
} from "../lib/clean-kitchen-index"

function listing(partial: Partial<CleanKitchenListing> & Pick<CleanKitchenListing, "name" | "slug">): CleanKitchenListing {
  return {
    type: "Italian restaurant",
    borough: "Brooklyn",
    neighborhood: "Williamsburg",
    address: "100 Bedford Ave, Brooklyn, NY 11211",
    inspection_grade: "A",
    inspection_date: "12/1/2026",
    inspection_camis: "10000001",
    inspection_attribution: null,
    ...partial,
  }
}

function history(partial: Partial<CleanKitchenHistory> = {}): CleanKitchenHistory {
  return {
    visits: [
      { dateIso: "2026-12-01", letter: "A", gradePending: false },
      { dateIso: "2025-11-01", letter: "A", gradePending: false },
      { dateIso: "2024-10-01", letter: "B", gradePending: false },
    ],
    truncated: false,
    latestViolationLines: [{ critical: "Not Critical" }],
    recordDate: "2026-12-25",
    ...partial,
  }
}

assert.equal(zipFromAddress("152 W 44th St, New York, NY 10036"), "10036")
assert.equal(zipFromAddress("102 Berry Street, Brooklyn, NY 11249"), "11211")
assert.equal(cuisineLabel("Italian restaurant"), "Italian")
assert.equal(cuisineLabel("Cafe"), "Cafe")

assert.equal(
  gradeAStreak([
    { dateIso: "2026-12-01", letter: "A", gradePending: false },
    { dateIso: "2025-11-01", letter: "A", gradePending: false },
    { dateIso: "2024-10-01", letter: "B", gradePending: false },
  ]),
  2
)
assert.equal(
  gradeAStreak([
    { dateIso: "2026-12-01", letter: "A", gradePending: false },
    { dateIso: "2026-06-01", letter: null, gradePending: true },
    { dateIso: "2025-11-01", letter: "A", gradePending: false },
  ]),
  1
)
assert.equal(
  gradeAStreak([{ dateIso: "2026-12-01", letter: "B", gradePending: false }]),
  0
)
assert.equal(
  gradeAStreak([
    { dateIso: "2026-12-01", letter: "A", gradePending: false },
    { dateIso: "2026-12-01", letter: "A", gradePending: false },
    { dateIso: "2025-11-01", letter: "A", gradePending: false },
  ]),
  2
)
assert.equal(
  gradeAStreak([
    { dateIso: "2026-12-01", letter: "A", gradePending: false },
    { dateIso: "2026-12-01", letter: "B", gradePending: false },
    { dateIso: "2025-11-01", letter: "A", gradePending: false },
  ]),
  0
)
assert.equal(
  gradeAStreak([
    { dateIso: "2025-11-01", letter: "A", gradePending: false },
    { dateIso: "2026-12-01", letter: "B", gradePending: false },
    { dateIso: "2026-12-01", letter: "A", gradePending: false },
  ]),
  0
)

const listings: CleanKitchenListing[] = []
const historyByCamis: Record<string, CleanKitchenHistory> = {}

for (let i = 0; i < 12; i += 1) {
  const camis = String(20000000 + i)
  listings.push(
    listing({
      name: `Alpha ${i}`,
      slug: `alpha-${i}`,
      inspection_camis: camis,
      neighborhood: "Williamsburg",
      borough: "Brooklyn",
      address: `1 Main St, Brooklyn, NY 11211`,
      type: "Italian restaurant",
      inspection_grade: i < 9 ? "A" : "B",
    })
  )
  historyByCamis[camis] = history({
    visits:
      i < 4
        ? [
            { dateIso: "2026-12-01", letter: "A", gradePending: false },
            { dateIso: "2025-10-01", letter: "A", gradePending: false },
            { dateIso: "2024-09-01", letter: "A", gradePending: false },
          ]
        : [
            { dateIso: "2026-12-01", letter: i < 9 ? "A" : "B", gradePending: false },
            { dateIso: "2025-10-01", letter: "B", gradePending: false },
          ],
    latestViolationLines: i < 8 ? [{ critical: "Not Critical" }] : [{ critical: "Critical" }],
  })
}

for (let i = 0; i < 12; i += 1) {
  const camis = String(30000000 + i)
  listings.push(
    listing({
      name: `Beta ${i}`,
      slug: `beta-${i}`,
      inspection_camis: camis,
      neighborhood: "Astoria",
      borough: "Queens",
      address: `2 Main St, Queens, NY 11102`,
      type: "Greek restaurant",
      inspection_grade: i < 3 ? "A" : "B",
    })
  )
  historyByCamis[camis] = history({
    visits: [{ dateIso: "2026-11-15", letter: i < 3 ? "A" : "B", gradePending: false }],
    latestViolationLines: i < 2 ? [] : [{ critical: "Critical" }],
  })
}

listings.push(
  listing({
    name: "Tiny Slice",
    slug: "tiny-slice",
    inspection_camis: "40000001",
    neighborhood: "Red Hook",
    borough: "Brooklyn",
    address: "3 Main St, Brooklyn, NY 11231",
    type: "Pizza restaurant",
  })
)
historyByCamis["40000001"] = history()

listings.push(
  listing({
    name: "Host Kitchen Listing",
    slug: "host-kitchen-listing",
    inspection_camis: "50000001",
    inspection_attribution: "inspected_under_host_kitchen_permit",
  })
)
historyByCamis["50000001"] = history()

listings.push(
  listing({
    name: "Truncated History",
    slug: "truncated-history",
    inspection_camis: "60000001",
    neighborhood: "Williamsburg",
  })
)
historyByCamis["60000001"] = history({ truncated: true })

const index = buildCleanKitchenIndex({
  listings,
  historyByCamis,
  computedOn: "2026-12-28",
  historySource: "fixture",
})

assert.equal(index.available, true)
assert.equal(index.published, listings.length)
assert.equal(index.gradeA, 9 + 3 + 1 + 1 + 1)
assert.equal(index.letterGraded, listings.length)
assert.equal(gradeAStreak(historyByCamis["20000000"].visits), 3)
assert.equal(index.topStreakRestaurants[0]?.streak, 3)
assert.equal(index.topStreakRestaurants.some((row) => row.slug === "host-kitchen-listing"), false)
assert.equal(index.topStreakRestaurants.some((row) => row.slug === "truncated-history"), false)
assert.equal(index.streakNeighborhoods.every((row) => row.n >= MIN_SAMPLE), true)
assert.equal(index.streakNeighborhoods.some((row) => row.neighborhood === "Red Hook"), false)
assert.equal(index.criticalNeighborhoods.every((row) => row.n >= MIN_SAMPLE), true)
assert.equal(index.criticalCuisines.every((row) => row.n >= MIN_SAMPLE), true)
assert.equal(index.criticalCuisines.some((row) => row.label === "Pizza"), false)

const williamsburg = index.criticalNeighborhoods.find((row) => row.label === "Williamsburg")
assert.ok(williamsburg)
assert.equal(williamsburg?.n, 13)
assert.equal(williamsburg?.numerator, 9)

const italian = index.criticalCuisines.find((row) => row.label === "Italian")
assert.ok(italian)
assert.equal(italian?.n, 13)

assert.equal(index.zipGradeAHigh[0]?.zip, "11211")
assert.equal(index.zipGradeAHigh[0]?.n, 14)
assert.equal(index.zipGradeALow[0]?.zip, "11102")
assert.equal(index.zipCriticalHigh.every((row) => row.n >= MIN_SAMPLE), true)
assert.equal(index.zipCriticalLow.every((row) => row.n >= MIN_SAMPLE), true)
assert.equal(index.zipGradeAHigh.some((row) => row.zip === "11231"), false)

const answer = cleanKitchenAnswer(index)
assert.equal(answer.split(/\s+/).filter(Boolean).length >= ANSWER_MIN_WORDS, true, answer)
assert.equal(answer.split(/\s+/).filter(Boolean).length <= ANSWER_MAX_WORDS, true, `${answer.split(/\s+/).length}: ${answer}`)
assert.match(answer, /43nn-pn8j/)
assert.equal(hasForbiddenDash(answer), false)

const csv = cleanKitchenCsv(index)
assert.match(csv, /^table,key,label,borough,n,numerator,share_or_streak,href,computed_on,data_as_of,history_source,min_sample\n/)
assert.match(csv, /streak_distribution/)
assert.match(csv, /critical_free_neighborhoods/)
assert.match(csv, /zip_grade_a_high/)
assert.equal(csv.includes("100 Bedford"), false)
assert.equal(hasForbiddenDash(csv), false)
assert.equal(csv.includes("\u2014"), false)
assert.equal(csv.includes("\u2013"), false)

const empty = buildCleanKitchenIndex({
  listings: [],
  historyByCamis: {},
  computedOn: "2026-12-28",
  historySource: "unavailable",
})
assert.equal(empty.available, false)
assert.equal(empty.published, 0)
assert.deepEqual(empty.streakDistribution, [])
const emptyCsv = cleanKitchenCsv(empty)
assert.match(emptyCsv, /status,unavailable/)
assert.equal(emptyCsv.includes("11211"), false)
assert.equal(hasForbiddenDash(emptyCsv), false)
assert.equal(hasForbiddenDash(cleanKitchenAnswer(empty)), false)

const unavailable = unavailableCleanKitchenIndex("The live directory query was unavailable for this render.", "2026-12-28")
assert.equal(unavailable.available, false)
assert.match(cleanKitchenCsv(unavailable), /unavailable/)

const files = [
  "src/lib/clean-kitchen-index.ts",
  "src/lib/clean-kitchen-history.ts",
  "src/lib/clean-kitchen-index-load.ts",
  "src/app/data/nyc-clean-kitchen-index/page.tsx",
  "src/app/data/nyc-clean-kitchen-index.csv/route.ts",
  "src/app/api/data/nyc-clean-kitchen-index.csv/route.ts",
  "src/scripts/test-clean-kitchen-index.ts",
]
for (const file of files) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
  assert.equal(hasForbiddenDash(source), false, file)
}

const pageSource = readFileSync(new URL("../app/data/nyc-clean-kitchen-index/page.tsx", import.meta.url), "utf8")
assert.equal(pageSource.includes("use client"), false)
assert.match(pageSource, /43nn-pn8j/)
assert.match(pageSource, /CLEAN_KITCHEN_DATASET_ID/)
assert.match(pageSource, /CLEAN_KITCHEN_CSV_PATH/)
assert.match(pageSource, /WebPage/)
assert.match(pageSource, /is_published/)

const dataPage = readFileSync(new URL("../app/data/page.tsx", import.meta.url), "utf8")
assert.match(dataPage, /\/data\/nyc-clean-kitchen-index/)

const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /\/data\/nyc-clean-kitchen-index/)
assert.equal(sitemap.includes("nyc-clean-kitchen-index-2026-q4.pdf"), false)
assert.equal(sitemap.includes(".pdf"), false)

assert.equal((pageSource.match(/nyc-clean-kitchen-index-2026-q4\.pdf/g) || []).length, 1)
assert.match(pageSource, /Download the PDF companion/)
assert.equal(pageSource.includes("noindex"), false)

const nextConfig = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8")
assert.match(nextConfig, /source: "\/data\/nyc-clean-kitchen-index-2026-q4\.pdf"/)
assert.match(
  nextConfig,
  /<https:\/\/www\.eatrealfoodnyc\.com\/data\/nyc-clean-kitchen-index>; rel="canonical"/
)
assert.equal(nextConfig.includes("X-Robots-Tag"), false)

const pdfLinkHits = [
  "src/app/data/page.tsx",
  "src/app/data/best-rated-restaurants/page.tsx",
  "src/app/data/nyc-restaurant-health-grade-report/page.tsx",
  "src/lib/llms-txt.ts",
  "src/app/sitemap.ts",
]
for (const file of pdfLinkHits) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
  assert.equal(source.includes("nyc-clean-kitchen-index-2026-q4.pdf"), false, file)
}

const csvRoute = readFileSync(new URL("../app/api/data/nyc-clean-kitchen-index.csv/route.ts", import.meta.url), "utf8")
assert.match(csvRoute, /text\/csv; charset=utf-8/)
assert.match(csvRoute, /filename=\\"nyc-clean-kitchen-index.csv\\"/)

assert.equal(CLEAN_KITCHEN_PATH, "/data/nyc-clean-kitchen-index")
assert.equal(CLEAN_KITCHEN_CSV_PATH, "/data/nyc-clean-kitchen-index.csv")

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        cell += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === ",") {
      row.push(cell)
      cell = ""
      continue
    }
    if (char === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
      continue
    }
    if (char !== "\r") cell += char
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((entry) => entry.some((value) => value.length > 0))
}

function csvTable(text: string, table: string): string[][] {
  return parseCsv(text).filter((row) => row[0] === table)
}

function pageModelRows(model: CleanKitchenIndex): Record<string, string[][]> {
  return {
    streak_distribution: model.streakDistribution.map((row) => [row.streak, String(row.restaurants)]),
    streak_restaurants: model.topStreakRestaurants.map((row) => [row.slug, row.name, String(row.streak)]),
    streak_neighborhoods: model.streakNeighborhoods.map((row) => [row.neighborhood, row.borough, String(row.n), row.meanStreak]),
    critical_free_neighborhoods: model.criticalNeighborhoods.map((row) => [row.key, row.label, String(row.n), String(row.numerator), row.share]),
    critical_free_cuisines: model.criticalCuisines.map((row) => [row.key, row.label, String(row.n), String(row.numerator), row.share]),
    zip_grade_a_high: model.zipGradeAHigh.map((row) => [row.zip, String(row.n), String(row.numerator), row.share]),
    zip_grade_a_low: model.zipGradeALow.map((row) => [row.zip, String(row.n), String(row.numerator), row.share]),
    zip_critical_free_high: model.zipCriticalHigh.map((row) => [row.zip, String(row.n), String(row.numerator), row.share]),
    zip_critical_free_low: model.zipCriticalLow.map((row) => [row.zip, String(row.n), String(row.numerator), row.share]),
  }
}

function csvModelRows(text: string): Record<string, string[][]> {
  return {
    streak_distribution: csvTable(text, "streak_distribution").map((row) => [row[1], row[4]]),
    streak_restaurants: csvTable(text, "streak_restaurants").map((row) => [row[1], row[2], row[5]]),
    streak_neighborhoods: csvTable(text, "streak_neighborhoods").map((row) => [row[2], row[3], row[4], row[6]]),
    critical_free_neighborhoods: csvTable(text, "critical_free_neighborhoods").map((row) => [row[1], row[2], row[4], row[5], row[6]]),
    critical_free_cuisines: csvTable(text, "critical_free_cuisines").map((row) => [row[1], row[2], row[4], row[5], row[6]]),
    zip_grade_a_high: csvTable(text, "zip_grade_a_high").map((row) => [row[1], row[4], row[5], row[6]]),
    zip_grade_a_low: csvTable(text, "zip_grade_a_low").map((row) => [row[1], row[4], row[5], row[6]]),
    zip_critical_free_high: csvTable(text, "zip_critical_free_high").map((row) => [row[1], row[4], row[5], row[6]]),
    zip_critical_free_low: csvTable(text, "zip_critical_free_low").map((row) => [row[1], row[4], row[5], row[6]]),
  }
}

const stamp = cleanKitchenStamp(index)
assert.equal(stamp, "Computed at 2026-12-28, America/New_York. Data as of December 1, 2026.")
assert.match(csv, /stamp,snapshot/)
assert.equal(csv.includes(stamp), true)
assert.deepEqual(csvModelRows(csv), pageModelRows(index))

const reversedListings = [...listings].reverse()
const reversedHistory: Record<string, CleanKitchenHistory> = {}
for (const [camis, record] of Object.entries(historyByCamis)) {
  reversedHistory[camis] = { ...record, visits: [...record.visits].reverse() }
}
const reversedIndex = buildCleanKitchenIndex({
  listings: reversedListings,
  historyByCamis: reversedHistory,
  computedOn: "2026-12-28",
  historySource: "fixture",
})
assert.equal(cleanKitchenCsv(reversedIndex), csv)
assert.deepEqual(pageModelRows(reversedIndex), pageModelRows(index))

const tiedRates: RateRow[] = [
  { key: "Cafe", label: "Cafe", borough: null, neighborhood: null, href: null, n: 10, numerator: 5, share: "50.0" },
  { key: "Bakery", label: "Bakery", borough: null, neighborhood: null, href: null, n: 20, numerator: 10, share: "50.0" },
  { key: "Diner", label: "Diner", borough: null, neighborhood: null, href: null, n: 20, numerator: 10, share: "50.0" },
  { key: "Vegan", label: "Vegan", borough: null, neighborhood: null, href: null, n: 12, numerator: 9, share: "75.0" },
]
assert.deepEqual(
  rankRateRows(tiedRates, "high").map((row) => row.label),
  ["Vegan", "Bakery", "Diner", "Cafe"]
)
assert.deepEqual(
  rankRateRows([...tiedRates].reverse(), "high").map((row) => row.label),
  ["Vegan", "Bakery", "Diner", "Cafe"]
)

const loadSource = readFileSync(new URL("../lib/clean-kitchen-index-load.ts", import.meta.url), "utf8")
assert.match(loadSource, /unstable_cache/)
assert.match(loadSource, /CLEAN_KITCHEN_CACHE_KEY/)
assert.match(loadSource, /nyc-clean-kitchen-index/)
assert.match(loadSource, /CLEAN_KITCHEN_REVALIDATE_SECONDS = 86400/)
assert.match(loadSource, /revalidate: CLEAN_KITCHEN_REVALIDATE_SECONDS/)
assert.match(pageSource, /export const revalidate = 86400/)
assert.match(pageSource, /cleanKitchenStamp/)
assert.match(pageSource, /loadCleanKitchenIndex/)

const publicCsvRoute = readFileSync(new URL("../app/data/nyc-clean-kitchen-index.csv/route.ts", import.meta.url), "utf8")
assert.match(publicCsvRoute, /export const revalidate = 86400/)
assert.match(publicCsvRoute, /loadCleanKitchenIndex/)
assert.match(csvRoute, /export const revalidate = 86400/)
assert.match(csvRoute, /loadCleanKitchenIndex/)

console.log("clean kitchen index tests passed")
