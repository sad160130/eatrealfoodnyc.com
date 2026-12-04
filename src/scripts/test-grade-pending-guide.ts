import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { getGuideBySlug } from "../config/guides"
import { GUIDE_KEYWORDS } from "../config/keywords"
import {
  GRADE_PENDING_FAQS,
  GRADE_PENDING_GUIDE_H1,
  GRADE_PENDING_GUIDE_LEDE,
  GRADE_PENDING_GUIDE_PATH,
  GRADE_PENDING_LISTINGS_UNAVAILABLE,
  GRADE_PENDING_OPEN_DATA_UNAVAILABLE,
  gradePendingDateModified,
  wordCount,
} from "../content/grade-pending-guide"
import {
  GRADE_PENDING_LISTING_LIMIT,
  gradePendingCalendarYear,
  gradePendingZWhere,
  latestCompleteMonth,
  monthIsPartial,
  parseGradePendingOpenData,
  partialMonthNote,
  selectPublishedGradePending,
  type GradePendingOpenData,
} from "../lib/grade-pending-open-data"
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

assert.equal(gradePendingDateModified(null), "2026-12-04")
assert.equal(gradePendingDateModified("2026-12-03"), "2026-12-04")
assert.equal(gradePendingDateModified("2026-12-10"), "2026-12-10")
assert.equal(gradePendingDateModified("not-a-date"), "2026-12-04")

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
assert.doesNotMatch(page, /\$79|\$790|\$49|\$149|\$299/)
assert.doesNotMatch(page, /\b(114|137|153|175|186)\b/)
assert.doesNotMatch(page, /"use client"/)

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

console.log("grade pending guide ok")
