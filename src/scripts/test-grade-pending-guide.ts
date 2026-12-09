import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { getGuideBySlug } from "../config/guides"
import { GUIDE_KEYWORDS } from "../config/keywords"
import {
  GRADE_PENDING_CC_BY_URL,
  GRADE_PENDING_CSV_PATH,
  GRADE_PENDING_FAQS,
  GRADE_PENDING_GUIDE_H1,
  GRADE_PENDING_GUIDE_LEDE,
  GRADE_PENDING_GUIDE_PATH,
  GRADE_PENDING_LISTINGS_UNAVAILABLE,
  GRADE_PENDING_OPEN_DATA_UNAVAILABLE,
  gradePendingDatasetJsonLd,
  gradePendingDateModified,
  wordCount,
} from "../content/grade-pending-guide"
import {
  GRADE_PENDING_BOROUGHS,
  GRADE_PENDING_LISTING_LIMIT,
  applyGradePendingBoroughs,
  gradePendingBoroughCsv,
  gradePendingBoroughRows,
  gradePendingBoroughTotal,
  gradePendingCalendarYear,
  gradePendingLoadControl,
  gradePendingZWhere,
  latestCompleteMonth,
  monthIsPartial,
  parseGradePendingOpenData,
  partialMonthNote,
  selectPublishedGradePending,
  type GradePendingOpenData,
} from "../lib/grade-pending-open-data"
import { validateJsonLd } from "../lib/validate-jsonld"
import { memoryStore } from "../lib/last-good"
import { resetSodaCircuitForTests } from "../lib/soda-fetch"
import { pageMeta } from "../lib/page-meta"
import {
  DESCRIPTION_MAX,
  GRADE_PENDING_GUIDE_DESCRIPTION,
  GRADE_PENDING_GUIDE_TITLE,
  TITLE_MAX,
} from "../lib/seo-titles"

const guide = getGuideBySlug("what-does-grade-pending-mean")
assert.ok(guide)
assert.equal(guide.title, GRADE_PENDING_GUIDE_H1)
assert.equal(guide.metaTitle, GRADE_PENDING_GUIDE_TITLE)
assert.equal(guide.description, GRADE_PENDING_GUIDE_DESCRIPTION)
assert.equal(GUIDE_KEYWORDS["what-does-grade-pending-mean"], "what does grade pending mean")
assert.ok(guide.title.toLowerCase().includes(GUIDE_KEYWORDS["what-does-grade-pending-mean"]))
assert.ok(guide.metaTitle.toLowerCase().includes("what does grade pending mean"))
assert.equal(GRADE_PENDING_GUIDE_TITLE.length <= TITLE_MAX, true, String(GRADE_PENDING_GUIDE_TITLE.length))
assert.equal(
  GRADE_PENDING_GUIDE_TITLE,
  "What Does Grade Pending Mean? NYC Restaurant Signs Explained"
)
assert.ok(GRADE_PENDING_GUIDE_DESCRIPTION.length <= DESCRIPTION_MAX, String(GRADE_PENDING_GUIDE_DESCRIPTION.length))
assert.ok(!/\$\d/.test(GRADE_PENDING_GUIDE_DESCRIPTION))

const ledeWords = wordCount(GRADE_PENDING_GUIDE_LEDE)
assert.ok(ledeWords >= 40 && ledeWords <= 60, `lede is ${ledeWords} words`)
assert.equal((GRADE_PENDING_GUIDE_LEDE.match(/What does Grade Pending mean/g) ?? []).length, 1)

const meta = pageMeta({
  path: GRADE_PENDING_GUIDE_PATH,
  title: GRADE_PENDING_GUIDE_TITLE,
  description: GRADE_PENDING_GUIDE_DESCRIPTION,
  type: "article",
  brand: false,
})
assert.equal((meta.title as { absolute: string }).absolute, GRADE_PENDING_GUIDE_TITLE)

assert.ok(GRADE_PENDING_FAQS.length >= 4 && GRADE_PENDING_FAQS.length <= 6)
const questions = GRADE_PENDING_FAQS.map((faq) => faq.question.toLowerCase())
for (const phrase of [
  "what does grade pending mean in nyc",
  "how long can a restaurant keep grade pending",
  "is grade pending bad",
  "what does a p grade mean",
  "should you eat at a grade pending restaurant",
]) {
  assert.ok(questions.some((question) => question.includes(phrase)), phrase)
}
for (const faq of GRADE_PENDING_FAQS) {
  assert.equal(faq.question.trim(), faq.question)
  assert.ok(faq.answer.length > 40, faq.question)
  assert.doesNotMatch(faq.answer, /\b(114|137|153|175|186)\b/)
}
const pendingFaq = GRADE_PENDING_FAQS.find((faq) => faq.question === "What does a P grade mean?")
assert.match(pendingFaq?.answer ?? "", /re-opening following an initial inspection that resulted in a closure/)
assert.match(pendingFaq?.answer ?? "", /N means Not Yet Graded/)
const eatFaq = GRADE_PENDING_FAQS.find((faq) => faq.question.startsWith("Should you eat"))
assert.match(eatFaq?.answer ?? "", /https:\/\/a816-health\.nyc\.gov\/ABCEatsRestaurants\//)
assert.match(eatFaq?.answer ?? "", /food-safety grade, not a health claim/)
assert.doesNotMatch(GRADE_PENDING_OPEN_DATA_UNAVAILABLE, /\d/)
assert.doesNotMatch(GRADE_PENDING_LISTINGS_UNAVAILABLE, /\d/)

assert.equal(gradePendingDateModified(null), "2026-12-07")
assert.equal(gradePendingDateModified("2026-12-03"), "2026-12-07")
assert.equal(gradePendingDateModified("2026-12-10"), "2026-12-10")
assert.equal(gradePendingDateModified("not-a-date"), "2026-12-07")

assert.equal(gradePendingCalendarYear(new Date("2026-12-04T15:00:00.000Z")), 2026)
const where = gradePendingZWhere(2026)
assert.match(where, /upper\(grade\)='Z'/)
assert.match(where, /2026-01-01T00:00:00\.000/)
assert.match(where, /2027-01-01T00:00:00\.000/)
assert.throws(() => gradePendingZWhere(1999))

const months = [
  { month: "2026-06-01T00:00:00.000", restaurants: "114" },
  { month: "2026-07-01T00:00:00.000", restaurants: "137" },
  { month: "2026-11-01T00:00:00.000", restaurants: "186" },
  { month: "2026-12-01T00:00:00.000", restaurants: "11" },
]
const parsed = parseGradePendingOpenData(
  months,
  [{ record_date: "2026-12-03T06:00:29.000", inspection_date: "2026-12-02T00:00:00.000" }],
  2026
)
assert.equal(parsed.recordDay, "2026-12-03")
assert.equal(parsed.recordDateLabel, "December 3, 2026")
assert.equal(parsed.newestInspectionDay, "2026-12-02")
assert.equal(parsed.months[0].restaurants, 114)
assert.equal(parsed.months[0].label, "June 2026")
assert.equal(parsed.months.at(-1)?.restaurants, 11)
assert.equal(monthIsPartial("2026-12", parsed.newestInspectionDay), true)
assert.equal(monthIsPartial("2026-11", parsed.newestInspectionDay), false)
assert.equal(latestCompleteMonth(parsed)?.month, "2026-11")
assert.match(partialMonthNote(parsed) ?? "", /December 2026 runs through December 2, 2026/)
assert.throws(() => parseGradePendingOpenData([{ month: "2026-06-01T00:00:00.000", restaurants: "soon" }], months, 2026))
assert.throws(() =>
  parseGradePendingOpenData([{ month: "2025-06-01T00:00:00.000", restaurants: "1" }], [{ record_date: "2026-12-03T00:00:00.000" }], 2026)
)

const empty: GradePendingOpenData = { ...parsed, months: [] }
assert.equal(latestCompleteMonth(empty), null)
assert.equal(partialMonthNote(empty), null)

const boroughPayload = [
  { month: "2026-06-01T00:00:00.000", boro: "Manhattan", restaurants: "114" },
  { month: "2026-07-01T00:00:00.000", boro: "Queens", restaurants: "137" },
  { month: "2026-11-01T00:00:00.000", boro: "Manhattan", restaurants: "60" },
  { month: "2026-11-01T00:00:00.000", boro: "Brooklyn", restaurants: "41" },
  { month: "2026-11-01T00:00:00.000", boro: "Queens", restaurants: "58" },
  { month: "2026-11-01T00:00:00.000", boro: "Bronx", restaurants: "19" },
  { month: "2026-11-01T00:00:00.000", boro: "Staten Island", restaurants: "8" },
  { month: "2026-12-01T00:00:00.000", boro: "Bronx", restaurants: "11" },
]
const withBoroughs = applyGradePendingBoroughs(parsed, boroughPayload)
assert.equal(GRADE_PENDING_BOROUGHS.length, 5)
for (const month of withBoroughs.months) {
  assert.ok(month.byBorough)
  assert.equal(gradePendingBoroughTotal(month.byBorough), month.restaurants, month.month)
}
const november = withBoroughs.months.find((month) => month.month === "2026-11")
assert.equal(november?.restaurants, 186)
assert.equal(november?.byBorough?.Brooklyn, 41)
assert.equal(withBoroughs.months.find((month) => month.month === "2026-06")?.byBorough?.Brooklyn, 0)
assert.equal(gradePendingBoroughRows(parsed), null)
assert.equal(gradePendingBoroughCsv(parsed), null)
const csv = gradePendingBoroughCsv(withBoroughs)
assert.ok(csv)
const csvLines = csv.trim().split("\n")
assert.equal(csvLines[0], "month,borough,restaurants_grade_pending,record_date")
assert.equal(csvLines.length, 1 + withBoroughs.months.length * GRADE_PENDING_BOROUGHS.length)
assert.equal(csvLines[1], "2026-06,Manhattan,114,2026-12-03T06:00:29.000")
const novemberRows = csvLines.filter((line) => line.startsWith("2026-11,"))
assert.equal(novemberRows.length, 5)
assert.equal(
  novemberRows.reduce((sum, line) => sum + Number(line.split(",")[2]), 0),
  november?.restaurants
)
assert.throws(() =>
  applyGradePendingBoroughs(parsed, [{ month: "2026-11-01T00:00:00.000", boro: "Manhattan", restaurants: "1" }])
)
assert.throws(() =>
  applyGradePendingBoroughs(parsed, [{ month: "2026-11-01T00:00:00.000", boro: "New York", restaurants: "186" }])
)

const dataset = gradePendingDatasetJsonLd(withBoroughs, `https://www.eatrealfoodnyc.com${GRADE_PENDING_GUIDE_PATH}`)
assert.equal(dataset["@type"], "Dataset")
assert.equal(dataset.license, GRADE_PENDING_CC_BY_URL)
assert.equal(dataset.distribution["@type"], "DataDownload")
assert.equal(dataset.distribution.encodingFormat, "text/csv")
assert.equal(dataset.distribution.contentUrl, `https://www.eatrealfoodnyc.com${GRADE_PENDING_CSV_PATH}`)
assert.deepEqual(validateJsonLd([dataset], ["Dataset"]), [])
const guideDated = gradePendingDatasetJsonLd(withBoroughs, `https://www.eatrealfoodnyc.com${GRADE_PENDING_GUIDE_PATH}`, "2026-12-07")
assert.equal(guideDated.dateModified, "2026-12-07")

assert.equal(GRADE_PENDING_LISTING_LIMIT, 8)
const selected = selectPublishedGradePending([
  { slug: "b", name: "Beta", inspection_grade: "Z", inspection_date: "11/2/2026", neighborhood: "Astoria", borough: "Queens" },
  { slug: "a", name: "alpha", inspection_grade: "p", inspection_date: null, neighborhood: null, borough: "Bronx" },
  { slug: "c", name: "Cedar", inspection_grade: "A", inspection_date: "1/1/2026", neighborhood: null, borough: null },
  { slug: "d", name: "Delta", inspection_grade: "Z", inspection_date: "2/31/2026", neighborhood: null, borough: null },
])
assert.equal(selected.total, 3)
assert.deepEqual(selected.listings.map((row) => row.slug), ["a", "b", "d"])
assert.equal(selected.listings[0].code, "P")
assert.equal(selected.listings[0].inspectionDateLabel, null)
assert.equal(selected.listings[1].inspectionDateLabel, "November 2, 2026")
assert.equal(selected.listings[2].inspectionDateLabel, null)

const many = Array.from({ length: 10 }, (_, index) => ({
  slug: `place-${index}`,
  name: `Place ${String.fromCharCode(65 + index)}`,
  inspection_grade: "Z",
  inspection_date: "12/1/2026",
  neighborhood: null,
  borough: null,
}))
assert.equal(selectPublishedGradePending(many).listings.length, 8)
assert.equal(selectPublishedGradePending(many).total, 10)

const page = readFileSync(new URL("../app/guides/what-does-grade-pending-mean/page.tsx", import.meta.url), "utf8")
assert.match(page, /export const revalidate = 86400/)
assert.match(page, /FAQSchema faqs=\{GRADE_PENDING_FAQS\}/)
assert.match(page, /dateModified/)
assert.match(page, /headline: GRADE_PENDING_GUIDE_H1/)
assert.match(page, /href="\/guides\/nyc-health-grades-explained"/)
assert.match(page, /href="\/guides\/nyc-restaurant-inspection-process"/)
assert.match(page, /primaryHref="\/newsletter"/)
assert.match(page, /gradePendingBoroughRows/)
assert.match(page, /gradePendingDatasetJsonLd\(openData, pageUrl, dateModified\)/)
assert.match(page, /const dateModified = guideContentDate\(guide\)/)
assert.match(page, /GRADE_PENDING_CSV_PATH/)
assert.match(page, /Eat Real Food NYC, based on NYC DOHMH data/)
assert.match(page, /CC BY 4\.0/)
assert.match(page, />Citywide</)
assert.doesNotMatch(page, /\$79|\$790|\$49|\$149|\$299/)
assert.doesNotMatch(page, /\b(114|137|153|175|186)\b/)
assert.doesNotMatch(page, /"use client"/)

const csvRoute = readFileSync(new URL("../app/guides/what-does-grade-pending-mean.csv/route.ts", import.meta.url), "utf8")
assert.match(csvRoute, /export const revalidate = 86400/)
assert.match(csvRoute, /gradePendingBoroughCsv/)
assert.match(csvRoute, /GRADE_PENDING_OPEN_DATA_UNAVAILABLE/)

const grades = readFileSync(new URL("../app/guides/nyc-health-grades-explained/page.tsx", import.meta.url), "utf8")
assert.match(grades, /href="\/guides\/what-does-grade-pending-mean"/)
assert.match(grades, /what does Grade Pending mean/)
assert.doesNotMatch(grades, /waiting for its re-inspection score/)

const inspection = readFileSync(new URL("../app/guides/nyc-restaurant-inspection-process/page.tsx", import.meta.url), "utf8")
assert.match(inspection, /href="\/guides\/what-does-grade-pending-mean"/)
assert.match(inspection, />What does Grade Pending mean</)

const llms = readFileSync(new URL("../lib/llms-txt.ts", import.meta.url), "utf8")
assert.match(llms, /guides\/what-does-grade-pending-mean/)
const llmsFull = readFileSync(new URL("../../public/llms-full.txt", import.meta.url), "utf8")
assert.match(llmsFull, /guides\/what-does-grade-pending-mean/)

async function csvRouteServesBoroughTotals() {
  const year = gradePendingCalendarYear()
  resetSodaCircuitForTests()
  gradePendingLoadControl.fetchImpl = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input))
    const select = url.searchParams.get("$select") ?? ""
    if (select.includes("max(record_date)")) {
      return Response.json([{ record_date: `${year}-12-03T06:00:29.000`, inspection_date: `${year}-12-02T00:00:00.000` }])
    }
    if (select.includes("boro")) {
      return Response.json([
        { month: `${year}-11-01T00:00:00.000`, boro: "Manhattan", restaurants: "60" },
        { month: `${year}-11-01T00:00:00.000`, boro: "Brooklyn", restaurants: "41" },
        { month: `${year}-11-01T00:00:00.000`, boro: "Queens", restaurants: "58" },
        { month: `${year}-11-01T00:00:00.000`, boro: "Bronx", restaurants: "19" },
        { month: `${year}-11-01T00:00:00.000`, boro: "Staten Island", restaurants: "7" },
      ])
    }
    return Response.json([{ month: `${year}-11-01T00:00:00.000`, restaurants: "185" }])
  }
  gradePendingLoadControl.sleep = async () => {}
  gradePendingLoadControl.store = memoryStore()
  gradePendingLoadControl.skipRevalidate = true
  const { GET } = await import("../app/guides/what-does-grade-pending-mean.csv/route")
  const response = await GET()
  assert.equal(response.status, 200)
  assert.match(response.headers.get("content-type") ?? "", /text\/csv/)
  const body = await response.text()
  const lines = body.trim().split("\n")
  assert.equal(lines[0], "month,borough,restaurants_grade_pending,record_date")
  const monthRows = lines.filter((line) => line.startsWith(`${year}-11,`))
  assert.equal(monthRows.length, GRADE_PENDING_BOROUGHS.length)
  assert.equal(
    monthRows.reduce((sum, line) => sum + Number(line.split(",")[2]), 0),
    185
  )
  assert.match(body, new RegExp(`${year}-11,Staten Island,7,`))
}

csvRouteServesBoroughTotals().then(() => {
  console.log("grade pending guide ok")
})
