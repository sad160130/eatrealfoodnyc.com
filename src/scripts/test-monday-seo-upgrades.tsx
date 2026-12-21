import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import WilliamsburgGradeShort from "../components/williamsburg-grade-short"
import NeighborhoodRestaurantList from "../components/neighborhood-restaurant-list"
import {
  WILLIAMSBURG_SHORT,
  WILLIAMSBURG_SHORT_TRANSCRIPT,
} from "../data/williamsburg-grade-short"
import { calendarDay, freshnessAgrees } from "../lib/content-date"
import {
  neighborhoodGradeBreakdown,
  neighborhoodGradeFaqs,
  neighborhoodGradeSummary,
} from "../lib/neighborhood-grade-breakdown"
import {
  CTR_TEST_PATHS,
  ENRICHED_NEIGHBORHOOD_RESTAURANT_PATHS,
  PAGE_CONTENT_UPDATED,
  comboPageStamp,
  isEnrichedNeighborhoodRestaurantPath,
  pageFreshnessDate,
} from "../lib/page-freshness"
import { isoDay } from "../lib/hub-record"
import { extractJsonLd, validateJsonLd } from "../lib/validate-jsonld"
import { selectTopPicks } from "../lib/top-picks"

const EM = "\u2014"
const EN = "\u2013"

assert.equal(WILLIAMSBURG_SHORT_TRANSCRIPT.includes(EM), false)
assert.equal(WILLIAMSBURG_SHORT_TRANSCRIPT.includes(EN), false)
assert.equal(
  WILLIAMSBURG_SHORT_TRANSCRIPT,
  "NYC Grade A window signs are everywhere, but what exactly are they measuring? Many mistake them for a review, but this grade ignores food taste entirely. Take a Williamsburg kitchen facing a surprise health inspection today. Inspectors don't award points for a delicious menu. They start the scorecard at zero. They only add violation points for specific food safety infractions, and the kitchen must accumulate 13 or fewer points to secure that official Grade A. But crossing 13 points isn't an instant failure. It triggers a re-inspection where 14 to 27 points earns a B and 28 or more becomes a C. Achieving an A is actually the overwhelming norm. In official records, 561 of the 610 letter-graded Williamsburg restaurants currently hold one. That's a massive 92%. And those window letters like N or Z are not failing grades. They are just administrative codes proving the final inspection score is still pending. To look past the window card and verify a kitchen's exact point history, just check the official ABC Eats tool or eatrealfoodnyc.com. So before your next meal in Williamsburg, remember, that blue window card just reveals the exact safety threshold the kitchen managed to pass."
)

const shortHtml = renderToStaticMarkup(<WilliamsburgGradeShort />)
assert.match(shortHtml, /Video transcript/)
const visibleShort = shortHtml
  .replace(/<script[\s\S]*?<\/script>/g, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&#x27;/g, "'")
  .replace(/&amp;/g, "&")
  .replace(/\s+/g, " ")
assert.ok(visibleShort.includes(WILLIAMSBURG_SHORT_TRANSCRIPT))
assert.ok(shortHtml.includes('data-video-id="8_EFEoMG7dE"'))
assert.equal(shortHtml.includes("<iframe"), false)
const shortNodes = extractJsonLd(shortHtml)
assert.equal(shortNodes.length, 1)
assert.equal(shortNodes[0]["@type"], "VideoObject")
assert.equal(shortNodes[0].name, WILLIAMSBURG_SHORT.title)
assert.equal(shortNodes[0].uploadDate, "2026-12-01")
assert.equal(shortNodes[0].duration, "PT1M21S")
assert.equal(JSON.stringify(shortNodes).includes("transcript"), false)
assert.equal(JSON.stringify(shortNodes).includes(WILLIAMSBURG_SHORT_TRANSCRIPT), false)
assert.deepEqual(validateJsonLd(shortNodes, ["VideoObject"]), [])

const hub = readFileSync(new URL("../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx", import.meta.url), "utf8")
const transcriptAt = hub.indexOf("<WilliamsburgGradeShort")
const headerEnd = hub.indexOf("</header>")
const faqAt = hub.indexOf("<FAQSection")
const picksAt = hub.indexOf("<WeeklyGradeAPicks")
assert.ok(headerEnd !== -1 && transcriptAt > headerEnd, "transcript sits after the main answer header")
assert.ok(faqAt > transcriptAt, "transcript sits before the FAQ")
assert.ok(picksAt > transcriptAt, "transcript sits before the newsletter block")
assert.match(hub, /pageFreshnessDate\(hubPath, listingUpdated\)/)
assert.doesNotMatch(hub, /48 published/)
assert.equal(hub.includes("561 of the 610"), false, "hub copy does not rewrite live counts to the recording figure")

const roster = [
  { inspection_grade: "A" },
  { inspection_grade: "A" },
  { inspection_grade: "B" },
  { inspection_grade: "C" },
  { inspection_grade: "Z" },
  { inspection_grade: "P" },
  { inspection_grade: "N" },
  { inspection_grade: null },
]
const breakdown = neighborhoodGradeBreakdown(roster)
assert.deepEqual(breakdown, {
  gradeA: 2,
  gradeB: 1,
  gradeC: 1,
  gradePending: 2,
  noLetter: 2,
  total: 8,
})
const summary = neighborhoodGradeSummary("SoHo", breakdown)
assert.match(summary, /2 have Grade A \(25% of published\)/)
assert.match(summary, /2 are Grade Pending/)
assert.match(summary, /2 have no matched letter/)
assert.equal(summary.includes(EM), false)
assert.equal(summary.includes(EN), false)
const faqs = neighborhoodGradeFaqs("SoHo", breakdown)
assert.equal(faqs[0].question, "How many SoHo restaurants have a Grade A?")
assert.match(faqs[0].answer, /2 of 8 published SoHo restaurants/)

const enriched = renderToStaticMarkup(
  <NeighborhoodRestaurantList
    borough="Manhattan"
    neighborhood="SoHo"
    restaurants={[{ name: "Bite", slug: "bite-soho" }]}
    page={1}
    pages={1}
    total={8}
    gradeA={2}
    gradeB={1}
    gradeC={1}
    updated={new Date("2026-11-24T00:00:00.000Z")}
    pageUpdated={new Date("2026-12-21T00:00:00.000Z")}
    listings={[{ name: "Bite", grade: "A" }]}
    gradeBreakdown={breakdown}
  />
)
assert.match(enriched, /NYC DOHMH grades in SoHo/)
assert.match(enriched, /How many SoHo restaurants have a Grade A\?/)
assert.match(enriched, /"dateModified":"2026-12-21"/)
assert.match(enriched, /Updated December 21, 2026/)

const plain = renderToStaticMarkup(
  <NeighborhoodRestaurantList
    borough="Brooklyn"
    neighborhood="Greenpoint"
    restaurants={[{ name: "Example", slug: "example" }]}
    page={1}
    pages={1}
    total={3}
    gradeA={1}
    gradeB={0}
    gradeC={0}
    updated={new Date("2026-11-10T00:00:00.000Z")}
    listings={[{ name: "Example", grade: "A" }]}
  />
)
assert.equal(plain.includes("NYC DOHMH grades in Greenpoint"), false)
assert.equal(plain.includes("How many Greenpoint restaurants have a Grade A?"), false)
assert.match(plain, /"dateModified":"2026-11-10"/)

assert.deepEqual([...ENRICHED_NEIGHBORHOOD_RESTAURANT_PATHS], [
  "/nyc/manhattan/soho/restaurants",
  "/nyc/manhattan/hells-kitchen/restaurants",
  "/nyc/manhattan/gramercy-park/restaurants",
  "/nyc/manhattan/midtown/restaurants",
])
assert.equal(isEnrichedNeighborhoodRestaurantPath("/nyc/manhattan/gramercy/restaurants"), false)
assert.equal(isEnrichedNeighborhoodRestaurantPath("/nyc/manhattan/midtown/restaurants/page/2"), false)

const page1 = readFileSync(new URL("../app/nyc/[borough]/[neighborhood]/restaurants/page.tsx", import.meta.url), "utf8")
const pageN = readFileSync(new URL("../app/nyc/[borough]/[neighborhood]/restaurants/page/[page]/page.tsx", import.meta.url), "utf8")
assert.match(page1, /isEnrichedNeighborhoodRestaurantPath\(indexPath\)/)
assert.match(page1, /neighborhoodGradeBreakdown\(roster\)/)
assert.doesNotMatch(pageN, /gradeBreakdown/)
assert.doesNotMatch(pageN, /neighborhoodGradeBreakdown/)
assert.doesNotMatch(pageN, /pageFreshnessDate/)

for (const path of CTR_TEST_PATHS) {
  assert.equal(path in PAGE_CONTENT_UPDATED, false, `${path} stays deferred`)
}
assert.equal(PAGE_CONTENT_UPDATED["/nyc/manhattan/healthy-restaurants"], undefined)
assert.equal(PAGE_CONTENT_UPDATED["/restaurants/bonys-fidi-deli"], undefined)

const listingDay = new Date("2026-12-16T00:00:00.000Z")
const williamsburgDay = pageFreshnessDate("/nyc/brooklyn/williamsburg/healthy-restaurants", listingDay)
assert.ok(williamsburgDay)
assert.equal(isoDay(williamsburgDay), "2026-12-21")
assert.equal(freshnessAgrees(williamsburgDay, "2026-12-21"), true)
const laterInspection = pageFreshnessDate(
  "/nyc/brooklyn/williamsburg/healthy-restaurants",
  new Date("2026-12-22T00:00:00.000Z")
)
assert.equal(laterInspection ? isoDay(laterInspection) : null, "2026-12-22")
const untouched = pageFreshnessDate("/nyc/manhattan/chelsea/restaurants", listingDay)
assert.equal(untouched ? isoDay(untouched) : null, "2026-12-16")

const comboRows = [
  ...Array.from({ length: 48 }, (_, index) => ({
    slug: `pick-${index}`,
    inspection_grade: "A",
    inspection_date: "11/18/2026",
    rating: 4.9,
    reviews: 100 - index,
  })),
  {
    slug: "newer-outside-top-48",
    inspection_grade: "B",
    inspection_date: "12/14/2026",
    rating: 4.1,
    reviews: 12,
  },
]
const top48 = selectTopPicks(comboRows, 48)
assert.equal(top48.some((row) => row.slug === "newer-outside-top-48"), false)
const topStamp = comboPageStamp(top48)
const fullStamp = comboPageStamp(comboRows)
assert.equal(calendarDay(topStamp), "2026-11-18")
assert.equal(calendarDay(fullStamp), "2026-12-14")
assert.equal(freshnessAgrees(fullStamp, calendarDay(fullStamp)), true)
assert.equal(freshnessAgrees(topStamp, calendarDay(fullStamp)), false)

const comboPage = readFileSync(new URL("../app/nyc/[borough]/[neighborhood]/page.tsx", import.meta.url), "utf8")
assert.match(comboPage, /updated=\{comboPageStamp\(restaurantRows\)\}/)
assert.doesNotMatch(comboPage, /updated=\{hubStamp\(restaurants\)\}/)
assert.doesNotMatch(comboPage, /updated=\{comboPageStamp\(restaurants\)\}/)

console.log("monday seo upgrade tests passed")
