import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import OwnerPartnerPricing from "../components/owner-partner-pricing"
import ClaimedFeaturedPanel from "../components/claimed-featured-panel"
import { NewlyGradedAList } from "../components/newly-graded-a"
import { CTR_TEST_PATHS, isCtrTestPath } from "../lib/page-freshness"
import {
  claimedFeaturedPanelAllowed,
  ownerConversionAllowedOnPath,
} from "../lib/owner-conversion"
import {
  inspectionRefreshAllowedOnPath,
  inspectionRefreshStampText,
  newestStoredInspectionDate,
} from "../lib/inspection-refresh"
import { selectNewlyGradedA } from "../lib/newly-graded-a"
import {
  SCORE_RANGE_A,
  SCORE_RANGE_B,
  SCORE_RANGE_C,
  SCORE_RANGE_NOTE,
  explainInspectionScore,
  presentGradeLookupResult,
  scoreBandForPoints,
} from "../lib/grade-lookup"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

function assertNoDashes(label: string, value: string) {
  assert.equal(value.includes(EM), false, label)
  assert.equal(value.includes(EN), false, label)
  assert.equal(value.includes("&" + "mdash;"), false, label)
  assert.equal(value.includes("&" + "ndash;"), false, label)
}

assert.equal(CTR_TEST_PATHS.length, 12)
for (const path of CTR_TEST_PATHS) {
  assert.equal(isCtrTestPath(path), true, path)
  assert.equal(ownerConversionAllowedOnPath(path), false, path)
  assert.equal(inspectionRefreshAllowedOnPath(path), false, path)
  assert.equal(claimedFeaturedPanelAllowed({ path, claimed: true }), false, path)
}

assert.equal(ownerConversionAllowedOnPath("/restaurants/sweetgreen"), true)
assert.equal(ownerConversionAllowedOnPath("/nyc/brooklyn/williamsburg/healthy-restaurants"), true)
assert.equal(inspectionRefreshAllowedOnPath("/nyc/brooklyn/healthy-restaurants"), true)
assert.equal(inspectionRefreshAllowedOnPath("/data"), true)
assert.equal(claimedFeaturedPanelAllowed({ path: "/restaurants/sweetgreen", claimed: true }), true)
assert.equal(claimedFeaturedPanelAllowed({ path: "/restaurants/sweetgreen", claimed: false }), false)
assert.equal(
  claimedFeaturedPanelAllowed({ path: "/restaurants/sweetgreen", claimed: true, partnerStatus: "partner" }),
  false
)

const ownerHtml = renderToStaticMarkup(
  <OwnerPartnerPricing path="/nyc/brooklyn/williamsburg/healthy-restaurants" place="Williamsburg" />
)
assert.match(ownerHtml, /For restaurant owners/)
assert.match(ownerHtml, /Featured \$49\/month/)
assert.match(ownerHtml, /Neighborhood Sponsor \$299\/month/)
assert.match(ownerHtml, /First 10 paying accounts/)
assert.match(ownerHtml, /30-day refundable first month and 12-month price lock/)
assert.match(ownerHtml, /href="\/partner-with-us"/)
assert.match(ownerHtml, />Partner with us</)
assert.match(ownerHtml, /Payment never changes an official grade/)
assert.equal(ownerHtml.includes("Featured spot"), false)
assertNoDashes("owner html", ownerHtml)

assert.equal(
  renderToStaticMarkup(<OwnerPartnerPricing path="/restaurants/annapurna-bhavan" />),
  ""
)
assert.equal(
  renderToStaticMarkup(
    <OwnerPartnerPricing path="/restaurants/annapurna-bhavan" claimSlug="annapurna-bhavan" />
  ),
  ""
)
const verifiedOwnerHtml = renderToStaticMarkup(
  <OwnerPartnerPricing path="/restaurants/sweetgreen" claimSlug="sweetgreen" claimed />
)
assert.equal(verifiedOwnerHtml.includes("Claim this listing"), false)
assert.match(verifiedOwnerHtml, />Partner with us</)
assert.match(verifiedOwnerHtml, /Featured \$49\/month/)
assert.equal(
  renderToStaticMarkup(<OwnerPartnerPricing path="/nyc/manhattan/healthy-restaurants" />),
  ""
)

const claimedHtml = renderToStaticMarkup(
  <ClaimedFeaturedPanel path="/restaurants/sweetgreen" claimed restaurantName="Sweetgreen" />
)
assert.match(claimedHtml, /Make this listing Featured/)
assert.match(claimedHtml, /Partner label/)
assert.equal(claimedHtml.includes("labeled Partner label"), false)
assert.match(claimedHtml, /action="\/api\/partner-checkout"/)
assert.match(claimedHtml, /method="post"/)
assert.match(claimedHtml, /href="\/partner-with-us\?ref=listing#featured"/)
assert.match(claimedHtml, /Payment never changes an official grade/)
assert.equal(claimedHtml.includes("Featured spot"), false)
assertNoDashes("claimed html", claimedHtml)

assert.equal(
  renderToStaticMarkup(
    <ClaimedFeaturedPanel path="/restaurants/astro" claimed restaurantName="Astro" />
  ),
  ""
)
assert.equal(
  renderToStaticMarkup(
    <ClaimedFeaturedPanel path="/restaurants/sweetgreen" claimed={false} restaurantName="Sweetgreen" />
  ),
  ""
)
assert.equal(
  renderToStaticMarkup(
    <ClaimedFeaturedPanel
      path="/restaurants/sweetgreen"
      claimed
      restaurantName="Sweetgreen"
      partnerStatus="partner"
    />
  ),
  ""
)

const newest = newestStoredInspectionDate([
  { inspection_date: "12/1/2026" },
  { inspection_date: "11/20/2026", latest_inspection_date: "12/14/2026" },
  { inspection_date: "not-a-date" },
])
assert.ok(newest)
assert.equal(newest.toISOString().slice(0, 10), "2026-12-14")
assert.equal(inspectionRefreshStampText(newest), "Inspection data last refreshed December 14, 2026")
assert.equal(inspectionRefreshStampText(null), null)
assert.equal(newestStoredInspectionDate([]), null)
assertNoDashes("refresh stamp", inspectionRefreshStampText(newest) ?? "")

const now = new Date("2026-12-23T16:00:00.000Z")
const weekRows = [
  { slug: "a1", name: "Alpha", inspection_grade: "A", inspection_date: "12/22/2026", inspection_score: 4, is_published: true },
  { slug: "a2", name: "Bravo", inspection_grade: "A", inspection_date: "12/21/2026", inspection_score: 7, is_published: true },
  { slug: "a3", name: "Charlie", inspection_grade: "A", inspection_date: "12/20/2026", inspection_score: 2, is_published: true },
  { slug: "a4", name: "Delta", inspection_grade: "A", inspection_date: "12/19/2026", inspection_score: 9, is_published: true },
  { slug: "a5", name: "Echo", inspection_grade: "A", inspection_date: "12/18/2026", inspection_score: 11, is_published: true },
  { slug: "old", name: "Older", inspection_grade: "A", inspection_date: "11/1/2026", inspection_score: 3, is_published: true },
  { slug: "b1", name: "Not A", inspection_grade: "B", inspection_date: "12/22/2026", inspection_score: 16, is_published: true },
]
const week = selectNewlyGradedA(weekRows, now)
assert.equal(week.mode, "this-week")
assert.equal(week.heading, "Newly graded A this week")
assert.equal(week.listings.length, 5)
assert.equal(week.listings[0].slug, "a1")
assert.equal(week.listings[0].inspectionDateLabel, "December 22, 2026")
assert.equal(week.listings.some((row) => row.slug === "old"), false)
assert.equal(week.listings.some((row) => row.slug === "b1"), false)

const fallback = selectNewlyGradedA(
  [
    { slug: "r1", name: "Recent One", inspection_grade: "A", inspection_date: "12/10/2026", inspection_score: 5, is_published: true },
    { slug: "r2", name: "Recent Two", inspection_grade: "A", inspection_date: "12/8/2026", inspection_score: 6, is_published: true },
    { slug: "week1", name: "This Week", inspection_grade: "A", inspection_date: "12/22/2026", inspection_score: 4, is_published: true },
  ],
  now
)
assert.equal(fallback.mode, "recent")
assert.equal(fallback.heading, "Most recent Grade A inspections")
assert.match(fallback.note, /Fewer than 5/)
assert.equal(fallback.listings[0].inspectionDateLabel, "December 22, 2026")
assert.equal(fallback.listings[1].inspectionDateLabel, "December 10, 2026")

const weekHtml = renderToStaticMarkup(<NewlyGradedAList selection={week} />)
assert.match(weekHtml, /Newly graded A this week/)
assert.match(weekHtml, /December 22, 2026/)
assert.match(weekHtml, /href="\/restaurants\/a1"/)
assertNoDashes("newly graded html", weekHtml)

assert.equal(scoreBandForPoints(0), "A")
assert.equal(scoreBandForPoints(13), "A")
assert.equal(scoreBandForPoints(14), "B")
assert.equal(scoreBandForPoints(27), "B")
assert.equal(scoreBandForPoints(28), "C")
assert.equal(scoreBandForPoints(null), null)
assert.match(explainInspectionScore(12), /Grade A range/)
assert.match(explainInspectionScore(12), /0 to 13 points = Grade A/)
assert.match(explainInspectionScore(20), /14 to 27 points = Grade B/)
assert.match(explainInspectionScore(30), /28 or more points = Grade C/)
assert.match(explainInspectionScore(8), new RegExp(SCORE_RANGE_NOTE))
assert.equal(SCORE_RANGE_A, "0 to 13 points = Grade A")
assert.equal(SCORE_RANGE_B, "14 to 27 points = Grade B")
assert.equal(SCORE_RANGE_C, "28 or more points = Grade C")

const lookup = presentGradeLookupResult({
  slug: "java-girl",
  name: "Java Girl",
  neighborhood: "Upper East Side",
  borough: "Manhattan",
  address: "348 E 66th St",
  inspection_grade: "A",
  inspection_score: 5,
  inspection_date: "8/4/2026",
  is_published: true,
})
assert.ok(lookup)
assert.equal(lookup.officialGrade, "A")
assert.equal(lookup.score, 5)
assert.equal(lookup.inspectionDateLabel, "August 4, 2026")
assert.equal(lookup.listingPath, "/restaurants/java-girl")
assert.match(lookup.scoreExplanation, /Grade A range/)
assert.equal(presentGradeLookupResult({ slug: "x", name: "X", is_published: false }), null)

function assertAnswerBeforeRefreshStamp(label: string, source: string, answerNeedle: string) {
  const h1At = source.indexOf("<h1")
  const h1Close = source.indexOf("</h1>", h1At)
  assert.ok(h1At >= 0 && h1Close > h1At, `${label} has an h1`)
  const afterH1 = source.slice(h1Close + "</h1>".length)
  assert.equal(
    afterH1.trimStart().startsWith("<InspectionRefreshStamp"),
    false,
    `${label} does not open with the refresh stamp`,
  )
  const answerAt = source.indexOf(answerNeedle, h1Close)
  const stampAt = source.indexOf("<InspectionRefreshStamp", h1Close)
  assert.ok(answerAt > h1Close, `${label} keeps the direct-answer block after the h1`)
  assert.ok(stampAt > answerAt, `${label} places InspectionRefreshStamp after the direct-answer block`)
}

const listingPage = read("../app/restaurants/[slug]/page.tsx")
const dietPage = read("../app/healthy-restaurants/[diet-type]/page.tsx")
const neighborhoodPage = read("../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx")
const boroughPage = read("../app/nyc/[borough]/healthy-restaurants/page.tsx")
const gradeAHub = read("../components/grade-a-hub.tsx")
const dataPage = read("../app/data/page.tsx")
const comparePage = read("../app/nyc/compare/page.tsx")
const lookupPage = read("../app/nyc/grade-lookup/page.tsx")
const manhattanGuide = read("../app/guides/nyc-health-grades-explained/page.tsx")
const breakfastGuide = read("../app/guides/healthy-breakfast-nyc/page.tsx")
const stampComponent = read("../components/inspection-refresh-stamp.tsx")
assert.match(listingPage, /<OwnerPartnerPricing path=\{`\/restaurants\/\$\{restaurant\.slug\}`\}/)
assert.match(listingPage, /claimed=\{Boolean\(restaurant\.isVerified\)\}/)
assert.match(listingPage, /<ClaimedFeaturedPanel/)
assert.match(listingPage, /claimed=\{Boolean\(restaurant\.isVerified\)\}/)
assert.match(listingPage, /restaurant\.isVerified \? null :/)
assert.match(listingPage, /partnerStatus=\{partnerStatus\}/)
assert.match(neighborhoodPage, /<OwnerPartnerPricing path=\{hubPath\}/)
assert.match(dietPage, /<InspectionRefreshStamp path=\{`\/healthy-restaurants\/\$\{tag\}`\}/)
assert.match(neighborhoodPage, /<InspectionRefreshStamp path=\{hubPath\}/)
assert.match(boroughPage, /<InspectionRefreshStamp path=\{`\/nyc\/\$\{boroughSlug\}\/healthy-restaurants`\}/)
assert.match(gradeAHub, /<InspectionRefreshStamp path=\{pathFor\(\{ \.\.\.scope, page: scope\.page \}\)\}/)
assert.match(dataPage, /<InspectionRefreshStamp path="\/data"/)
assert.match(lookupPage, /<InspectionRefreshStamp path=\{GRADE_LOOKUP_PATH\}/)
assert.match(stampComponent, /inspectionRefreshAllowedOnPath\(path\)/)
assert.equal(inspectionRefreshAllowedOnPath("/nyc/manhattan/healthy-restaurants"), false)
assert.equal(inspectionRefreshAllowedOnPath("/healthy-restaurants/vegan"), true)
assert.equal(inspectionRefreshAllowedOnPath("/nyc/brooklyn/williamsburg/healthy-restaurants"), true)
assertAnswerBeforeRefreshStamp("diet hub", dietPage, '<p className="dek mt-4"')
assertAnswerBeforeRefreshStamp("neighborhood hub", neighborhoodPage, "<HubRecord")
assertAnswerBeforeRefreshStamp("neighborhood hub capsule", neighborhoodPage, "{capsule}")
assertAnswerBeforeRefreshStamp("non-frozen borough hub", boroughPage, "<HubRecord")
assertAnswerBeforeRefreshStamp("grade A hub", gradeAHub, "<HubRecord")
assertAnswerBeforeRefreshStamp("data page", dataPage, "{hero.subhead}")
assertAnswerBeforeRefreshStamp("grade lookup", lookupPage, '<p className="dek mt-4">')
assert.match(dataPage, /<NewlyGradedASection/)
assert.match(dataPage, /href="\/nyc\/grade-lookup"/)
assert.match(comparePage, /href="\/nyc\/grade-lookup"/)
assert.match(lookupPage, /Get weekly newly graded A restaurants in NYC/)
assert.match(lookupPage, /SCORE_RANGE_LINES/)
assert.equal(manhattanGuide.includes("OwnerPartnerPricing"), false)
assert.equal(manhattanGuide.includes("InspectionRefreshStamp"), false)
assert.equal(breakfastGuide.includes("OwnerPartnerPricing"), false)
assert.equal(breakfastGuide.includes("NewlyGradedASection"), false)

const frozenListingSources = [
  listingPage,
]
for (const source of frozenListingSources) {
  assert.match(source, /OwnerPartnerPricing/)
}

const changed = [
  "../lib/owner-conversion.ts",
  "../lib/inspection-refresh.ts",
  "../lib/newly-graded-a.ts",
  "../lib/newly-graded-a-query.ts",
  "../lib/grade-lookup.ts",
  "../lib/grade-lookup-query.ts",
  "../components/owner-partner-pricing.tsx",
  "../components/claimed-featured-panel.tsx",
  "../components/inspection-refresh-stamp.tsx",
  "../components/newly-graded-a.tsx",
  "../app/nyc/grade-lookup/page.tsx",
]
for (const file of changed) {
  assertNoDashes(file, read(file))
}

console.log("alex finn upgrade tests passed")
