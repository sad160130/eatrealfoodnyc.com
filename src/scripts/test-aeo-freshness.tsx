import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import GradeExplainerVideo, { GRADE_EXPLAINER_CAPTION } from "../components/grade-explainer-video"
import { HubRecord } from "../components/hub-record"
import { getGuideBySlug } from "../config/guides"
import {
  GRADE_EXPLAINER_VIDEO_DESCRIPTION,
  GRADE_EXPLAINER_VIDEO_TITLE,
  buildYoutubeLongformVideoObject,
  gradeExplainerVideo,
} from "../data/youtube-longform"
import {
  neighborhoodGradeAContentUpdatedIso,
  neighborhoodGradeALastMod,
  neighborhoodGradeAPageUpdated,
} from "../lib/grade-a-freshness"
import { isoDay } from "../lib/hub-record"
import { formatLongDate, parseInspectionDate } from "../lib/inspection-dates"
import { extractJsonLd, validateJsonLd } from "../lib/validate-jsonld"

const williamsburg = neighborhoodGradeAPageUpdated(
  [
    { inspection_date: "10/23/2026", updated_at: "2026-11-28T12:00:00.000Z" },
    { inspection_date: "10/5/2026" },
  ],
  "Brooklyn",
  "Williamsburg",
)
assert.equal(neighborhoodGradeAContentUpdatedIso("Brooklyn", "Williamsburg"), "2026-11-30")
assert.ok(williamsburg)
assert.equal(isoDay(williamsburg), "2026-11-30")
assert.equal(formatLongDate(williamsburg), "November 30, 2026")

const newerListing = neighborhoodGradeAPageUpdated(
  [{ inspection_date: "12/15/2026" }],
  "Brooklyn",
  "Williamsburg",
)
assert.ok(newerListing)
assert.equal(isoDay(newerListing), "2026-12-15", "a later rendered inspection wins over the editorial date")

const contentOnly = neighborhoodGradeAPageUpdated([], "Brooklyn", "Williamsburg")
assert.ok(contentOnly)
assert.equal(isoDay(contentOnly), "2026-11-30")

const brighton = neighborhoodGradeAPageUpdated(
  [
    { inspection_date: "10/19/2026", updated_at: "2026-11-28T00:00:00.000Z" },
    { inspection_date: "3/31/2026" },
    { inspection_date: "1/12/2026" },
  ],
  "Staten Island",
  "New Brighton",
)
assert.equal(neighborhoodGradeAContentUpdatedIso("Staten Island", "New Brighton"), null)
assert.ok(brighton)
assert.equal(isoDay(brighton), "2026-10-19")
assert.equal(formatLongDate(brighton), "October 19, 2026")
assert.equal(neighborhoodGradeAPageUpdated([], "Staten Island", "New Brighton"), null)

const sameAgain = neighborhoodGradeAPageUpdated(
  [{ inspection_date: "10/23/2026" }],
  "Brooklyn",
  "Williamsburg",
)
assert.equal(isoDay(sameAgain!), isoDay(williamsburg), "the same listings and copy keep the same day")

const sitemapDay = neighborhoodGradeALastMod("Brooklyn", "Williamsburg", [
  parseInspectionDate("10/23/2026") ?? undefined,
])
assert.equal(sitemapDay ? isoDay(sitemapDay) : null, "2026-11-30")
const brightonSitemap = neighborhoodGradeALastMod("Staten Island", "New Brighton", [
  parseInspectionDate("10/19/2026") ?? undefined,
])
assert.equal(brightonSitemap ? isoDay(brightonSitemap) : null, "2026-10-19")

const freshness = readFileSync(new URL("../lib/grade-a-freshness.ts", import.meta.url), "utf8")
assert.doesNotMatch(freshness, /new Date\(/)
assert.match(freshness, /2026-11-30/)

const hub = renderToStaticMarkup(
  <HubRecord
    place="Williamsburg"
    urlPath="/nyc/brooklyn/williamsburg/grade-a-restaurants"
    total={36}
    gradeA={36}
    updated={parseInspectionDate("10/23/2026")}
    pageUpdated={williamsburg}
    mode="grade-a"
  />
)
assert.match(hub, /Updated November 30, 2026\./)
assert.match(hub, /newest inspection date or record edit among these listings is October 23, 2026/)
assert.match(hub, /"dateModified":"2026-11-30"/)
assert.match(hub, /nyc\/brooklyn\/williamsburg\/grade-a-restaurants/)

const unchanged = renderToStaticMarkup(
  <HubRecord
    place="New Brighton"
    urlPath="/nyc/staten-island/new-brighton/grade-a-restaurants"
    total={5}
    gradeA={5}
    updated={brighton}
    pageUpdated={brighton}
    mode="grade-a"
  />
)
assert.match(unchanged, /Updated October 19, 2026\./)
assert.match(unchanged, /"dateModified":"2026-10-19"/)

const hubSource = readFileSync(new URL("../components/grade-a-hub.tsx", import.meta.url), "utf8")
assert.match(hubSource, /neighborhoodGradeAPageUpdated\(dated, scope\.boroughName, scope\.neighborhoodName\)/)
assert.match(hubSource, /pageUpdated=\{pageUpdated\}/)
const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /neighborhoodGradeALastMod\(row\.borough, row\.neighborhood, listingDates\)/)

const video = gradeExplainerVideo
assert.ok(video)
assert.equal(video.videoId, "ceuusMAHfCY")
assert.equal(video.title, GRADE_EXPLAINER_VIDEO_TITLE)
assert.equal(video.title, "What NYC Restaurant Grades A, B and C Mean")
assert.equal(video.description, GRADE_EXPLAINER_VIDEO_DESCRIPTION)
assert.equal(video.uploadDate, "2026-12-02")
assert.equal(video.duration, "PT10M28S")
assert.equal(video.durationSec, 628)
assert.equal(video.watchUrl, "https://www.youtube.com/watch?v=ceuusMAHfCY")
assert.equal(video.embedUrl, "https://www.youtube-nocookie.com/embed/ceuusMAHfCY")
assert.deepEqual(video && buildYoutubeLongformVideoObject(video).thumbnailUrl, [
  "https://i.ytimg.com/vi/ceuusMAHfCY/maxresdefault.jpg",
  "https://i.ytimg.com/vi/ceuusMAHfCY/hqdefault.jpg",
])

const schema = buildYoutubeLongformVideoObject(video)
assert.equal(schema["@type"], "VideoObject")
assert.equal(schema.name, "What NYC Restaurant Grades A, B and C Mean")
assert.equal(schema.uploadDate, "2026-12-02")
assert.equal(schema.duration, "PT10M28S")
assert.equal(schema.contentUrl, "https://www.youtube.com/watch?v=ceuusMAHfCY")
assert.equal(schema.embedUrl, "https://www.youtube-nocookie.com/embed/ceuusMAHfCY")
assert.deepEqual(validateJsonLd([schema], ["VideoObject"]), [])

const embed = renderToStaticMarkup(<GradeExplainerVideo />)
assert.match(embed, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/ceuusMAHfCY"/)
assert.match(embed, /title="What NYC Restaurant Grades A, B and C Mean"/)
assert.match(embed, /loading="lazy"/)
assert.match(embed, /aspect-\[16\/9\]/)
assert.match(embed, new RegExp(GRADE_EXPLAINER_CAPTION.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
assert.match(embed, /AI-assisted narration/)
assert.match(embed, /43nn-pn8j/)
assert.match(embed, /November 26/)
assert.match(embed, /November 30, 2026/)
assert.equal((embed.match(/<iframe/g) ?? []).length, 1)
assert.doesNotMatch(embed, /youtube-shorts|viewCount|likeCount/)
const nodes = extractJsonLd(embed)
assert.equal(nodes.length, 1)
assert.equal(nodes[0]["@type"], "VideoObject")
assert.equal(nodes[0].duration, "PT10M28S")
assert.deepEqual(validateJsonLd(nodes, ["VideoObject"]), [])

const component = readFileSync(new URL("../components/grade-explainer-video.tsx", import.meta.url), "utf8")
assert.doesNotMatch(component, /"use client"/)
assert.doesNotMatch(component, /new Date\(/)

const guide = getGuideBySlug("nyc-health-grades-explained")
assert.equal(guide?.updatedDate, "2026-12-02")
assert.equal(formatLongDate(parseInspectionDate(guide?.updatedDate ?? "")!), "December 2, 2026")
const page = readFileSync(new URL("../app/guides/nyc-health-grades-explained/page.tsx", import.meta.url), "utf8")
assert.match(page, /dateModified: guide\.updatedDate \?\? guide\.publishedDate/)
assert.match(page, /Updated \$\{revisedLabel\}/)
assert.match(page, /<GradeExplainerVideo \/>/)
assert.doesNotMatch(page, /"use client"/)
const glanceAt = page.indexOf('id="grades-at-a-glance"')
const videoAt = page.indexOf("<GradeExplainerVideo")
const scoringAt = page.indexOf('id="how-scoring-works"')
assert.ok(glanceAt !== -1 && glanceAt < videoAt && videoAt < scoringAt, "video sits after the summary")
assert.match(readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8"), /guide\.updatedDate \?\? guide\.publishedDate/)

console.log("aeo freshness tests passed")
