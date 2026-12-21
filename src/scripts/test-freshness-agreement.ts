import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { getGuideBySlug, GUIDES } from "../config/guides"
import { calendarDay, freshnessAgrees, guideContentDate, laterDay } from "../lib/content-date"
import { comboPageStamp, freshnessMismatches, pageFreshnessDate } from "../lib/page-freshness"
import { hubStamp, isoDay } from "../lib/hub-record"
import { latestStamp, listingStamp } from "../lib/listing-stamp"
import { articleSchema as bagelArticle } from "../data/best-bagels-nyc"
import { articleSchema as flushingArticle } from "../data/best-restaurants-flushing"
import { articleSchema as ethiopianArticle } from "../data/ethiopian-restaurants-nyc"
import { articleSchema as gradeAArticle } from "../data/grade-a-restaurants-by-borough-nyc"
import { articleSchema as italianArticle } from "../data/best-italian-restaurants-nyc"
import { articleSchema as pakistaniArticle } from "../data/pakistani-restaurants-nyc"
import { articleSchema as peruvianArticle } from "../data/peruvian-restaurants-nyc"
import { articleSchema as pizzaArticle } from "../data/best-pizza-restaurants-nyc"
import { articleSchema as polishArticle } from "../data/polish-restaurants-nyc"
import { articleSchema as turkishArticle } from "../data/turkish-restaurants-nyc"

const SITE = "https://www.eatrealfoodnyc.com"
const root = new URL("..", import.meta.url).pathname

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(path)
  }
  return out
}

const schemaDate: Record<string, string> = {
  "best-bagels-nyc": bagelArticle(SITE).dateModified,
  "best-restaurants-flushing": flushingArticle(SITE).dateModified,
  "ethiopian-restaurants-nyc": ethiopianArticle(SITE).dateModified,
  "grade-a-restaurants-by-borough-nyc": gradeAArticle(SITE).dateModified,
  "best-italian-restaurants-nyc": italianArticle(SITE).dateModified,
  "pakistani-restaurants-nyc": pakistaniArticle(SITE).dateModified,
  "peruvian-restaurants-nyc": peruvianArticle(SITE).dateModified,
  "best-pizza-restaurants-nyc": pizzaArticle(SITE).dateModified,
  "polish-restaurants-nyc": polishArticle(SITE).dateModified,
  "turkish-restaurants-nyc": turkishArticle(SITE).dateModified,
}

for (const guide of GUIDES) {
  const day = guideContentDate(guide)
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/, guide.slug)
  const page = read(`../app/guides/${guide.slug}/page.tsx`)
  assert.match(page, /guideContentDate\(guide\)/, `${guide.slug} JSON-LD does not read guideContentDate`)
  assert.doesNotMatch(page, /dateModified:\s*guide\.publishedDate\b/, guide.slug)
  assert.doesNotMatch(page, /dateModified:\s*siteStats\.dataAsOf/, guide.slug)
  assert.doesNotMatch(page, /dateModified:\s*new Date\(/, guide.slug)
  const fromModule = schemaDate[guide.slug]
  if (fromModule) {
    assert.equal(fromModule, day, `${guide.slug} article dateModified ${fromModule} != sitemap ${day}`)
    assert.equal(freshnessAgrees(day, fromModule), true, guide.slug)
  }
}

assert.equal(guideContentDate(getGuideBySlug("kosher-dining-nyc-guide")!), "2026-12-02")
assert.equal(guideContentDate(getGuideBySlug("nyc-restaurant-inspection-process")!), "2026-12-04")
assert.equal(guideContentDate(getGuideBySlug("grade-a-restaurants-by-borough-nyc")!), "2026-12-02")
assert.equal(gradeAArticle(SITE).dateModified, "2026-12-02")
assert.equal(gradeAArticle(SITE).datePublished, "2026-11-24")

const sitemap = read("../app/sitemap.ts")
assert.match(sitemap, /guideContentDate\(guide\)/)
assert.doesNotMatch(sitemap, /guide\.updatedDate \?\? guide\.publishedDate/)
assert.match(sitemap, /closureLastMod/)
assert.doesNotMatch(sitemap, /isClosureBoroughPath\(path\) \? closureLastMod : undefined/)

const neighborhood = read("../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx")
assert.match(neighborhood, /updated=\{listingUpdated\}/)
assert.match(neighborhood, /pageUpdated=\{pageUpdated\}/)
assert.match(neighborhood, /pageFreshnessDate\(hubPath, listingUpdated\)/)
assert.doesNotMatch(neighborhood, /updated=\{snapshot\.latestInspectionAt\}/)

const combo = read("../app/nyc/[borough]/[neighborhood]/page.tsx")
assert.match(combo, /updated=\{comboPageStamp\(restaurantRows\)\}/)
assert.doesNotMatch(combo, /updated=\{hubStamp\(restaurants\)\}/)
assert.match(sitemap, /latest\(combo\.dates\)/)
assert.match(sitemap, /pageFreshnessDate\(path, latest\(hood\.dates\)\)/)

const upperEastSide = [
  { inspection_date: "11/17/2026", updated_at: "2026-12-02T00:00:00.000Z" },
  { inspection_date: "10/02/2026", updated_at: "2026-12-02T00:00:00.000Z" },
]
const pageDate = hubStamp(upperEastSide)
const sitemapDate = latestStamp(upperEastSide.map((row) => listingStamp(row)))
assert.ok(pageDate && sitemapDate)
assert.equal(isoDay(pageDate), isoDay(sitemapDate))
assert.equal(isoDay(pageDate), "2026-11-17")
assert.equal(freshnessAgrees(sitemapDate, isoDay(pageDate)), true)

const sources = walk(join(root, "app")).concat(walk(join(root, "data")), walk(join(root, "components")), walk(join(root, "lib")))
for (const path of sources) {
  const text = readFileSync(path, "utf8")
  assert.doesNotMatch(text, /dateModified:\s*new Date\(/, path)
  assert.doesNotMatch(text, /dateModified:\s*siteStats\.dataAsOf/, path)
}

const listing = { inspection_date: "11/17/2026", updated_at: "2026-12-02T15:00:00.000Z" }
const stamp = listingStamp(listing)
assert.ok(stamp)
assert.equal(calendarDay(stamp), calendarDay((listingStamp(listing) ?? new Date(listing.updated_at)).toISOString()))
assert.equal(calendarDay(stamp), "2026-11-17")
assert.equal(laterDay("2026-11-30", new Date(Date.UTC(2026, 11, 4))), "2026-12-04")
assert.equal(laterDay("2026-12-09", new Date(Date.UTC(2026, 11, 4))), "2026-12-09")
assert.equal(laterDay("2026-12-04", new Date(Date.UTC(2026, 11, 4))), "2026-12-04")
assert.equal(laterDay("2026-11-30", null), "2026-11-30")
assert.equal(laterDay(null, null), null)

const comboListings = [
  { inspection_date: "11/18/2026", updated_at: "2026-11-20T00:00:00.000Z" },
  { inspection_date: "12/14/2026", updated_at: "2026-12-14T00:00:00.000Z" },
]
const comboSitemapDay = comboPageStamp(comboListings)
const comboPageDay = comboPageStamp(comboListings)
assert.ok(comboSitemapDay && comboPageDay)
assert.equal(freshnessAgrees(comboSitemapDay, comboPageDay), true)
assert.equal(calendarDay(comboSitemapDay), "2026-12-14")

const williamsburgLastmod = pageFreshnessDate(
  "/nyc/brooklyn/williamsburg/healthy-restaurants",
  new Date("2026-12-16T00:00:00.000Z")
)
const sohoLastmod = pageFreshnessDate(
  "/nyc/manhattan/soho/restaurants",
  new Date("2026-11-24T00:00:00.000Z")
)
assert.equal(
  freshnessMismatches(
    {
      "/nyc/manhattan/low-calorie-restaurants": "2026-12-14",
      "/nyc/brooklyn/williamsburg/healthy-restaurants": williamsburgLastmod,
      "/nyc/manhattan/soho/restaurants": sohoLastmod,
    },
    {
      "/nyc/manhattan/low-calorie-restaurants": "2026-12-14",
      "/nyc/brooklyn/williamsburg/healthy-restaurants": "2026-12-21",
      "/nyc/manhattan/soho/restaurants": "2026-12-21",
    }
  ).length,
  0
)
const knownMismatch = freshnessMismatches(
  { "/nyc/manhattan/low-calorie-restaurants": "2026-12-14" },
  { "/nyc/manhattan/low-calorie-restaurants": "2026-11-18" }
)
assert.equal(knownMismatch.length, 1)
assert.equal(knownMismatch[0].path, "/nyc/manhattan/low-calorie-restaurants")
assert.equal(knownMismatch[0].lastmod, "2026-12-14")
assert.equal(knownMismatch[0].dateModified, "2026-11-18")

console.log("freshness agreement tests passed")
