import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import EvidenceFigure from "../components/evidence-figure"
import { buildEvidenceImageObject, formatCaptureDate } from "../lib/evidence-figure"
import { getPillarVideo, pillarVideoAsShort, PILLAR_VIDEOS, type PillarVideoEntry } from "../config/pillar-videos"
import { buildYoutubeShortVideoObject } from "../lib/youtube-shorts"
import { buildArticleSchema, buildHubItemList } from "../lib/schema"
import { extractJsonLd, validateJsonLd } from "../lib/validate-jsonld"
import { gradeACapsule, wordCount } from "../lib/answer-capsule"
import {
  buildOfficeCateringData,
  buildProteinGuideData,
  isProteinForward,
  type ClusterGuideRow,
} from "../lib/cluster-guides"
import { getGuideBySlug } from "../config/guides"
import { guideContentDate } from "../lib/content-date"

const DATASET = "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"

// EvidenceFigure: figure data-evidence, lazy image, caption with source and capture date, ImageObject.
{
  assert.equal(formatCaptureDate("2026-12-15"), "December 15, 2026")
  assert.throws(() => formatCaptureDate("12/15/2026"))
  const data = {
    src: "/evidence/nyc-open-data-dohmh-inspection-dataset-2026-12-15.webp",
    alt: "NYC Open Data dataset page",
    caption: "Our screenshot of the NYC Open Data dataset page.",
    sourceUrl: DATASET,
    capturedOn: "2026-12-15",
  }
  const html = renderToStaticMarkup(<EvidenceFigure {...data} width={1440} height={813} />)
  assert.ok(html.includes("<figure data-evidence"), html)
  assert.ok(html.includes('loading="lazy"'), "image is lazy")
  assert.ok(html.includes('width="1440"') && html.includes('height="813"'), "image has width and height")
  assert.ok(html.includes("Our screenshot of the NYC Open Data dataset page. Source:"), "caption lead keeps one period")
  assert.ok(html.includes(`href="${DATASET}"`), "caption links the source")
  assert.ok(html.includes("December 15, 2026"), "caption shows the capture date")
  assert.ok(!html.includes("\u2014"), "no em dash")

  const nodes = extractJsonLd(html)
  const image = nodes.find((node) => node["@type"] === "ImageObject")
  assert.ok(image, "ImageObject is emitted")
  assert.equal(image!.contentUrl, "https://www.eatrealfoodnyc.com/evidence/nyc-open-data-dohmh-inspection-dataset-2026-12-15.webp")
  assert.equal(image!.creditText, "Eat Real Food NYC")
  assert.equal(image!.caption, `Our screenshot of the NYC Open Data dataset page. Source: ${DATASET}. Captured December 15, 2026.`)
  assert.deepEqual(buildEvidenceImageObject(data), image)
}

// Pillar video: nothing without an id; all six VideoObject fields with one.
{
  assert.equal(getPillarVideo("/healthy-restaurants"), null, "placeholder has no video id yet")
  assert.ok(PILLAR_VIDEOS.some((entry) => entry.pagePath === "/healthy-restaurants" && entry.videoId === null))
  assert.equal(getPillarVideo("/not-declared"), null)

  const declared: PillarVideoEntry = {
    pagePath: "/healthy-restaurants",
    videoId: "abcdEFGH123",
    name: "How to read an NYC restaurant grade before you order",
    description: "A short walk through the letter grade card in a restaurant window.",
    uploadDate: "2026-12-20",
    durationSec: 48,
  }
  const entry = getPillarVideo("/healthy-restaurants", [declared])
  assert.ok(entry)
  const video = buildYoutubeShortVideoObject(pillarVideoAsShort(entry!), "https://www.eatrealfoodnyc.com/healthy-restaurants", {
    description: entry!.description,
  }) as Record<string, unknown>
  for (const field of ["name", "description", "thumbnailUrl", "uploadDate", "embedUrl", "duration"]) {
    assert.ok(video[field], `VideoObject has ${field}`)
  }
  assert.equal(video.duration, "PT48S")
  const issues = validateJsonLd([{ "@context": "https://schema.org", ...video } as never], ["VideoObject"])
  assert.deepEqual(issues.filter((issue) => issue.level === "error"), [])
  assert.throws(() => getPillarVideo("/healthy-restaurants", [{ ...declared, uploadDate: null }]))
}

// Cluster guide data rules.
function row(overrides: Partial<ClusterGuideRow>): ClusterGuideRow {
  return {
    name: "Test Kitchen",
    slug: "test-kitchen",
    type: "Restaurant",
    borough: "Manhattan",
    neighborhood: "Midtown",
    rating: 4.5,
    reviews: 100,
    dietary_tags: null,
    inspection_grade: "A",
    inspection_date: "2026-10-01",
    inspection_score: 9,
    inspection_camis: null,
    latest_inspection_date: null,
    latest_inspection_score: null,
    ...overrides,
  }
}

{
  assert.equal(isProteinForward({ type: "Steak house", dietary_tags: null }), true)
  assert.equal(isProteinForward({ type: "Poke bar", dietary_tags: null }), true)
  assert.equal(isProteinForward({ type: "Fried chicken takeaway", dietary_tags: null }), false)
  assert.equal(isProteinForward({ type: "Chicken wings restaurant", dietary_tags: null }), false)
  assert.equal(isProteinForward({ type: "Salad shop", dietary_tags: "keto" }), true)
  assert.equal(isProteinForward({ type: "Salad shop", dietary_tags: "vegan|gluten-free" }), false)

  const rows = [
    row({ slug: "steak-a", name: "Steak A", type: "Steak house", rating: 4.8 }),
    row({ slug: "sea-b", name: "Sea B", type: "Seafood restaurant", borough: "Brooklyn", neighborhood: "Downtown Brooklyn", rating: 4.6 }),
    row({ slug: "grade-b", name: "Grade B Grill", type: "Grill", inspection_grade: "B", inspection_score: 20 }),
    row({ slug: "pending", name: "Pending Poke", type: "Poke bar", latest_inspection_date: "11/20/2026", latest_inspection_score: 30 }),
    row({ slug: "salad", name: "Salad C", type: "Salad shop", dietary_tags: "vegan", rating: 4.9 }),
  ]
  const protein = buildProteinGuideData(rows)
  assert.equal(protein.total, 2, "only current Grade A protein-forward rows count")
  assert.deepEqual(protein.top.map((listing) => listing.slug), ["steak-a", "sea-b"])
  assert.equal(protein.boroughs.find((group) => group.borough === "Manhattan")!.total, 1)
  assert.equal(protein.top[0].inspectedOn, "October 1, 2026")

  const office = buildOfficeCateringData(rows)
  const midtown = office.districts.find((district) => district.neighborhood === "Midtown")!
  assert.deepEqual(midtown.shown.map((listing) => listing.slug), ["salad", "steak-a"], "Grade B and pending rows are left out")
  assert.equal(midtown.dietCounts.find((entry) => entry.tag === "vegan")!.count, 1)
  assert.equal(office.districts.find((district) => district.neighborhood === "Downtown Brooklyn")!.total, 1)

  const itemList = buildHubItemList({
    name: "Grade A protein-forward restaurants in NYC",
    description: "test",
    siteUrl: "https://www.eatrealfoodnyc.com",
    restaurants: protein.top.map((listing) => ({ name: listing.name, slug: listing.slug, rating: listing.rating, reviews: listing.reviews })),
  })
  assert.equal(itemList["@type"], "ItemList")
  assert.equal(itemList.numberOfItems, 2)
  assert.deepEqual(validateJsonLd([itemList as never], ["ItemList"]).filter((issue) => issue.level === "error"), [])
}

// Neighborhood hub capsule.
{
  const capsule = gradeACapsule({
    neighborhood: "Flatiron District",
    listings: [
      { name: "Steak A", inspectedOn: "October 1, 2026" },
      { name: "Sea B", inspectedOn: "September 2, 2026" },
      { name: "Salad C", inspectedOn: "August 3, 2026" },
    ],
    graded: 60,
    gradeA: 52,
    dataAsOf: "December 14, 2026",
  })!
  const words = wordCount(capsule)
  assert.ok(words >= 40 && words <= 60, `${words}: ${capsule}`)
}

// Article schema on the new and edited guides: author is the team page, dates come from config.
for (const slug of ["high-protein-meals-nyc", "healthy-office-catering-nyc", "best-healthy-neighborhoods-nyc"]) {
  const guide = getGuideBySlug(slug)!
  assert.ok(guide, slug)
  assert.ok(guide.metaTitle.length <= 60, `${slug} title ${guide.metaTitle}`)
  assert.ok(!guide.title.includes("\u2014") && !guide.description.includes("\u2014"), `${slug} has no em dash`)
  const article = { "@context": "https://schema.org", ...buildArticleSchema({
    title: guide.title,
    slug: guide.slug,
    description: guide.description,
    publishedDate: guide.publishedDate,
    dateModified: guideContentDate(guide),
  }) }
  assert.equal(article.datePublished, guide.publishedDate)
  assert.equal(article.dateModified, guide.updatedDate ?? guide.publishedDate, `${slug} dateModified is the content date, not the build clock`)
  for (const author of article.author) assert.equal(author.url, "https://www.eatrealfoodnyc.com/about/team")
  assert.deepEqual(validateJsonLd([article as never], ["Article"]).filter((issue) => issue.level === "error"), [])
}

// The new guide pages emit Article, ItemList and FAQ JSON-LD, and the pillar links them.
for (const file of ["src/app/guides/high-protein-meals-nyc/page.tsx", "src/app/guides/healthy-office-catering-nyc/page.tsx"]) {
  const source = readFileSync(file, "utf8")
  assert.ok(source.includes("buildArticleSchema("), file)
  assert.ok(source.includes("buildHubItemList("), file)
  assert.ok(source.includes("<FAQSchema"), file)
  assert.ok(source.includes("<EvidenceFigure"), file)
  assert.ok(!source.includes("\u2014"), `${file} has no em dash`)
}
const office = readFileSync("src/app/guides/healthy-office-catering-nyc/page.tsx", "utf8")
assert.ok(office.includes('href="/catering"') && office.includes('href="/partner-with-us"'))
const pillar = readFileSync("src/app/healthy-restaurants/page.tsx", "utf8")
assert.ok(pillar.includes('href="/guides/high-protein-meals-nyc"'))

console.log("cluster guide tests passed")
