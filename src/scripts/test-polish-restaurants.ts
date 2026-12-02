import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DESCRIPTION_MAX, TITLE_MAX } from "../lib/seo-titles"
import { FOOD_SAFETY_SENTENCE } from "../lib/nta-grade-share"
import { getGuideBySlug } from "../config/guides"
import { getYoutubeShort } from "../lib/youtube-shorts"
import rawRows from "../data/polish-inspections-43nn-pn8j.json"
import {
  BROOKLYN_HUB,
  DOHMH_DATASET_ID,
  DOHMH_FILE_ROWS,
  DOHMH_NEWEST_INSPECTION_DATE,
  DOHMH_NEWEST_INSPECTION_LABEL,
  DOHMH_RECORD_DATE,
  DOHMH_RECORD_DATE_LABEL,
  GREENPOINT_HUB,
  POLISH_BOROUGHS,
  POLISH_DESCRIPTION,
  POLISH_ESTABLISHMENT_COUNT,
  POLISH_EXCEPTIONS,
  POLISH_FAQS,
  POLISH_GRADE_A_COUNT,
  POLISH_GRADE_B_COUNT,
  POLISH_GRADE_C_COUNT,
  POLISH_GRADE_PENDING_COUNT,
  POLISH_GREENPOINT_COUNT,
  POLISH_GREENPOINT_GRADE_A_COUNT,
  POLISH_INSPECTED_COUNT,
  POLISH_INTRO,
  POLISH_KEYWORD,
  POLISH_LINKED_COUNT,
  POLISH_NOT_YET_GRADED_COUNT,
  POLISH_NOT_YET_INSPECTED_COUNT,
  POLISH_PATH,
  POLISH_PLACEHOLDER_ROW_COUNT,
  POLISH_RESTAURANTS,
  POLISH_ROW_COUNT,
  POLISH_TITLE,
  POLISH_UNMATCHED,
  RETRO,
  RETRO_CAMIS,
  RETRO_SHORT_VIDEO_ID,
  RETRO_SLUG,
  articleSchema,
  faqPageSchema,
  organizationSchema,
  pageInternalHrefs,
} from "../data/polish-restaurants-nyc"

assert.equal(POLISH_KEYWORD, "polish restaurants nyc")
assert.equal(POLISH_TITLE, "Polish Restaurants NYC: Inspection Grades Checked (2026)")
assert.ok(POLISH_TITLE.length <= TITLE_MAX, String(POLISH_TITLE.length))
assert.ok(POLISH_DESCRIPTION.length <= DESCRIPTION_MAX, `${POLISH_DESCRIPTION.length}: ${POLISH_DESCRIPTION}`)
assert.match(POLISH_DESCRIPTION, /8 of them in Greenpoint/)
assert.match(POLISH_DESCRIPTION, /12 hold a Grade A/)
assert.equal(POLISH_PATH, "/guides/polish-restaurants-nyc")
assert.equal(GREENPOINT_HUB, "/nyc/brooklyn/greenpoint/healthy-restaurants")
assert.equal(BROOKLYN_HUB, "/nyc/brooklyn/healthy-restaurants")
assert.equal(DOHMH_DATASET_ID, "43nn-pn8j")
assert.equal(DOHMH_RECORD_DATE, "2026-11-27T06:00:25.000")
assert.equal(DOHMH_RECORD_DATE_LABEL, "November 27, 2026")
assert.equal(DOHMH_NEWEST_INSPECTION_DATE, "2026-11-25")
assert.equal(DOHMH_NEWEST_INSPECTION_LABEL, "November 25, 2026")
assert.equal(DOHMH_FILE_ROWS, 295706)
assert.equal(POLISH_ESTABLISHMENT_COUNT, 19)
assert.equal(POLISH_ROW_COUNT, 210)
assert.equal(POLISH_GRADE_A_COUNT, 12)
assert.equal(POLISH_GRADE_B_COUNT, 2)
assert.equal(POLISH_GRADE_C_COUNT, 0)
assert.equal(POLISH_GRADE_PENDING_COUNT, 1)
assert.equal(POLISH_NOT_YET_GRADED_COUNT, 4)
assert.equal(POLISH_INSPECTED_COUNT, 19)
assert.equal(POLISH_NOT_YET_INSPECTED_COUNT, 0)
assert.equal(POLISH_PLACEHOLDER_ROW_COUNT, 0)
assert.equal(POLISH_LINKED_COUNT, 3)
assert.equal(POLISH_UNMATCHED.length, 1)
assert.equal(POLISH_UNMATCHED[0].slug, "restaurant-relax")
assert.equal(POLISH_GREENPOINT_COUNT, 8)
assert.equal(POLISH_GREENPOINT_GRADE_A_COUNT, 6)
assert.equal(POLISH_RESTAURANTS.length, 19)
assert.equal(new Set(POLISH_RESTAURANTS.map((row) => row.camis)).size, 19)
assert.match(POLISH_INTRO, /19 establishments in the NYC inspection file list Polish cuisine/)
assert.match(POLISH_INTRO, /8 are in Greenpoint, Brooklyn/)
assert.doesNotMatch(POLISH_INTRO, /^polish restaurants nyc:/)
assert.ok(POLISH_INTRO.includes(FOOD_SAFETY_SENTENCE))
assert.ok(POLISH_INTRO.includes("Greenpoint"))
assert.ok(POLISH_INTRO.includes("12"))
assert.equal(FOOD_SAFETY_SENTENCE, "Grade A is a food-safety grade, not a health claim.")
assert.equal(
  POLISH_GRADE_A_COUNT + POLISH_GRADE_B_COUNT + POLISH_GRADE_C_COUNT + POLISH_GRADE_PENDING_COUNT + POLISH_NOT_YET_GRADED_COUNT,
  POLISH_ESTABLISHMENT_COUNT
)

for (const row of rawRows as Array<{ cuisine_description?: string }>) {
  assert.equal(row.cuisine_description, "Polish")
}

assert.equal(RETRO.camis, RETRO_CAMIS)
assert.equal(RETRO.slug, RETRO_SLUG)
assert.equal(RETRO.name, "Retro Polish Restaurant and Wine Bar")
assert.equal(RETRO.gradeCode, "A")
assert.equal(RETRO.score, 11)
assert.equal(RETRO.inspectionDate, "2026-06-30")
assert.equal(RETRO.inspectionDateLabel, "June 30, 2026")
assert.equal(RETRO.place, "Greenpoint, Brooklyn")
assert.equal(RETRO.address, "853 Manhattan Avenue, Brooklyn, NY 11222")
assert.match(RETRO.factualLine, /Published as Retro Polish Restaurant and Wine Bar in Greenpoint, Brooklyn/)
assert.match(RETRO.factualLine, /4\.8 from 93 reviews/)
assert.equal(RETRO.olderGrade, null)
assert.equal(RETRO.skippedBlankDate, null)
assert.equal(getYoutubeShort(RETRO_SLUG)?.videoId, RETRO_SHORT_VIDEO_ID)

const karczma = POLISH_RESTAURANTS.find((row) => row.camis === "41283191")
const pierozek = POLISH_RESTAURANTS.find((row) => row.camis === "50101375")
assert.equal(karczma?.slug, "karczma")
assert.equal(karczma?.score, 2)
assert.equal(karczma?.gradeCode, "A")
assert.match(karczma?.factualLine ?? "", /4\.6 from 2,559 reviews/)
assert.equal(pierozek?.slug, "pierozek")
assert.equal(pierozek?.score, 5)
assert.equal(pierozek?.gradeCode, "A")
assert.match(pierozek?.factualLine ?? "", /4\.8 from 1,103 reviews/)

const belveoere = POLISH_RESTAURANTS.find((row) => row.camis === "41243472")
assert.equal(belveoere?.name, "V Belveoere")
assert.equal(belveoere?.address, "77 East 7 Street, Manhattan, NY 10003")
const elRey = POLISH_RESTAURANTS.find((row) => row.camis === "50194435")
assert.equal(elRey?.name, "El Rey De La Parrilla & Pizza")
assert.equal(elRey?.gradeCode, "N")
assert.equal(elRey?.gradeLabel, "Not Yet Graded")
assert.equal(elRey?.score, 17)
assert.equal(elRey?.neighborhood, "Ridgewood")
assert.equal(elRey?.inspectionDate, "2026-11-23")

assert.deepEqual(
  POLISH_BOROUGHS.map((group) => [group.borough, group.restaurants.length, group.gradeA, group.inspected]),
  [
    ["Brooklyn", 12, 9, 12],
    ["Manhattan", 3, 2, 3],
    ["Queens", 2, 1, 2],
    ["Staten Island", 2, 0, 2],
  ]
)
assert.equal(
  POLISH_BOROUGHS[0].restaurants.filter((row) => row.neighborhood === "Greenpoint").length,
  8
)

for (const group of POLISH_BOROUGHS) {
  for (let i = 1; i < group.restaurants.length; i += 1) {
    const prev = group.restaurants[i - 1]
    const cur = group.restaurants[i]
    if (prev.gradeCode === "A" && cur.gradeCode === "A") {
      assert.ok(prev.score != null && cur.score != null)
      assert.ok(
        prev.score < cur.score ||
          (prev.score === cur.score && (prev.inspectionDate ?? "") >= (cur.inspectionDate ?? "")),
        `${prev.name} should rank above ${cur.name}`
      )
    }
  }
}

for (const row of POLISH_RESTAURANTS) {
  assert.doesNotMatch(row.factualLine, /\$\d|delicious|hours|quote/i)
  assert.match(row.factualLine, /Polish|Published as/)
  if (!row.slug) assert.match(row.factualLine, /No published listing matched/)
  if (row.inspectionDate) assert.ok(row.inspectionDate >= "1901-01-01", row.camis)
}

assert.deepEqual(POLISH_EXCEPTIONS, [
  "Dziupla has a later row on July 5, 2022 with no grade and no score. That row is not used. The table uses December 16, 2019.",
  "The Brew Inn also has an older Grade C, score 32, on September 17, 2025. The table uses the later visit.",
  "Capri Social Club also has an older Grade A, score 5, on November 28, 2022. The table uses the later visit.",
  "Little Poland has a later row on May 5, 2026 with no grade and no score. That row is not used. The table uses January 8, 2026.",
  "Luk & Bart Homemade Food also has an older Grade A, score 10, on April 26, 2023. The table uses the later visit.",
])

assert.equal(POLISH_FAQS.length, 5)
assert.match(POLISH_FAQS[2].answer, /50137110/)
assert.match(POLISH_FAQS[2].answer, /June 30, 2026/)
assert.match(POLISH_FAQS[2].answer, /scored 11/)
assert.match(POLISH_FAQS[2].answer, /letter on that inspection is A/)
assert.match(POLISH_FAQS[2].answer, /853 Manhattan Avenue/)
assert.match(POLISH_FAQS[4].answer, /1900/)
assert.match(POLISH_FAQS[3].answer, /Greenpoint has 8/)
assert.match(POLISH_FAQS[3].answer, /Brooklyn has 12/)
assert.match(POLISH_FAQS[1].answer, /Grade C on that latest inspection: 0/)

const siteUrl = "https://www.eatrealfoodnyc.com"
const article = articleSchema(siteUrl)
const faqs = faqPageSchema()
const org = organizationSchema(siteUrl)
assert.equal(article["@type"], "Article")
assert.equal(article.headline, POLISH_TITLE)
assert.equal(article.dateModified, "2026-11-30")
assert.equal(article.author.length, 2)
assert.equal(faqs["@type"], "FAQPage")
assert.equal(faqs.mainEntity.length, 5)
assert.equal(org["@type"], "Organization")
assert.equal(org.name, "Eat Real Food NYC")
assert.equal("founder" in org, false)
assert.deepEqual(Object.keys(org).sort(), ["@context", "@type", "logo", "name", "url"])

const guide = getGuideBySlug("polish-restaurants-nyc")
assert.ok(guide)
assert.equal(guide.title, POLISH_TITLE)
assert.equal(guide.metaTitle, POLISH_TITLE)
assert.equal(guide.description, POLISH_DESCRIPTION)
assert.deepEqual(guide.keywords, [POLISH_KEYWORD])

for (const href of [
  "/guides/nyc-health-grades-explained",
  "/data/nyc-restaurant-score-13-cliff",
  "/guides/peruvian-restaurants-nyc",
  "/guides/ethiopian-restaurants-nyc",
  BROOKLYN_HUB,
  GREENPOINT_HUB,
  "/restaurants/retro-polish-restaurant-and-wine-bar",
  "/restaurants/restaurant-relax",
  "/restaurants/karczma",
  "/restaurants/pierozek",
]) {
  assert.ok(pageInternalHrefs().includes(href), href)
}

const page = readFileSync(new URL("../app/guides/polish-restaurants-nyc/page.tsx", import.meta.url), "utf8")
assert.match(page, /<table/)
assert.match(page, /GuideYoutubeShort/)
assert.match(page, /RETRO_SLUG/)
assert.match(page, /faqPageSchema/)
assert.match(page, /articleSchema/)
assert.match(page, /organizationSchema/)
assert.match(page, /POLISH_INTRO/)
assert.match(page, /1900/)
assert.match(page, /Greenpoint/)
assert.doesNotMatch(page, /export const revalidate/)

const guides = readFileSync(new URL("../config/guides.ts", import.meta.url), "utf8")
assert.match(guides, /polish-restaurants-nyc/)
const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /GUIDES\.map/)
const llms = readFileSync(new URL("../lib/llms-txt.ts", import.meta.url), "utf8")
assert.match(llms, /guides\/polish-restaurants-nyc/)
assert.match(llms, /2026-11-27T06:00:25\.000/)
assert.match(llms, /2026-11-25/)
const llmsFull = readFileSync(new URL("../../public/llms-full.txt", import.meta.url), "utf8")
assert.match(llmsFull, /guides\/polish-restaurants-nyc/)
assert.match(llmsFull, /2026-11-27T06:00:25\.000/)
const links = readFileSync(new URL("../lib/listing-guide-links.ts", import.meta.url), "utf8")
assert.match(links, /polish-restaurants-nyc/)
const context = readFileSync(new URL("../components/inspection-context.tsx", import.meta.url), "utf8")
assert.match(context, /polish-restaurants-nyc/)
assert.match(context, /greenpoint/)
const listingPage = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(listingPage, /name=\{restaurant\.name\}/)
const guidesIndex = readFileSync(new URL("../app/guides/page.tsx", import.meta.url), "utf8")
assert.match(guidesIndex, /getGuidesByCategory/)

console.log("polish restaurants tests passed")
