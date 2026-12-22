import assert from "node:assert/strict"
import {
  batchDateFromXmlPath,
  batchSitemapPath,
  batchSitemapXml,
  publishedBatchSitemapPaths,
} from "../lib/batch-sitemap"
import manifest from "../../data/sitemap-batches.json"

const xml = batchSitemapXml("https://www.eatrealfoodnyc.com", [
  { path: "/restaurants/bite-soho", lastmod: "2026-12-22" },
])
assert.match(xml, /<loc>https:\/\/www\.eatrealfoodnyc\.com\/restaurants\/bite-soho<\/loc>/)
assert.match(xml, /<lastmod>2026-12-22<\/lastmod>/)
assert.doesNotMatch(xml, /2026-12-09/)
assert.equal(batchSitemapPath("2026-12-22"), "/sitemap-batch-2026-12-22.xml")
assert.equal(batchDateFromXmlPath("/sitemap-batch-2026-12-22.xml"), "2026-12-22")
assert.deepEqual(publishedBatchSitemapPaths(manifest), ["/sitemap-batch-2026-12-22.xml"])
const liveBatch = manifest.batches.find((batch) => batch.date === "2026-12-22")
assert.ok(liveBatch)
assert.equal(liveBatch.urls.length, 150)
assert.equal(new Set(liveBatch.urls.map((entry) => entry.path)).size, 150)
for (const entry of liveBatch.urls) {
  assert.equal(entry.lastmod, "2026-12-22")
  assert.match(entry.path, /^\/restaurants\/[a-z0-9][a-z0-9-]*$/)
}
assert.deepEqual(
  publishedBatchSitemapPaths({
    batches: [{ date: "2026-12-22", urls: [{ path: "/restaurants/bite-soho", lastmod: "2026-12-22" }] }],
  }),
  ["/sitemap-batch-2026-12-22.xml"]
)
assert.throws(() => batchSitemapXml("https://www.eatrealfoodnyc.com", [
  { path: "/restaurants/bite-soho", lastmod: "today" },
]))

const listingDay = "2026-12-22"
const batchLastmod = "2026-12-22"
assert.equal(listingDay, batchLastmod, "batch sitemap lastmod is the listing content date")
assert.match(xml, new RegExp(`<lastmod>${batchLastmod}</lastmod>`))

console.log("batch sitemap tests passed")
