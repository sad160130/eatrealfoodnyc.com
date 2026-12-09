import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { getGuideBySlug } from "../config/guides"
import { pageMeta } from "../lib/page-meta"
import {
  CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION,
  CLEAN_EATING_MANHATTAN_GUIDE_TITLE,
  DESCRIPTION_MAX,
  TITLE_MAX,
} from "../lib/seo-titles"

const SLUG = "how-to-choose-clean-eating-restaurants-manhattan"
const guide = getGuideBySlug(SLUG)
assert.ok(guide)
assert.equal(guide.publishedDate, "2026-12-02")
assert.equal(guide.updatedDate, "2026-12-02")
assert.equal(guide.title, "How to Choose a Clean-Eating Restaurant in Manhattan: Guide + Verified Grade A Reviews (2026)")
assert.equal(CLEAN_EATING_MANHATTAN_GUIDE_TITLE.length, 59)
assert.ok(CLEAN_EATING_MANHATTAN_GUIDE_TITLE.length <= TITLE_MAX)
assert.ok(CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION.startsWith("How to judge a Manhattan clean-eating restaurant"))
assert.ok(CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION.length <= DESCRIPTION_MAX, String(CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION.length))

const meta = pageMeta({
  path: `/guides/${SLUG}`,
  title: CLEAN_EATING_MANHATTAN_GUIDE_TITLE,
  description: CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION,
  type: "article",
  brand: false,
})
assert.equal(meta.alternates?.canonical, "https://www.eatrealfoodnyc.com/guides/how-to-choose-clean-eating-restaurants-manhattan")
assert.equal(meta.title && typeof meta.title === "object" && "absolute" in meta.title ? meta.title.absolute : "", CLEAN_EATING_MANHATTAN_GUIDE_TITLE)

const page = readFileSync(`src/app/guides/${SLUG}/page.tsx`, "utf8")
const body = readFileSync("src/components/clean-eating-manhattan-guide.tsx", "utf8")
assert.match(page, /datePublished: guide\.publishedDate/)
assert.match(page, /dateModified: guideContentDate\(guide\)/)
assert.match(page, /Updated December 2, 2026/)
assert.match(page, /record date December 1, 2026/)
assert.match(page, /"max-snippet": -1/)
assert.match(page, /"max-image-preview": "large"/)
assert.doesNotMatch(page, /guideAuthors\(/)
assert.doesNotMatch(page, /FAQPage/)
assert.doesNotMatch(page, /"@type": "Person"/)
assert.doesNotMatch(page, /By Snket/)
assert.match(page, /"@type": "Article"/)
assert.match(page, /"@type": "WebPage"/)
assert.match(page, /"@type": "BreadcrumbList"/)
assert.match(page, /ORGANIZATION_SCHEMA/)
assert.match(page, /How to choose a clean-eating restaurant in Manhattan/)
for (const href of [
  "#what-clean-eating-means",
  "#manhattan-by-the-numbers",
  "#seven-features",
  "#grade-comparison",
  "#how-to-choose",
  "#eight-verified-grade-a-options",
  "#reviews",
  "#decision-table",
  "#trade-offs",
  "#next-step",
  "#sources",
]) {
  assert.ok(page.includes(href), href)
}

assert.match(body, /Not Ideal For/)
assert.match(body, /A · 7/)
assert.match(body, /Nov 12, 2025/)
assert.match(body, /Jun 30, 2026/)
assert.doesNotMatch(body, /50016891/)
assert.doesNotMatch(body, /FAQPage/)
assert.doesNotMatch(body, /Partner/)
assert.doesNotMatch(body, /Book a/)
for (const href of [
  "/restaurants/dirt-candy",
  "/restaurants/beyond-sushi-midtown-mn",
  "/restaurants/senza-gluten-by-jemiko-100-gluten-free-restaurant",
  "/restaurants/power-bowls",
  "/restaurants/shukette",
  "/restaurants/westville-chelsea",
  "/restaurants/green-mandala-kips",
  "/restaurants/lure-fishbar",
  "/nyc/manhattan/grade-a-restaurants",
  "/guides/how-a-dietitian-reads-nyc-restaurant-grades",
]) {
  assert.ok(body.includes(href), href)
}
assert.ok(body.includes("786"))
assert.ok(body.includes("Grade Pending"))
assert.ok(body.includes("the lower the score, the better"))

const index = readFileSync("src/app/sitemap.ts", "utf8")
assert.match(index, /GUIDES\.map/)
const guides = readFileSync("src/app/guides/page.tsx", "utf8")
assert.match(guides, /GUIDES/)

console.log("clean-eating manhattan guide tests passed")
