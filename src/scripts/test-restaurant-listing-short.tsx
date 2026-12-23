import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import RestaurantListingShort from "../components/restaurant-listing-short"
import YoutubeShortEmbed from "../components/youtube-short-embed"
import {
  MOTTLEY_KITCHEN_LISTING_SHORT_TRANSCRIPT,
  WILD_LISTING_SHORT_TRANSCRIPT,
  buildRestaurantListingShortVideoObject,
  getRestaurantListingShort,
  listRestaurantListingShorts,
} from "../data/restaurant-listing-shorts"
import { CTR_TEST_PATHS, isCtrTestPath } from "../lib/page-freshness"
import { extractJsonLd, validateJsonLd, validateVisibleHtml } from "../lib/validate-jsonld"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

const expected = [
  {
    slug: "wild",
    videoId: "spSpP7NHcDU",
    duration: "PT42S",
    name: "How to Read an NYC Inspection Record: Grade, Score and Date",
    description:
      "How to read an NYC inspection record using Wild in the West Village: letter grade, score (0 to 13 points earns Grade A) and inspection date.",
    transcript: WILD_LISTING_SHORT_TRANSCRIPT,
    path: "/restaurants/wild",
  },
  {
    slug: "mottley-kitchen",
    videoId: "DZDGuqcs7ck",
    duration: "PT32S",
    name: "Mottley Kitchen Grade History: From Grade C to Grade A in Mott Haven",
    description:
      "Mottley Kitchen in Mott Haven moved from score 47 Grade C on September 2, 2025 to score 12 Official NYC DOHMH grade: A on November 28, 2025.",
    transcript: MOTTLEY_KITCHEN_LISTING_SHORT_TRANSCRIPT,
    path: "/restaurants/mottley-kitchen",
  },
] as const

assert.equal(listRestaurantListingShorts().length, 2)
assert.equal(getRestaurantListingShort("annapurna-bhavan"), null)
assert.equal(getRestaurantListingShort("bloom-cafe"), null)
assert.equal(
  WILD_LISTING_SHORT_TRANSCRIPT,
  "A lower score is better on an NYC inspection card. Here is how to read it. This is Wild, West Village. Official NYC DOHMH grade: A. Score: 9. In NYC, 0 to 13 points earns a Grade A. Fewer points is better. Inspected September 10, 2026. Records change, so check the date. Eat Real Food NYC lists 1,525 Grade A listings across 2,362 published listings. Which NYC grade topic next? Comment below. Search Eat Real Food NYC."
)
assert.equal(
  MOTTLEY_KITCHEN_LISTING_SHORT_TRANSCRIPT,
  "One Mott Haven cafe. Two inspection dates. Two different letters. The first record is September 2, 2025. The score was 47, with Grade C. Then, November 28, 2025: score 12. Official NYC DOHMH grade: A. In NYC, fewer points is better. Zero to 13 points earns Grade A. Which restaurant's grade history should we look at next? Tell us in the comments. Eat Real Food NYC. Search Eat Real Food NYC."
)

for (const row of expected) {
  const short = getRestaurantListingShort(row.slug)
  assert.ok(short, row.slug)
  assert.equal(short.videoId, row.videoId)
  assert.equal(short.watchUrl, `https://www.youtube.com/shorts/${row.videoId}`)
  assert.equal(short.embedUrl, `https://www.youtube-nocookie.com/embed/${row.videoId}`)
  assert.equal(short.thumbnailUrl, `https://i.ytimg.com/vi/${row.videoId}/hqdefault.jpg`)
  assert.equal(short.name, row.name)
  assert.equal(short.description, row.description)
  assert.equal(short.uploadDate, "2026-12-23T23:00:00Z")
  assert.equal(short.duration, row.duration)
  assert.equal(short.path, row.path)
  assert.equal(short.transcript, row.transcript)
  assert.equal(isCtrTestPath(short.path), false, short.path)

  for (const value of [short.name, short.description, short.transcript, short.path]) {
    assert.equal(value.includes(EM), false)
    assert.equal(value.includes(EN), false)
  }

  const pageUrl = `https://www.eatrealfoodnyc.com${short.path}`
  const schema = buildRestaurantListingShortVideoObject(short, pageUrl)
  assert.equal(schema["@type"], "VideoObject")
  assert.equal(schema.name, short.name)
  assert.equal(schema.description, short.description)
  assert.equal(schema.thumbnailUrl, short.thumbnailUrl)
  assert.equal(schema.uploadDate, "2026-12-23T23:00:00Z")
  assert.equal(schema.duration, short.duration)
  assert.equal(schema.embedUrl, short.embedUrl)
  assert.equal(schema.contentUrl, short.watchUrl)
  assert.equal(schema.transcript, short.transcript)
  assert.equal(schema.publisher["@type"], "Organization")
  assert.equal(schema.publisher.name, "Eat Real Food NYC")
  assert.deepEqual(validateJsonLd([schema], ["VideoObject"]), [])

  const html = renderToStaticMarkup(<RestaurantListingShort slug={row.slug} embedded />)
  assert.match(html, new RegExp(`data-video-id="${row.videoId}"`))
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
  assert.ok(visible.includes(row.transcript), row.slug)
  assert.deepEqual(
    validateVisibleHtml(html, [
      short.name,
      row.transcript,
      `i.ytimg.com/vi/${row.videoId}/hqdefault.jpg`,
    ]),
    []
  )
  const nodes = extractJsonLd(html)
  assert.equal(nodes.length, 1)
  assert.equal(nodes[0]["@type"], "VideoObject")
  assert.equal(nodes[0].transcript, short.transcript)
  assert.deepEqual(validateJsonLd(nodes, ["VideoObject"]), [])

  const viaEmbed = renderToStaticMarkup(
    <YoutubeShortEmbed slug={row.slug} restaurantName={row.slug} inspectionDate="2026-09-10" />
  )
  assert.match(viaEmbed, new RegExp(`data-video-id="${row.videoId}"`))
  assert.match(viaEmbed, /Video transcript/)
  assert.equal(viaEmbed.includes("A grade is a sanitary score, not a taste score."), false)
}

assert.equal(renderToStaticMarkup(<RestaurantListingShort slug="annapurna-bhavan" />), "")
assert.equal(
  renderToStaticMarkup(
    <YoutubeShortEmbed slug="annapurna-bhavan" restaurantName="Annapurna Bhavan" inspectionDate="2026-01-01" />
  ),
  ""
)
assert.equal(
  renderToStaticMarkup(
    <YoutubeShortEmbed slug="akino" restaurantName="Akino" inspectionDate="2026-01-01" />
  ),
  ""
)

const frozenRestaurantSlugs = CTR_TEST_PATHS.filter((path) => path.startsWith("/restaurants/")).map(
  (path) => path.slice("/restaurants/".length)
)
for (const slug of frozenRestaurantSlugs) {
  assert.equal(getRestaurantListingShort(slug), null, slug)
  assert.equal(renderToStaticMarkup(<RestaurantListingShort slug={slug} />), "", slug)
}

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(page, /<YoutubeShortEmbed/)
assert.equal(page.includes("RestaurantListingShort"), false)
assert.equal(page.includes("spSpP7NHcDU"), false)
assert.equal(page.includes("DZDGuqcs7ck"), false)

const frozenFiles = [
  "../app/restaurants/[slug]/page.tsx",
  "../app/guides/nyc-health-grades-explained/page.tsx",
  "../app/guides/healthy-breakfast-nyc/page.tsx",
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
]
for (const file of frozenFiles) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(source.includes("RestaurantListingShort"), false, file)
  assert.equal(source.includes("spSpP7NHcDU"), false, file)
  assert.equal(source.includes("DZDGuqcs7ck"), false, file)
}

const embed = readFileSync(new URL("../components/youtube-short-embed.tsx", import.meta.url), "utf8")
assert.match(embed, /getRestaurantListingShort/)
assert.match(embed, /RestaurantListingShort/)

const changed = [
  "../data/restaurant-listing-shorts.ts",
  "../components/restaurant-listing-short.tsx",
  "../components/youtube-short-embed.tsx",
]
for (const file of changed) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(source.includes(EM), false, file)
  assert.equal(source.includes(EN), false, file)
}

console.log("restaurant listing Short tests passed")
