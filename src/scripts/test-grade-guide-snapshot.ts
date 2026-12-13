import assert from "node:assert/strict"
import { readFileSync, statSync } from "node:fs"
import { getGuideBySlug } from "../config/guides"
import { HEALTH_GRADE_FAQS, HEALTH_GRADES_LEDE } from "../content/health-grade-faqs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { GradeAListAnswer } from "../components/grade-a-list-answer"
import {
  GRADE_A_FAQ_NAME_LIMIT,
  gradeAAnswerText,
  gradeAListAnswer,
  gradeAListAnswerParts,
  gradeAListQuestion,
  gradeAPlaceGeography,
  type GradeAFaqListing,
} from "../lib/grade-a-faq"
import { HEALTH_GRADES_GUIDE_TITLE } from "../lib/seo-titles"
import { summarizePublishedGrades } from "../lib/grade-guide-snapshot"
import {
  REDIRECTED_RESTAURANT_HREF,
  STRIKING_DISTANCE_LINKS,
  strikingDistanceHrefs,
} from "../lib/striking-distance-links"

const snapshot = summarizePublishedGrades([
  { inspection_grade: "A", inspection_date: "9/30/2026" },
  { inspection_grade: " a ", inspection_date: "1/5/2026" },
  { inspection_grade: "B", inspection_date: "11/2/2026" },
  { inspection_grade: "C", inspection_date: "2/28/2026" },
  { inspection_grade: "Z", inspection_date: "10/2/2026" },
  { inspection_grade: "P", inspection_date: "1/1/1900" },
  { inspection_grade: "N", inspection_date: null },
  { inspection_grade: null, inspection_date: "13/40/2026" },
  { inspection_grade: "", inspection_date: "  " },
])

assert.equal(snapshot.published, 9)
assert.equal(snapshot.A, 2)
assert.equal(snapshot.B, 1)
assert.equal(snapshot.C, 1)
assert.equal(snapshot.pendingZ, 1)
assert.equal(snapshot.pendingP, 1)
assert.equal(snapshot.pending, 2)
assert.equal(snapshot.ungraded, 3)
assert.equal(snapshot.gradeAShareOfPublished, 22)
assert.equal(snapshot.latestInspectionIso, "2026-11-02", "November wins over September and a 1900 placeholder")
assert.equal(snapshot.latestInspectionLabel, "November 2, 2026")
assert.notEqual(
  ["9/30/2026", "11/2/2026"].sort().reverse()[0],
  "11/2/2026",
  "M/D/YYYY string sort still hides November behind September",
)

const empty = summarizePublishedGrades([])
assert.equal(empty.published, 0)
assert.equal(empty.gradeAShareOfPublished, 0)
assert.equal(empty.latestInspectionIso, null)
assert.equal(empty.latestInspectionLabel, null)

assert.equal(HEALTH_GRADE_FAQS.length, 11, "grades guide keeps the PAA set plus the NYC restaurant grades questions")
const questions = HEALTH_GRADE_FAQS.map((faq) => faq.question)
assert.equal(new Set(questions).size, questions.length, "FAQ questions are not duplicated")
for (const expected of [
  "What are NYC restaurant grades?",
  "What is a B rating for a restaurant?",
  "What does a C rating mean?",
  "What does a C rating mean for restaurants?",
  "What does a B rating mean for a restaurant?",
  "Is a B rating for a restaurant bad?",
  "How bad is a C rating restaurant?",
  "What does Grade Pending mean?",
  "Why do restaurants get C ratings?",
  "How do NYC restaurant inspection grades work?",
  "Where can I check a NYC restaurant's health inspection?",
]) {
  assert.ok(questions.includes(expected), expected)
}
const pending = HEALTH_GRADE_FAQS.find((faq) => faq.question === "What does Grade Pending mean?")
assert.match(pending?.answer ?? "", /Z means Grade Pending/)
assert.match(pending?.answer ?? "", /P means Grade Pending/)
assert.doesNotMatch(pending?.answer ?? "", /\bbest\b/i)
const cRating = HEALTH_GRADE_FAQS.find((faq) => faq.question === "What does a C rating mean for restaurants?")
assert.match(cRating?.answer ?? "", /28 or more/)
assert.match(cRating?.answer ?? "", /no sooner than 7 days/)
const bBad = HEALTH_GRADE_FAQS.find((faq) => faq.question === "Is a B rating for a restaurant bad?")
assert.match(bBad?.answer ?? "", /5 to 7 months/)
assert.match(bBad?.answer ?? "", /11 to 13 months/)
assert.doesNotMatch(HEALTH_GRADE_FAQS.map((faq) => faq.answer).join(" "), /30 to 45/)
const howGrades = HEALTH_GRADE_FAQS.find((faq) => faq.question === "How do NYC restaurant inspection grades work?")
assert.match(howGrades?.answer ?? "", /0 to 13/)
assert.match(howGrades?.answer ?? "", /14 to 27/)
assert.match(howGrades?.answer ?? "", /28 or more/)
const whereCheck = HEALTH_GRADE_FAQS.find((faq) => faq.question === "Where can I check a NYC restaurant's health inspection?")
assert.ok(whereCheck)
assert.ok((whereCheck?.answer.indexOf("https://a816-health.nyc.gov/ABCEatsRestaurants") ?? -1) < (whereCheck?.answer.indexOf("43nn-pn8j") ?? -1))
assert.match(whereCheck?.answer ?? "", /matched grade, score, and inspection date/)
const ledeWords = HEALTH_GRADES_LEDE.trim().split(/\s+/)
assert.ok(ledeWords.length >= 40 && ledeWords.length <= 60, `lede is ${ledeWords.length} words`)
assert.equal(HEALTH_GRADES_LEDE.match(/NYC restaurant grades/g)?.length, 1)
assert.match(HEALTH_GRADES_LEDE, /initial inspection/)
assert.match(HEALTH_GRADES_LEDE, /reinspection/)
assert.match(HEALTH_GRADES_LEDE, /0 to 13/)
assert.match(HEALTH_GRADES_LEDE, /14 to 27/)
assert.match(HEALTH_GRADES_LEDE, /28 or more/)
assert.match(HEALTH_GRADES_LEDE, /Grade Pending is a card, not a letter/)
const whatAre = HEALTH_GRADE_FAQS.find((faq) => faq.question === "What are NYC restaurant grades?")
assert.match(whatAre?.answer ?? "", /89\.5% of 24,855/)
assert.match(whatAre?.answer ?? "", /November 25, 2026/)
assert.match(whatAre?.answer ?? "", /November 23, 2026/)
assert.match(whatAre?.answer ?? "", /Grade Pending is a card, not a fourth letter/)
const bRating = HEALTH_GRADE_FAQS.find((faq) => faq.question === "What is a B rating for a restaurant?")
assert.match(bRating?.answer ?? "", /14 to 27/)
assert.match(bRating?.answer ?? "", /no sooner than 7 days/)
const cShort = HEALTH_GRADE_FAQS.find((faq) => faq.question === "What does a C rating mean?")
assert.match(cShort?.answer ?? "", /28 or more/)
assert.notEqual(cShort?.answer, HEALTH_GRADE_FAQS.find((faq) => faq.question === "What does a C rating mean for restaurants?")?.answer)
const guide = getGuideBySlug("nyc-health-grades-explained")
assert.ok(guide)
assert.ok(guide.title.startsWith("NYC Restaurant Grades"), guide.title)
assert.equal(guide.metaTitle, HEALTH_GRADES_GUIDE_TITLE)
assert.equal(guide.updatedDate, "2026-12-08")
const page = readFileSync(new URL("../app/guides/nyc-health-grades-explained/page.tsx", import.meta.url), "utf8")
for (const href of [
  "/guides/grade-a-restaurants-by-borough-nyc",
  "/guides/best-pizza-restaurants-nyc",
  "/guides/best-italian-restaurants-nyc",
  "/data/nyc-restaurant-health-grade-report",
]) {
  assert.ok(page.includes(href), href)
}
assert.match(page, /dateModified: guideContentDate\(guide\)/)
assert.match(page, /NYC Restaurant Compliance Weekly/)
for (const faq of HEALTH_GRADE_FAQS) {
  assert.ok(faq.answer.length > 40, faq.question)
}
const c = HEALTH_GRADE_FAQS.find((faq) => faq.question === "What does a C rating mean for restaurants?")
assert.ok(c?.answer.includes("28"), "C answer states the 28-point cutoff")
assert.match(page, /<h2[^>]*>Sources<\/h2>/)
assert.match(page, /How do NYC restaurant grades work\?/)
assert.match(page, /id="grades-by-the-numbers"/)
assert.match(page, /NYC restaurant grades by the numbers/)
assert.match(page, /Separate count/)
assert.match(page, /id="grades-by-borough-current"/)
assert.match(page, /NYC restaurant grades by borough \(current grade\)/)
assert.match(page, /src="\/infographics\/nyc-restaurant-grades-by-borough-2026-12-08\.png"/)
assert.match(page, /alt="NYC restaurant grades by borough: Grade A share from 80\.3% in the Bronx to 76\.1% in Queens; citywide 78\.9%."/)
assert.match(page, /21,603 \(78\.9%\)/)
assert.match(page, /data as of December 7, 2026/)
assert.match(page, /Embed this graphic/)
assert.match(page, /eatrealfoodnyc\.com\/infographics\/nyc-restaurant-grades-by-borough-2026-12-08\.png/)
assert.ok(page.indexOf("Grade A share by borough") < page.indexOf('id="grades-by-borough-current"'))
assert.doesNotMatch(page, /"use client"/)
const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8")
assert.match(home, /label: "NYC restaurant grades"/)
assert.match(home, /title: "How NYC restaurant grades work"/)
assert.match(home, /what NYC restaurant grades mean/)
const dataPage = readFileSync(new URL("../app/data/page.tsx", import.meta.url), "utf8")
assert.match(dataPage, />\s*NYC restaurant grades\s*</)
assert.match(dataPage, />\s*how NYC restaurant grades work\s*</)
const boroughs = readFileSync(new URL("../components/inspection-context.tsx", import.meta.url), "utf8")
for (const anchor of [
  "NYC restaurant grades",
  "How NYC restaurant grades work",
  "What NYC restaurant grades mean",
  "NYC restaurant grades for A, B, and C",
  "NYC restaurant grades on the inspection card",
]) {
  assert.match(boroughs, new RegExp(anchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
}
assert.doesNotMatch(boroughs, /what does grade pending mean/i)

assert.equal(gradeAListQuestion({ neighborhoodName: "Williamsburg" }), "Which NYC restaurants have an A grade in Williamsburg?")
assert.equal(gradeAListQuestion({ boroughName: "Brooklyn" }), "Which NYC restaurants have an A grade in Brooklyn?")
assert.equal(gradeAListQuestion({}), "Which NYC restaurants have an A grade?")
assert.equal(gradeAPlaceGeography({ neighborhoodName: "Williamsburg" }, "Williamsburg"), "the neighborhood this directory calls Williamsburg")
assert.equal(gradeAPlaceGeography({ boroughName: "Brooklyn" }, "Brooklyn"), "Brooklyn")

function listing(name: string, slug: string, inspectionDate: string | null): GradeAFaqListing {
  return { name, path: `/restaurants/${slug}`, inspectionDate }
}

const nine: GradeAFaqListing[] = [
  listing("Zaytoon", "zaytoon", "November 2, 2026"),
  listing("Isla & Co", "isla-co-williamsburg", "November 12, 2026"),
  listing("Cafe Mogador", "cafe-mogador", "October 3, 2026"),
  listing("Lilia", "lilia", null),
  listing("Llama Inn", "llama-inn", "August 1, 2026"),
  listing("Fornino", "fornino", "January 9, 2026"),
  listing("Diner", "diner", "March 4, 2026"),
  listing("Egg", "egg", "April 5, 2026"),
  listing("Aurora", "aurora", "May 6, 2026"),
]
const williamsburgInput = {
  total: 42,
  place: "Williamsburg",
  geography: gradeAPlaceGeography({ neighborhoodName: "Williamsburg" }, "Williamsburg"),
  listings: nine,
  countAsOf: "November 18, 2026",
  source: "published" as const,
}
const williamsburgAnswer = gradeAListAnswer(williamsburgInput)
assert.ok(williamsburgAnswer.startsWith("Aurora (latest inspection May 6, 2026; https://www.eatrealfoodnyc.com/restaurants/aurora)"))
assert.match(williamsburgAnswer, /Isla & Co \(latest inspection November 12, 2026; https:\/\/www\.eatrealfoodnyc\.com\/restaurants\/isla-co-williamsburg\)/)
assert.match(williamsburgAnswer, /Lilia \(latest inspection no inspection date on file; https:\/\/www\.eatrealfoodnyc\.com\/restaurants\/lilia\)/)
assert.equal(williamsburgAnswer.includes("Zaytoon"), false, "the ninth name stays out of the eight-name sample")
assert.equal((williamsburgAnswer.match(/latest inspection/g) ?? []).length, GRADE_A_FAQ_NAME_LIMIT)
assert.ok(williamsburgAnswer.indexOf("Aurora") < williamsburgAnswer.indexOf("42 published operational restaurants"))
assert.match(williamsburgAnswer, /42 published operational restaurants in this directory, in the neighborhood this directory calls Williamsburg, have a matched NYC Department of Health and Mental Hygiene Grade A\./)
assert.match(williamsburgAnswer, /The newest inspection date or record edit among those listings is November 18, 2026\./)
assert.match(williamsburgAnswer, /That count is not every restaurant in Williamsburg with a Grade A\./)
assert.match(williamsburgAnswer, /not every published listing on this page/)
assert.match(williamsburgAnswer, /in alphabetical order/)
assert.match(williamsburgAnswer, /https:\/\/a816-health\.nyc\.gov\/ABCEatsRestaurants/)
assert.match(williamsburgAnswer, /guides\/nyc-health-grades-explained/)
assert.doesNotMatch(williamsburgAnswer, /\bbest\b/i)
assert.doesNotMatch(williamsburgAnswer, /\brank/i)
const visible = renderToStaticMarkup(createElement(GradeAListAnswer, { parts: gradeAListAnswerParts(williamsburgInput) }))
const visibleText = visible
  .replace(/<[^>]+>/g, "")
  .replace(/&amp;/g, "&")
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&quot;/g, "\"")
  .replace(/&#x27;/g, "'")
  .replace(/&#39;/g, "'")
assert.equal(visibleText, gradeAAnswerText(gradeAListAnswerParts(williamsburgInput)))
assert.match(visible, /href="https:\/\/www\.eatrealfoodnyc\.com\/restaurants\/isla-co-williamsburg"/)
assert.match(visible, />Isla &amp; Co</)
assert.equal(gradeAListAnswer({
  total: 1102,
  place: "Manhattan",
  geography: "Manhattan",
  listings: [listing("Only One", "only-one", "November 1, 2026")],
  countAsOf: null,
  source: "published",
}).includes("1,102"), true)
const single = gradeAListAnswer({
  total: 1,
  place: "Manhattan",
  geography: "Manhattan",
  listings: [listing("Only One", "only-one", "November 1, 2026")],
  countAsOf: null,
  source: "published",
})
assert.match(single, /^Only One \(latest inspection November 1, 2026; https:\/\/www\.eatrealfoodnyc\.com\/restaurants\/only-one\) has a matched/)
assert.match(single, /No inspection date or record edit is stored on those listings\./)
const cityFile = gradeAListAnswer({
  total: 31,
  place: "Williamsburg",
  geography: "the neighborhood this directory calls Williamsburg",
  listings: [
    { name: "11:11 CAFE", path: null, inspectionDate: "August 12, 2025" },
    { name: "ABBA BAR & GRILL", path: "/restaurants/should-not-link", inspectionDate: "November 5, 2026" },
  ],
  countAsOf: "November 18, 2026",
  source: "city-file",
})
assert.match(cityFile, /^11:11 CAFE \(latest inspection August 12, 2025\) and ABBA BAR & GRILL \(latest inspection November 5, 2026\) have a latest grade of A in the city-file table on this page\./)
assert.equal(cityFile.includes("/restaurants/"), false)
const hub = readFileSync(new URL("../components/grade-a-hub.tsx", import.meta.url), "utf8")
assert.match(hub, /gradeAListQuestion\(scope\)/)
assert.match(hub, /gradeAListAnswerParts\(/)
assert.match(hub, /answer: listAnswer/)
assert.match(hub, /answerContent: <GradeAListAnswer parts=\{listParts\} \/>/)
assert.match(hub, /Published Grade A listings on this page/)
assert.equal((hub.match(/<FAQSection/g) ?? []).length, 1)
assert.doesNotMatch(hub, /FAQPage/)

function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function quotedConst(source: string, name: string): string {
  const match = source.match(new RegExp(`const ${name} =\\n  "([^"]+)"`))
  assert.ok(match, name)
  return match[1]
}

const faqAnswers = new Set(HEALTH_GRADE_FAQS.map((faq) => faq.answer))
for (const name of [
  "ABC_RESTAURANT_GRADE_ANSWER",
  "B_RATING_ANSWER",
  "B_HEALTH_RATING_ANSWER",
  "C_RATING_ANSWER",
]) {
  const answer = quotedConst(page, name)
  const count = words(answer)
  assert.ok(count >= 28 && count <= 40, `${name} is ${count} words`)
  assert.equal(faqAnswers.has(answer), false, `${name} copies an FAQ answer`)
  assert.equal(answer.includes("\u2014"), false, name)
  assert.equal(answer.includes(" -- "), false, name)
}
for (const heading of [
  "What does an ABC restaurant grade mean?",
  "What does a B rating mean for a restaurant?",
  "What does a B health rating mean in NYC?",
  "What does a C rating mean for restaurants?",
]) {
  assert.match(page, new RegExp(`<h2[^>]*>\\s*${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*</h2>`))
}
const strikingHrefs = strikingDistanceHrefs()
assert.equal(strikingHrefs.length, 6)
assert.equal(new Set(strikingHrefs).size, 6)
assert.equal(strikingHrefs.includes(REDIRECTED_RESTAURANT_HREF), false)
assert.equal(page.includes(REDIRECTED_RESTAURANT_HREF), false)
for (const href of strikingHrefs) {
  assert.equal(href.startsWith("/restaurants/"), true, href)
  assert.equal(href.includes("balaji"), false, href)
}
for (const use of [
  "STRIKING_DISTANCE_LINKS.gradeA[0].href",
  "STRIKING_DISTANCE_LINKS.gradeA[0].anchor",
  "STRIKING_DISTANCE_LINKS.gradeA[1].href",
  "STRIKING_DISTANCE_LINKS.gradeA[1].anchor",
  "STRIKING_DISTANCE_LINKS.gradeC.href",
  "STRIKING_DISTANCE_LINKS.gradeC.anchor",
  "STRIKING_DISTANCE_LINKS.gradePending.href",
  "STRIKING_DISTANCE_LINKS.gradePending.anchor",
  "STRIKING_DISTANCE_LINKS.notYetGraded.href",
  "STRIKING_DISTANCE_LINKS.notYetGraded.anchor",
  "STRIKING_DISTANCE_LINKS.notYetInspected.href",
  "STRIKING_DISTANCE_LINKS.notYetInspected.anchor",
]) {
  assert.ok(page.includes(use), use)
}
for (const link of [
  ...STRIKING_DISTANCE_LINKS.gradeA,
  STRIKING_DISTANCE_LINKS.gradeC,
  STRIKING_DISTANCE_LINKS.gradePending,
  STRIKING_DISTANCE_LINKS.notYetGraded,
  STRIKING_DISTANCE_LINKS.notYetInspected,
]) {
  assert.equal(link.anchor.includes("\u2014"), false, link.anchor)
  assert.equal(link.anchor.includes(" -- "), false, link.anchor)
}
assert.match(page, /src=\{GRADE_A_SHARE_SRC\}/)
assert.match(page, /nyc-grade-a-share-2026-11-25\.png/)
assert.doesNotMatch(page, /manhattan-grades-/)
assert.doesNotMatch(page, /breakfast-grade-a-8am-/)
assert.equal(page.includes("\u2014"), false, "grades guide source has an em dash")
assert.equal(page.includes(" -- "), false)
for (const file of [
  "public/infographics/nyc-grade-a-share-2026-11-25.png",
  "public/infographics/manhattan-grades-2026-12-08.png",
  "public/infographics/breakfast-grade-a-8am-2026-12-04.png",
]) {
  assert.ok(statSync(new URL(`../../${file}`, import.meta.url)).size > 8000, file)
}
assert.doesNotMatch(readFileSync(new URL("../app/nyc/[borough]/healthy-restaurants/page.tsx", import.meta.url), "utf8"), /manhattan-grades-/)
assert.doesNotMatch(readFileSync(new URL("../app/guides/healthy-breakfast-nyc/page.tsx", import.meta.url), "utf8"), /breakfast-grade-a-8am-/)

async function assertListingStatus(path: string, expected: number) {
  const response = await fetch(`https://www.eatrealfoodnyc.com${path}`, { redirect: "manual" })
  assert.equal(response.status, expected, path)
  await response.body?.cancel()
}

Promise.all([
  ...strikingHrefs.map((href) => assertListingStatus(href, 200)),
  assertListingStatus(REDIRECTED_RESTAURANT_HREF, 301),
]).then(() => {
  console.log("grade guide snapshot tests passed")
}).catch((error) => {
  console.error(error)
  process.exit(1)
})
