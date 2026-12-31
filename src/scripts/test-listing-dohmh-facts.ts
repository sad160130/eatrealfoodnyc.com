import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import InspectionGlanceBlock from "../components/inspection-glance"
import { buildInspectionGlance, latestInspectionType, latestViolationLines } from "../lib/inspection-glance"
import {
  firstInspectionYear,
  listingDohmhFactSentence,
  listingDohmhFactsAllowed,
} from "../lib/listing-dohmh-facts"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import { listingNamesAgree } from "../lib/listing-camis-lookup"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

function assertNoDashes(label: string, value: string) {
  assert.equal(value.includes(EM), false, label)
  assert.equal(value.includes(EN), false, label)
}

const frozen = CTR_TEST_PATHS.filter((path) => path.startsWith("/restaurants/")).map((path) => path.slice("/restaurants/".length))
assert.equal(frozen.length, 9)
for (const slug of frozen) {
  assert.equal(listingDohmhFactsAllowed(slug), false, slug)
}
assert.equal(listingDohmhFactsAllowed("51st-bakery-cafe"), true)
assert.equal(listingDohmhFactsAllowed("456-new-shanghai"), true)
assert.equal(listingDohmhFactsAllowed("1803-nyc"), true)

const longOfficial = "Establishment is not free of harborage or conditions conducive to rodents, insects or other pests. Additional official wording that continues past the old 240 character snapshot cap so the listing can keep the city description intact rather than cutting the sentence with an ellipsis after a short preview of the violation text from NYC DOHMH."
assert.ok(longOfficial.length > 240)
const full = latestViolationLines([
  {
    inspection_date: "2026-11-01T00:00:00.000",
    inspection_type: "Cycle Inspection / Initial Inspection",
    record_date: "2026-12-30T00:00:00.000",
    violation_code: "08A",
    critical_flag: "Not Critical",
    violation_description: longOfficial,
  },
], { fullText: true })
assert.equal(full.lines[0].summary, longOfficial)
assert.equal(full.recordDate, "2026-12-30")
assert.equal(
  latestInspectionType([
    { inspection_date: "2026-11-01T00:00:00.000", inspection_type: "Cycle Inspection / Initial Inspection" },
    { inspection_date: "2025-01-01T00:00:00.000", inspection_type: "Cycle Inspection / Re-inspection" },
  ]),
  "Cycle Inspection / Initial Inspection"
)

assert.equal(firstInspectionYear([
  { dateIso: "2026-11-01", score: 9, letter: "A", gradePending: false, violations: 1 },
  { dateIso: "2023-04-02", score: 12, letter: "A", gradePending: false, violations: 2 },
]), 2023)

const sentence = listingDohmhFactSentence({
  name: "51st Bakery Cafe",
  camis: "50000000",
  statusLabel: "Grade A",
  gradeDateLabel: "January 8, 2026",
  inspectionDateLabel: "Jan 8, 2026",
  inspectionType: "Cycle Inspection / Re-inspection",
  score: 12,
  inspectionCount: 4,
  sinceYear: 2022,
  violationCount: 3,
  dataAsOf: "December 30, 2026",
  notYetGraded: false,
})
assert.match(sentence, /Grade A as of January 8, 2026/)
assert.match(sentence, /Cycle Inspection \/ Re-inspection/)
assert.match(sentence, /4 inspections on record since 2022/)
assert.match(sentence, /Data as of December 30, 2026/)
assert.doesNotMatch(sentence, /best|safe|clean|taste|delicious/i)
assertNoDashes("fact sentence", sentence)

const ungraded = listingDohmhFactSentence({
  name: "1803 NYC",
  camis: "50111111",
  statusLabel: "Not yet graded",
  gradeDateLabel: null,
  inspectionDateLabel: null,
  inspectionType: null,
  score: null,
  inspectionCount: null,
  sinceYear: null,
  violationCount: null,
  dataAsOf: "December 30, 2026",
  notYetGraded: true,
})
assert.match(ungraded, /not yet graded/)
assert.match(ungraded, /Data as of December 30, 2026/)
assertNoDashes("ungraded sentence", ungraded)

const glance = buildInspectionGlance({
  grade: "B",
  score: 22,
  inspectionDate: "11/15/2025",
  visits: [
    { dateIso: "2025-11-15", score: 22, letter: "B", gradePending: false, violations: 1 },
    { dateIso: "2023-04-02", score: 12, letter: "A", gradePending: false, violations: 2 },
  ],
  inspectionCount: 2,
})
const html = renderToStaticMarkup(
  React.createElement(InspectionGlanceBlock, {
    glance,
    name: "Sample Kitchen",
    camis: "50000001",
    violationLines: full.lines,
    recordDate: "2026-12-30",
    enriched: true,
    inspectionType: "Cycle Inspection / Initial Inspection",
    gradeDateLabel: "November 15, 2025",
    factSentence: sentence,
    dataAsOf: "December 30, 2026",
  })
)
assert.match(html, /Grade date/)
assert.match(html, /Inspection type/)
assert.match(html, /Cycle Inspection \/ Initial Inspection/)
assert.match(html, /08A/)
assert.match(html, /Data as of December 30, 2026/)
assert.doesNotMatch(html, /<script/)

const frozenHtml = renderToStaticMarkup(
  React.createElement(InspectionGlanceBlock, {
    glance,
    name: "Astro",
    camis: "40373113",
    violationLines: [],
    recordDate: "2026-12-08",
  })
)
assert.doesNotMatch(frozenHtml, /Grade date/)
assert.doesNotMatch(frozenHtml, /Inspection type/)
assert.doesNotMatch(frozenHtml, /Data as of/)

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const series = readFileSync(new URL("../lib/inspection-series.ts", import.meta.url), "utf8")
assert.match(page, /listingDohmhFactsAllowed/)
assert.match(page, /enriched=\{dohmhFacts\}/)
assert.match(page, /ClosureNotice/)
assert.match(page, /loadInspectionSeries\(resolvedCamis, restaurant.slug\)/)
assert.match(page, /loadInspectionSeries\(metaCamis, restaurant.slug\)/)
assert.match(series, /listingDohmhFactsAllowed/)
assert.match(series, /loadFullSeries/)
assert.equal(listingNamesAgree("51st Bakery & Cafe", "51ST BAKERY & CAFE"), true)
assert.equal(listingNamesAgree("1803 NYC", "1803 NYC / BON COURAGE"), true)
assert.equal(listingNamesAgree("456 New Shanghai", "456 NEW SHANGHAI RESTAURANT"), true)
assert.equal(listingNamesAgree("Chelsea Juice", "LA BIANCA PIZZERIA"), false)
assert.equal(listingNamesAgree("abcV", "ABC COCINA / ABC V"), true)
const lookup = readFileSync(new URL("../lib/listing-camis-lookup.ts", import.meta.url), "utf8")
assert.match(lookup, /listingDohmhFactsAllowed/)
assert.match(page, /resolveListingCamis/)
assert.match(page, /shortenRevalidate/)
assert.match(page, /cityFileRead=\{Boolean\(series\)\}/)
assert.match(series, /FULL_ROW_LIMIT = 5000/)
assert.doesNotMatch(series, /generateStaticParams/)

console.log("listing DOHMH facts tests passed")
