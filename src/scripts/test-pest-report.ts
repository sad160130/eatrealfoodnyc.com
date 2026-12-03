import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import PestReportPage, { metadata } from "../app/data/nyc-restaurant-pest-report/page"
import { aliasSlugsForNtaName } from "../lib/nta-grade-share"
import {
  ANSWER_WORD_LIMIT,
  DESCRIPTION_LIMIT,
  PEST_TITLE,
  pestAnswer,
  pestDescription,
  pestFaqs,
  ratsMiceSentence,
  report,
  wordCount,
} from "../lib/pest-report"
import { TITLE_MAX } from "../lib/seo-titles"
import { extractJsonLd, validateJsonLd } from "../lib/validate-jsonld"

assert.equal(PEST_TITLE.length <= TITLE_MAX, true, String(PEST_TITLE.length))
assert.equal(PEST_TITLE, "NYC Restaurant Pest Report 2026: Mice & Rats by Area")

const description = pestDescription()
assert.equal(description.length <= DESCRIPTION_LIMIT, true, `${description.length}: ${description}`)
assert.match(description, /32\.0% of 21,197/)
assert.match(description, /43nn-pn8j/)

const answer = pestAnswer()
assert.equal(wordCount(answer) <= ANSWER_WORD_LIMIT, true, `${wordCount(answer)}: ${answer}`)
assert.match(answer, /6,780 of 21,197/)
assert.match(answer, /32\.0%/)
assert.match(answer, /16\.5%/)
assert.match(answer, /43nn-pn8j/)

assert.equal(report.recordDay, "2026-12-02")
assert.equal(report.inspectionMax.slice(0, 10), "2026-11-30")
assert.equal(report.citywide.inspected, 21197)
assert.equal(report.citywide.anyPest, 6780)
assert.equal(report.citywide.share, "32.0")
assert.equal(report.citywide.mice, 3487)
assert.equal(report.citywide.miceShare, "16.5")
assert.equal(report.citywide.flies, 3264)
assert.equal(report.citywide.fliesShare, "15.4")
assert.equal(report.citywide.roaches, 1382)
assert.equal(report.citywide.roachesShare, "6.5")
assert.equal(report.citywide.rats, 761)
assert.equal(report.citywide.ratsShare, "3.6")
assert.equal(report.citywide.qualifyingNtas, 141)
assert.equal(report.neighborhoods.length, 141)
assert.equal(report.map.paths.length, 262)
assert.equal(report.map.paths.some((path) => path.d.length === 0), false)

const gradeA = report.grades.find((row) => row.grade === "A")!
const gradeB = report.grades.find((row) => row.grade === "B")!
const gradeC = report.grades.find((row) => row.grade === "C")!
assert.equal(gradeA.restaurants, 14191)
assert.equal(gradeA.anyPest, 2758)
assert.equal(gradeA.share, "19.4")
assert.equal(gradeA.mice, 1396)
assert.equal(gradeB.restaurants, 848)
assert.equal(gradeB.anyPest, 570)
assert.equal(gradeB.share, "67.2")
assert.equal(gradeC.restaurants, 316)
assert.equal(gradeC.anyPest, 252)
assert.equal(gradeC.share, "79.7")
assert.equal(report.closures.restaurants, 516)
assert.equal(report.closures.withPest, 433)

const boroughs = Object.fromEntries(report.boroughs.map((row) => [row.name, row]))
assert.equal(boroughs.Manhattan.inspected, 8200)
assert.equal(boroughs.Manhattan.share, "29.5")
assert.equal(boroughs.Manhattan.ratsShare, "3.2")
assert.equal(boroughs.Manhattan.miceShare, "13.9")
assert.equal(boroughs.Brooklyn.inspected, 5454)
assert.equal(boroughs.Brooklyn.share, "33.0")
assert.equal(boroughs.Brooklyn.ratsShare, "4.3")
assert.equal(boroughs.Brooklyn.miceShare, "17.5")
assert.equal(boroughs.Queens.inspected, 4884)
assert.equal(boroughs.Queens.share, "34.3")
assert.equal(boroughs.Queens.ratsShare, "3.3")
assert.equal(boroughs.Queens.miceShare, "18.2")
assert.equal(boroughs.Bronx.inspected, 1885)
assert.equal(boroughs.Bronx.share, "34.2")
assert.equal(boroughs.Bronx.ratsShare, "4.9")
assert.equal(boroughs.Bronx.miceShare, "17.9")
assert.equal(boroughs["Staten Island"].inspected, 769)
assert.equal(boroughs["Staten Island"].share, "31.5")
assert.equal(boroughs["Staten Island"].ratsShare, "0.9")
assert.equal(boroughs["Staten Island"].miceShare, "21.2")

assert.equal(report.neighborhoods[0].ntaname, "East Flushing")
assert.equal(report.neighborhoods[0].anyPest, 22)
assert.equal(report.neighborhoods[0].inspected, 41)
assert.equal(report.neighborhoods[0].share, "53.7")
assert.equal(report.neighborhoods[0].hubPath, null)
const bottom = report.neighborhoods[report.neighborhoods.length - 1]
assert.equal(bottom.ntaname, "Long Island City-Hunters Point")
assert.equal(bottom.anyPest, 25)
assert.equal(bottom.inspected, 177)
assert.equal(bottom.share, "14.1")
assert.equal(bottom.hubPath, "/nyc/queens/long-island-city/healthy-restaurants")
assert.equal(report.topRats[0].ntaname, "Williamsbridge-Olinville")
assert.equal(report.topRats[0].count, 8)
assert.equal(report.topRats[0].inspected, 58)
assert.equal(report.topRats[0].share, "13.8")
assert.equal(report.topMice[0].ntaname, "Morris Park")
assert.equal(report.topMice[0].count, 16)
assert.equal(report.topMice[0].inspected, 44)
assert.equal(report.topMice[0].share, "36.4")
assert.match(ratsMiceSentence(), /The Bronx leads the boroughs on the share of restaurants cited for rats/)
assert.match(ratsMiceSentence(), /Staten Island leads on the share cited for mice/)

const csv = readFileSync(new URL("../../public/data/nyc-restaurant-pest-report.csv", import.meta.url), "utf8")
assert.match(csv, /^nta2020,ntaname,borough,inspected,any_pest,share,rats,mice,roaches,flies\n/)
assert.match(csv, /QN0705,East Flushing,Queens,41,22,53\.7,/)
assert.equal(csv.trim().split("\n").length, 142)

const faqs = pestFaqs()
assert.deepEqual(faqs.map((faq) => faq.question), [
  "What percentage of NYC restaurants get pest violations?",
  "Which NYC neighborhood has the most restaurant pest violations?",
  "Which NYC neighborhood has the most rats in restaurants?",
  "Can a Grade A restaurant have mice?",
  "What do violation codes 04K, 04L, 04M and 04N mean?",
  "How often is this report updated?",
])
for (const faq of faqs) assert.equal(faq.answer.length > 40, true)
assert.match(faqs[1].answer, /East Flushing/)
assert.match(faqs[2].answer, /Williamsbridge-Olinville/)
assert.match(faqs[3].answer, /1,396 of 14,191/)
assert.match(faqs[3].answer, /19\.4%/)

assert.deepEqual(aliasSlugsForNtaName("North Side-South Side"), ["williamsburg"])

const html = renderToStaticMarkup(React.createElement(PestReportPage))
assert.match(html, /NYC Restaurant Pest Report 2026: mice, rats and roaches by neighborhood/)
assert.match(html, /32\.0%/)
assert.match(html, /16\.5%/)
assert.match(html, /3\.6%/)
assert.match(html, /19\.4%/)
assert.match(html, /East Flushing/)
assert.match(html, /Long Island City-Hunters Point/)
assert.match(html, /Williamsbridge-Olinville/)
assert.match(html, /Morris Park/)
assert.match(html, /FAQPage/)
assert.match(html, /Grade A is a food-safety grade, not a health claim/)
assert.match(html, /href="\/data\/nyc-restaurant-pest-report\.csv"/)
assert.match(html, /href="\/data\/nyc-restaurant-closures"/)
assert.match(html, /href="\/nyc\/queens\/long-island-city\/healthy-restaurants"/)
assert.match(html, /<path[\s\S]*East Flushing, Queens: 53\.7%/)
assert.match(html, /<table id="pest-nta-table"/)
assert.equal(html.includes("use client"), false)
assert.equal((html.match(/<h1/g) ?? []).length, 1)

const nodes = extractJsonLd(html)
assert.deepEqual(validateJsonLd(nodes, ["Article", "Dataset", "FAQPage", "BreadcrumbList"]), [])
const dataset = nodes.find((node) => node["@type"] === "Dataset")
assert.equal(dataset?.license, "https://creativecommons.org/licenses/by/4.0/")
assert.match(String(dataset?.description), /32\.0%/)

const title = metadata.title
assert.equal(typeof title === "object" && title && "absolute" in title ? title.absolute : title, PEST_TITLE)
assert.equal(metadata.description, description)
assert.equal(metadata.alternates?.canonical, "https://www.eatrealfoodnyc.com/data/nyc-restaurant-pest-report")
const robots = metadata.robots
assert.equal(typeof robots === "object" && robots && "googleBot" in robots && robots.googleBot && typeof robots.googleBot === "object" ? robots.googleBot["max-snippet"] : null, -1)

const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
const pestLine = sitemap.split("\n").find((line) => line.includes('"/data/nyc-restaurant-pest-report"') && line.includes("entry("))
assert.ok(pestLine, "sitemap entry for the pest report")
assert.match(pestLine ?? "", /asDate\(pestReport\.recordDay\)/)
assert.doesNotMatch(pestLine ?? "", /new Date\(/)

for (const file of [
  "src/app/page.tsx",
  "src/app/data/page.tsx",
  "src/components/header.tsx",
  "src/components/footer.tsx",
  "src/app/data/nyc-restaurant-health-grade-report/page.tsx",
]) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
  assert.match(source, /\/data\/nyc-restaurant-pest-report/, file)
}

const pageSource = readFileSync(new URL("../app/data/nyc-restaurant-pest-report/page.tsx", import.meta.url), "utf8")
assert.equal(pageSource.includes("use client"), false)
assert.match(pageSource, /FOOD_SAFETY_SENTENCE/)
assert.match(pageSource, /ResearchDownload/)
assert.match(pageSource, /researchJsonLd/)

console.log("pest report tests passed")
