import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import NeighborhoodGradeAShort from "../components/neighborhood-grade-a-short"
import {
  ASTORIA_GRADE_A_SHORT_TRANSCRIPT,
  CHELSEA_GRADE_A_SHORT_TRANSCRIPT,
  EAST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT,
  SOHO_GRADE_A_SHORT_TRANSCRIPT,
  UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
  UPPER_WEST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
  WEST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT,
  WILLIAMSBURG_GRADE_A_SHORT_TRANSCRIPT,
  buildNeighborhoodGradeAShortVideoObject,
  getNeighborhoodGradeAShort,
  listNeighborhoodGradeAShorts,
} from "../data/neighborhood-grade-a-shorts"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import { extractJsonLd, validateJsonLd, validateVisibleHtml } from "../lib/validate-jsonld"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

const short = getNeighborhoodGradeAShort("manhattan", "upper-east-side")
assert.ok(short)
assert.equal(short.videoId, "iWaTA5CWfEk")
assert.equal(short.watchUrl, "https://www.youtube.com/shorts/iWaTA5CWfEk")
assert.equal(short.embedUrl, "https://www.youtube-nocookie.com/embed/iWaTA5CWfEk")
assert.equal(short.thumbnailUrl, "https://i.ytimg.com/vi/iWaTA5CWfEk/hqdefault.jpg")
assert.equal(short.name, "Upper East Side Grade A Picks: 3 NYC Inspection Records")
assert.equal(
  short.description,
  "Up Thai, Daniel and Chamoun's Way hold an Official NYC DOHMH grade: A on the Upper East Side, data as of December 23, 2026."
)
assert.equal(short.uploadDate, "2026-12-23T21:10:00Z")
assert.equal(short.duration, "PT35S")
assert.equal(short.path, "/nyc/manhattan/upper-east-side/grade-a-restaurants")
assert.equal(short.transcript, UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT)
assert.equal(
  UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
  "Looking for Grade A restaurants on the Upper East Side? Here are three. Up Thai. Grade A, score 4, inspected March 24, 2026. Daniel. Grade A, score 5, inspected May 6, 2025. Chamoun's Way. Grade A, score 11, inspected November 17, 2026. Lower scores are better. Zero to 13 points earns Grade A. The page lists 29. Open the listing and check the grade, score and date yourself. Search Eat Real Food NYC."
)

const batch2 = [
  {
    boroughSlug: "manhattan",
    neighborhoodSlug: "west-village",
    videoId: "QB7R9jWU55g",
    duration: "PT38S",
    name: "West Village Grade A Spotlight: Jeju Noodle Bar and Wild NYC Inspection Records",
    description:
      "Jeju Noodle Bar and Wild hold an Official NYC DOHMH grade: A in the West Village. See scores, inspection dates and published Grade A restaurants in West Village.",
    transcript: WEST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/manhattan/west-village/grade-a-restaurants",
  },
  {
    boroughSlug: "manhattan",
    neighborhoodSlug: "chelsea",
    videoId: "dbkP5X6B1yE",
    duration: "PT26S",
    name: "Chelsea Grade A Spotlight: Shukette and Buddakan NYC Inspection Records",
    description:
      "Shukette and Buddakan hold an Official NYC DOHMH grade: A in Chelsea. See scores, inspection dates and published Grade A restaurants in Chelsea.",
    transcript: CHELSEA_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/manhattan/chelsea/grade-a-restaurants",
  },
  {
    boroughSlug: "manhattan",
    neighborhoodSlug: "soho",
    videoId: "IKGln4pfraY",
    duration: "PT32S",
    name: "SoHo Grade A Spotlight: Balthazar and Rubirosa NYC Inspection Records",
    description:
      "Balthazar and Rubirosa hold an Official NYC DOHMH grade: A in SoHo. See scores, inspection dates and published Grade A restaurants in SoHo.",
    transcript: SOHO_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/manhattan/soho/grade-a-restaurants",
  },
  {
    boroughSlug: "brooklyn",
    neighborhoodSlug: "williamsburg",
    videoId: "izTqXV9ThJ8",
    duration: "PT37S",
    name: "Williamsburg Grade A Spotlight: Cafe Mogador, Sunday in Brooklyn, Hole In The Wall",
    description:
      "Cafe Mogador, Sunday in Brooklyn and Hole In The Wall hold an Official NYC DOHMH grade: A in Williamsburg. See scores, inspection dates and published Grade A restaurants in Williamsburg.",
    transcript: WILLIAMSBURG_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/brooklyn/williamsburg/grade-a-restaurants",
  },
  {
    boroughSlug: "queens",
    neighborhoodSlug: "astoria",
    videoId: "2Wteea4Hzio",
    duration: "PT31S",
    name: "Astoria Grade A Spotlight: Taverna Kyclades and Martha's Country Bakery",
    description:
      "Taverna Kyclades Astoria and Martha's Country Bakery hold an Official NYC DOHMH grade: A in Astoria. See scores, inspection dates and published Grade A restaurants in Astoria.",
    transcript: ASTORIA_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/queens/astoria/grade-a-restaurants",
  },
  {
    boroughSlug: "manhattan",
    neighborhoodSlug: "upper-west-side",
    videoId: "IImsTjaENFM",
    duration: "PT36S",
    name: "Upper West Side Grade A Spotlight: Carmine's and Jacob's Pickles NYC Inspection Records",
    description:
      "Carmine's and Jacob's Pickles hold an Official NYC DOHMH grade: A on the Upper West Side. See scores, inspection dates and published Grade A restaurants on the Upper West Side.",
    transcript: UPPER_WEST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/manhattan/upper-west-side/grade-a-restaurants",
  },
  {
    boroughSlug: "manhattan",
    neighborhoodSlug: "east-village",
    videoId: "I4LHLWP0QeQ",
    duration: "PT34S",
    name: "East Village Grade A Spotlight: Katz's Delicatessen and Veselka NYC Inspection Records",
    description:
      "Katz's Delicatessen and Veselka hold an Official NYC DOHMH grade: A in the East Village. See scores, inspection dates and published Grade A restaurants in the East Village.",
    transcript: EAST_VILLAGE_GRADE_A_SHORT_TRANSCRIPT,
    path: "/nyc/manhattan/east-village/grade-a-restaurants",
  },
] as const

assert.equal(listNeighborhoodGradeAShorts().length, 8)
assert.equal(getNeighborhoodGradeAShort("manhattan", "midtown"), null)

for (const expected of batch2) {
  const mapped = getNeighborhoodGradeAShort(expected.boroughSlug, expected.neighborhoodSlug)
  assert.ok(mapped, expected.path)
  assert.equal(mapped.videoId, expected.videoId)
  assert.equal(mapped.watchUrl, `https://www.youtube.com/shorts/${expected.videoId}`)
  assert.equal(mapped.embedUrl, `https://www.youtube-nocookie.com/embed/${expected.videoId}`)
  assert.equal(mapped.thumbnailUrl, `https://i.ytimg.com/vi/${expected.videoId}/hqdefault.jpg`)
  assert.equal(mapped.name, expected.name)
  assert.equal(mapped.description, expected.description)
  assert.equal(mapped.uploadDate, "2026-12-23T23:00:00Z")
  assert.equal(mapped.duration, expected.duration)
  assert.equal(mapped.path, expected.path)
  assert.equal(mapped.transcript, expected.transcript)

  for (const value of [mapped.name, mapped.description, mapped.transcript, mapped.path]) {
    assert.equal(value.includes(EM), false)
    assert.equal(value.includes(EN), false)
  }

  const pageUrl = `https://www.eatrealfoodnyc.com${mapped.path}`
  const mappedSchema = buildNeighborhoodGradeAShortVideoObject(mapped, pageUrl)
  assert.equal(mappedSchema["@type"], "VideoObject")
  assert.equal(mappedSchema.name, mapped.name)
  assert.equal(mappedSchema.description, mapped.description)
  assert.equal(mappedSchema.thumbnailUrl, mapped.thumbnailUrl)
  assert.equal(mappedSchema.uploadDate, "2026-12-23T23:00:00Z")
  assert.equal(mappedSchema.duration, mapped.duration)
  assert.equal(mappedSchema.embedUrl, mapped.embedUrl)
  assert.equal(mappedSchema.contentUrl, mapped.watchUrl)
  assert.equal(mappedSchema.transcript, mapped.transcript)
  assert.deepEqual(validateJsonLd([mappedSchema], ["VideoObject"]), [])

  const mappedHtml = renderToStaticMarkup(
    <NeighborhoodGradeAShort
      boroughSlug={expected.boroughSlug}
      neighborhoodSlug={expected.neighborhoodSlug}
    />
  )
  assert.match(mappedHtml, new RegExp(`data-video-id="${expected.videoId}"`))
  assert.match(mappedHtml, /max-w-\[340px\]/)
  assert.match(mappedHtml, /<details/)
  assert.match(mappedHtml, /Video transcript/)
  assert.equal(mappedHtml.includes("<iframe"), false)
  assert.equal(mappedHtml.includes(EM), false)
  assert.equal(mappedHtml.includes(EN), false)
  const mappedVisible = mappedHtml
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
  assert.ok(mappedVisible.includes(expected.transcript), expected.path)
  const mappedNodes = extractJsonLd(mappedHtml)
  assert.equal(mappedNodes.length, 1)
  assert.equal(mappedNodes[0]["@type"], "VideoObject")
  assert.equal(mappedNodes[0].transcript, mapped.transcript)
  assert.deepEqual(validateJsonLd(mappedNodes, ["VideoObject"]), [])
}

for (const value of [
  short.name,
  short.description,
  short.transcript,
  short.path,
]) {
  assert.equal(value.includes(EM), false)
  assert.equal(value.includes(EN), false)
}

const pageUrl = "https://www.eatrealfoodnyc.com/nyc/manhattan/upper-east-side/grade-a-restaurants"
const schema = buildNeighborhoodGradeAShortVideoObject(short, pageUrl)
assert.equal(schema["@type"], "VideoObject")
assert.equal(schema.name, short.name)
assert.equal(schema.description, short.description)
assert.equal(schema.thumbnailUrl, short.thumbnailUrl)
assert.equal(schema.uploadDate, "2026-12-23T21:10:00Z")
assert.equal(schema.duration, "PT35S")
assert.equal(schema.embedUrl, short.embedUrl)
assert.equal(schema.transcript, short.transcript)
assert.equal(schema.publisher["@type"], "Organization")
assert.equal(schema.publisher.name, "Eat Real Food NYC")
assert.equal(schema.publisher.url, "https://www.eatrealfoodnyc.com")
assert.deepEqual(validateJsonLd([schema], ["VideoObject"]), [])

const html = renderToStaticMarkup(
  <NeighborhoodGradeAShort boroughSlug="manhattan" neighborhoodSlug="upper-east-side" />
)
assert.match(html, /data-video-id="iWaTA5CWfEk"/)
assert.match(html, /max-w-\[340px\]/)
assert.match(html, /<details/)
assert.match(html, /Video transcript/)
assert.equal(html.includes("<iframe"), false)
assert.equal(html.includes(EM), false)
assert.equal(html.includes(EN), false)
const visible = html
  .replace(/<script[\s\S]*?<\/script>/g, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&#x27;/g, "'")
  .replace(/&amp;/g, "&")
  .replace(/\s+/g, " ")
assert.ok(visible.includes(UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT))
assert.deepEqual(
  validateVisibleHtml(html, [
    short.name,
    UPPER_EAST_SIDE_GRADE_A_SHORT_TRANSCRIPT,
    "i.ytimg.com/vi/iWaTA5CWfEk/hqdefault.jpg",
  ]),
  []
)
const nodes = extractJsonLd(html)
assert.equal(nodes.length, 1)
assert.equal(nodes[0]["@type"], "VideoObject")
assert.equal(nodes[0].transcript, short.transcript)
assert.deepEqual(validateJsonLd(nodes, ["VideoObject"]), [])

assert.equal(
  renderToStaticMarkup(
    <NeighborhoodGradeAShort boroughSlug="manhattan" neighborhoodSlug="midtown" />
  ),
  ""
)

const hub = readFileSync(new URL("../components/grade-a-hub.tsx", import.meta.url), "utf8")
const ues = readFileSync(new URL("../components/upper-east-side-grade-a.tsx", import.meta.url), "utf8")
assert.match(hub, /NeighborhoodGradeAShort/)
assert.match(hub, /neighborhoodSlug="upper-east-side"/)
assert.match(hub, /boroughSlug=\{boroughToSlug\(scope\.boroughName\)\}/)
assert.match(hub, /neighborhoodSlug=\{neighborhoodToSlug\(scope\.neighborhoodName\)\}/)
assert.match(ues, /\{afterIntro\}/)
const introAt = ues.indexOf("DOHMH New York City Restaurant Inspection Results")
const afterIntroAt = ues.indexOf("{afterIntro}")
const tableAt = ues.indexOf("Upper East Side Grade A comparison")
assert.ok(introAt !== -1 && afterIntroAt > introAt, "Short follows the Upper East Side answer")
assert.ok(tableAt > afterIntroAt, "Short sits before the comparison table")
const faqAt = hub.indexOf("<FAQSection")
const shortAt = hub.indexOf("<NeighborhoodGradeAShort")
assert.ok(faqAt > shortAt, "Short sits before the FAQ")

const frozenFiles = [
  "../app/restaurants/[slug]/page.tsx",
  "../app/guides/nyc-health-grades-explained/page.tsx",
  "../app/guides/healthy-breakfast-nyc/page.tsx",
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
]
const batch2Ids = batch2.map((row) => row.videoId)
for (const file of frozenFiles) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(source.includes("NeighborhoodGradeAShort"), false, file)
  assert.equal(source.includes("iWaTA5CWfEk"), false, file)
  for (const videoId of batch2Ids) {
    assert.equal(source.includes(videoId), false, `${file} ${videoId}`)
  }
}
for (const path of CTR_TEST_PATHS) {
  assert.equal(path.includes("upper-east-side/grade-a"), false, path)
  assert.equal(path.includes("/grade-a-restaurants"), false, path)
}

const changed = [
  "../data/neighborhood-grade-a-shorts.ts",
  "../components/neighborhood-grade-a-short.tsx",
  "../components/grade-a-hub.tsx",
  "../components/upper-east-side-grade-a.tsx",
  "../lib/validate-jsonld.ts",
]
for (const file of changed) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(source.includes(EM), false, file)
  assert.equal(source.includes(EN), false, file)
}

console.log("neighborhood Grade A Short tests passed")
