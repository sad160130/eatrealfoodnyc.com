import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import DeraInspectionHistory from "../components/dera-inspection-history"
import JacksonHeightsSouthAsian from "../components/jackson-heights-south-asian"
import {
  DERA_ANSWER,
  DERA_INSPECTIONS,
  DERA_LISTING_CAMIS,
  DERA_LISTING_SLUG,
  DERA_SHORT_CAPTION,
  isDeraInspectionListing,
} from "../data/dera-inspection-history"
import { DERA_CAMIS } from "../data/pakistani-restaurants-nyc"
import {
  JACKSON_HEIGHTS_CITY_ANSWER,
  jacksonHeightsDirectoryNote,
  jacksonHeightsFaqs,
  southAsianListings,
} from "../data/jackson-heights-south-asian"
import { cityRecordsScreenedPhrase } from "../lib/site-stats"
import { HOW_WE_MAKE_MONEY, NOT_AFFILIATED_LINE, REFRESH_SCHEDULE } from "../lib/refresh-schedule"
import { wordCount } from "../lib/hub-record"
import { extractJsonLd, validateJsonLd } from "../lib/validate-jsonld"
import { snketPerson } from "../lib/founders"

assert.equal(DERA_LISTING_CAMIS, DERA_CAMIS)
assert.equal(isDeraInspectionListing({ slug: DERA_LISTING_SLUG, inspection_camis: DERA_LISTING_CAMIS }), true)
assert.equal(isDeraInspectionListing({ slug: DERA_LISTING_SLUG, inspection_camis: "00000000" }), false)
assert.equal(isDeraInspectionListing({ slug: "other", inspection_camis: DERA_LISTING_CAMIS }), false)
assert.ok(wordCount(DERA_ANSWER) <= 40, `Dera answer is ${wordCount(DERA_ANSWER)} words`)
assert.equal(DERA_INSPECTIONS.length, 4)
assert.equal(DERA_INSPECTIONS[2].date, "2026-02-20")
assert.equal(DERA_INSPECTIONS[2].score, 14)
assert.equal(DERA_INSPECTIONS[3].codes, "10F, 02G")

const hidden = renderToStaticMarkup(
  <DeraInspectionHistory slug={DERA_LISTING_SLUG} camis="1" restaurantName="Dera Restaurant" inspectionDate="2026-08-05" />
)
assert.equal(hidden, "")

const html = renderToStaticMarkup(
  <DeraInspectionHistory
    slug={DERA_LISTING_SLUG}
    camis={DERA_LISTING_CAMIS}
    restaurantName="Dera Restaurant"
    inspectionDate="2026-08-05"
  />
)
assert.match(html, /Dera(?:'|&#x27;)s NYC inspection history: how it got its Grade A/)
assert.match(html, /2024-02-05/)
assert.match(html, /Cycle initial/)
assert.match(html, /Codes: 06A, 10F, 08A, 06D, 06E, 04L/)
assert.match(html, /2026-08-05/)
assert.match(html, /Grade A means 0–13 points/)
assert.match(html, /href="\/guides\/nyc-health-grades-explained"/)
assert.match(html, /href="\/nyc\/queens\/jackson-heights\/healthy-restaurants"/)
assert.match(html, /href="\/healthy-restaurants\/halal"/)
assert.match(html, /href="\/data\/nyc-restaurant-score-13-cliff"/)
assert.match(html, /Our Short walkthrough of Dera(?:'|&#x27;)s inspection record/)
assert.equal((html.match(/application\/ld\+json/g) ?? []).length, 1)
assert.equal((html.match(/<iframe/g) ?? []).length, 0)
const video = extractJsonLd(html).find((node) => node["@type"] === "VideoObject")
assert.ok(video)
assert.equal(video.uploadDate, "2026-12-01")
assert.equal(video.contentUrl, "https://www.youtube.com/shorts/Yx-dcjJIjrQ")
assert.equal(video.embedUrl, "https://www.youtube-nocookie.com/embed/Yx-dcjJIjrQ")
assert.equal(typeof video.name, "string")
assert.equal(typeof video.description, "string")
assert.ok(video.thumbnailUrl)
assert.deepEqual(validateJsonLd([video], ["VideoObject"]), [])

const hub = renderToStaticMarkup(
  <JacksonHeightsSouthAsian
    restaurants={[
      { name: "Dera Restaurant", slug: DERA_LISTING_SLUG, type: "Pakistani restaurant" },
      { name: "Other Kitchen", slug: "other-kitchen", type: "Indian restaurant" },
      { name: "Bagel Shop", slug: "bagel-shop", type: "Bagel shop" },
    ]}
    published={38}
    graded={31}
    gradeA={26}
  />
)
assert.match(hub, /Jackson Heights(?:'|&#x27;) South Asian restaurants: inspection grades/)
assert.match(hub, /257 of 305/)
assert.match(hub, /Bangladeshi 7 of 11/)
assert.match(hub, /38 published listings, 26 of 31 graded listings hold Grade A/)
assert.match(hub, /href="\/restaurants\/dera-restaurant-jackson"/)
assert.match(hub, /href="\/restaurants\/other-kitchen"/)
assert.doesNotMatch(hub, /bagel-shop/)
assert.doesNotMatch(hub, /FAQPage/)
assert.equal((hub.match(/application\/ld\+json/g) ?? []).length, 1)
assert.match(JACKSON_HEIGHTS_CITY_ANSWER, /city inspection file/)
assert.match(jacksonHeightsDirectoryNote(38, 31, 26), /352/)
assert.match(jacksonHeightsDirectoryNote(38, 31, 26), /305/)
const faqs = jacksonHeightsFaqs({ graded: 31, gradeA: 26 })
assert.equal(faqs.length, 2)
assert.match(faqs[0].answer, /score of 12/)
assert.match(faqs[1].answer, /26 of 31 graded listings hold Grade A/)
assert.deepEqual(
  southAsianListings([
    { name: "A", slug: "a", type: "Cafe" },
    { name: "Spice", slug: "spice", type: "Bangladeshi restaurant" },
  ]).map((row) => row.slug),
  [DERA_LISTING_SLUG, "spice"]
)

const neighborhood = readFileSync("src/app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx", "utf8")
assert.equal((neighborhood.match(/<FAQSection/g) ?? []).length, 1)
assert.match(neighborhood, /jacksonHeightsFaqs/)
assert.doesNotMatch(neighborhood, /FAQSchema/)

const about = readFileSync("src/app/about/page.tsx", "utf8")
assert.match(about, /Snket Desai and Rohan Kadam read every message/)
assert.doesNotMatch(about, /Rohan reads every message/)
assert.doesNotMatch(about, /the only NYC restaurant directory/)
assert.match(about, /NOT_AFFILIATED_LINE/)
assert.match(about, /cityRecordsScreenedPhrase/)

const team = readFileSync("src/app/about/team/page.tsx", "utf8")
assert.match(team, /snketPerson/)
assert.match(team, /https:\/\/github\.com\/sad160130/)
assert.match(team, /https:\/\/www\.youtube\.com\/@EatRealFoodNYC/)
assert.match(team, /Also known as Sanket Desai/)
const person = snketPerson()
assert.equal(person.alternateName, "Sanket Desai")
assert.equal("foundingDate" in person, false)

const ourData = readFileSync("src/app/about/our-data/page.tsx", "utf8")
assert.equal((ourData.match(/<FAQSchema/g) ?? []).length, 1)
assert.match(ourData, /HOW_WE_MAKE_MONEY/)
assert.match(ourData, /Last full refresh/)
assert.match(ourData, /REFRESH_SCHEDULE/)
assert.equal(HOW_WE_MAKE_MONEY.question, "How does Eat Real Food NYC make money?")
assert.match(HOW_WE_MAKE_MONEY.answer, /Payment never changes/)
assert.equal(NOT_AFFILIATED_LINE, "Not affiliated with Eat Real (eatreal.org) or Eat Real Halal.")
assert.deepEqual(REFRESH_SCHEDULE.map((row) => row.item), [
  "Inspection grades",
  "Directory listings",
  "Ratings",
  "Dietary tags",
  "Owner and diner corrections",
])
assert.match(REFRESH_SCHEDULE[0].cadence, /7:00 AM ET/)
assert.match(REFRESH_SCHEDULE[4].cadence, /48 hours to 7 days/)
assert.doesNotMatch(ourData, /points: "90"/)

assert.equal(cityRecordsScreenedPhrase(8836, 2212), "8,836 city records screened / 2,212 published")
for (const file of [
  "src/app/about/page.tsx",
  "src/app/page.tsx",
  "src/components/about-this-data.tsx",
  "src/app/data/page.tsx",
]) {
  const source = readFileSync(file, "utf8")
  assert.doesNotMatch(source, /restaurant rows tracked|restaurant rows are tracked/, file)
  assert.match(source, /cityRecordsScreenedPhrase/, file)
}

console.log("wave 1 p10 and brand tests passed")
