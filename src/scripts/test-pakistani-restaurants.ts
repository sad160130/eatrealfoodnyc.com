import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DESCRIPTION_MAX, TITLE_MAX } from "../lib/seo-titles"
import { FOOD_SAFETY_SENTENCE } from "../lib/nta-grade-share"
import { getGuideBySlug } from "../config/guides"
import { getYoutubeShort, buildYoutubeShortVideoObject } from "../lib/youtube-shorts"
import { validateJsonLd } from "../lib/validate-jsonld"
import rawRows from "../data/pakistani-inspections-43nn-pn8j.json"
import {
  BATH_BEACH_NTA,
  BROOKLYN_HUB,
  CONEY_OUTSIDE_NTA,
  DERA,
  DERA_CAMIS,
  DERA_SHORT_VIDEO_ID,
  DERA_SLUG,
  DOHMH_DATASET_ID,
  DOHMH_FILE_ROWS,
  DOHMH_NEWEST_INSPECTION_DATE,
  DOHMH_NEWEST_INSPECTION_LABEL,
  DOHMH_RECORD_DATE,
  DOHMH_RECORD_DATE_LABEL,
  FLATBUSH_HUB,
  FLATBUSH_NTA,
  JACKSON_HEIGHTS_HUB,
  JACKSON_HEIGHTS_NTA,
  NYC_HEALTH_GRADING_URL,
  PAKISTANI_BATH_COUNT,
  PAKISTANI_BOROUGHS,
  PAKISTANI_CONEY_COUNT,
  PAKISTANI_CONEY_IN_FLATBUSH,
  PAKISTANI_DESCRIPTION,
  PAKISTANI_ESTABLISHMENT_COUNT,
  PAKISTANI_EXCEPTIONS,
  PAKISTANI_FAQS,
  PAKISTANI_GRADE_A_COUNT,
  PAKISTANI_GRADE_B_COUNT,
  PAKISTANI_GRADE_C_COUNT,
  PAKISTANI_GRADE_PENDING_COUNT,
  PAKISTANI_INSPECTED_COUNT,
  PAKISTANI_INTRO,
  PAKISTANI_KEYWORD,
  PAKISTANI_LINKED_COUNT,
  PAKISTANI_NOTABLE_NTAS,
  PAKISTANI_NOT_YET_GRADED_COUNT,
  PAKISTANI_NOT_YET_INSPECTED_COUNT,
  PAKISTANI_PATH,
  PAKISTANI_PLACEHOLDER_ROW_COUNT,
  PAKISTANI_RESTAURANTS,
  PAKISTANI_ROW_COUNT,
  PAKISTANI_TITLE,
  PAKISTANI_UNMATCHED,
  QUEENS_HUB,
  articleSchema,
  faqPageSchema,
  organizationSchema,
  pageInternalHrefs,
} from "../data/pakistani-restaurants-nyc"

assert.equal(PAKISTANI_KEYWORD, "pakistani restaurants nyc")
assert.equal(PAKISTANI_TITLE, "Pakistani Restaurants NYC: Inspection Grades Checked (2026)")
assert.ok(PAKISTANI_TITLE.length <= TITLE_MAX, String(PAKISTANI_TITLE.length))
assert.ok(PAKISTANI_DESCRIPTION.length <= DESCRIPTION_MAX, `${PAKISTANI_DESCRIPTION.length}: ${PAKISTANI_DESCRIPTION}`)
assert.match(PAKISTANI_DESCRIPTION, /15 of them in Brooklyn/)
assert.match(PAKISTANI_DESCRIPTION, /17 hold a Grade A/)
assert.equal(PAKISTANI_PATH, "/guides/pakistani-restaurants-nyc")
assert.equal(JACKSON_HEIGHTS_HUB, "/nyc/queens/jackson-heights/healthy-restaurants")
assert.equal(FLATBUSH_HUB, "/nyc/brooklyn/flatbush/healthy-restaurants")
assert.equal(QUEENS_HUB, "/nyc/queens/healthy-restaurants")
assert.equal(BROOKLYN_HUB, "/nyc/brooklyn/healthy-restaurants")
assert.equal(DOHMH_DATASET_ID, "43nn-pn8j")
assert.equal(NYC_HEALTH_GRADING_URL, "https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page")
assert.equal(DOHMH_RECORD_DATE, "2026-12-01T06:00:20.000")
assert.equal(DOHMH_RECORD_DATE_LABEL, "December 1, 2026")
assert.equal(DOHMH_NEWEST_INSPECTION_DATE, "2026-11-30")
assert.equal(DOHMH_NEWEST_INSPECTION_LABEL, "November 30, 2026")
assert.equal(DOHMH_FILE_ROWS, 294327)
assert.equal(PAKISTANI_ESTABLISHMENT_COUNT, 37)
assert.equal(PAKISTANI_ROW_COUNT, 642)
assert.equal(PAKISTANI_GRADE_A_COUNT, 17)
assert.equal(PAKISTANI_GRADE_B_COUNT, 2)
assert.equal(PAKISTANI_GRADE_C_COUNT, 0)
assert.equal(PAKISTANI_GRADE_PENDING_COUNT, 5)
assert.equal(PAKISTANI_NOT_YET_GRADED_COUNT, 13)
assert.equal(PAKISTANI_INSPECTED_COUNT, 37)
assert.equal(PAKISTANI_NOT_YET_INSPECTED_COUNT, 0)
assert.equal(PAKISTANI_PLACEHOLDER_ROW_COUNT, 0)
assert.equal(PAKISTANI_LINKED_COUNT, 5)
assert.equal(PAKISTANI_UNMATCHED.length, 5)
assert.deepEqual(
  PAKISTANI_UNMATCHED.map((row) => row.slug),
  [
    "haandi",
    "lahori-chilli",
    "pakiza",
    "skyway-restaurant-and-kebab-house",
    "sweetness-usa",
  ]
)
assert.equal(FLATBUSH_NTA.count, 7)
assert.equal(FLATBUSH_NTA.gradeA, 5)
assert.equal(JACKSON_HEIGHTS_NTA.count, 4)
assert.equal(JACKSON_HEIGHTS_NTA.gradeA, 2)
assert.equal(BATH_BEACH_NTA.count, 4)
assert.equal(BATH_BEACH_NTA.gradeA, 1)
assert.equal(CONEY_OUTSIDE_NTA.code, "BK41")
assert.equal(CONEY_OUTSIDE_NTA.name, "Kensington-Ocean Parkway")
assert.equal(PAKISTANI_CONEY_COUNT, 8)
assert.equal(PAKISTANI_CONEY_IN_FLATBUSH, 7)
assert.equal(PAKISTANI_BATH_COUNT, 4)
assert.equal(PAKISTANI_RESTAURANTS.length, 37)
assert.equal(new Set(PAKISTANI_RESTAURANTS.map((row) => row.camis)).size, 37)
assert.match(PAKISTANI_INTRO, /37 establishments in the NYC inspection file list Pakistani cuisine/)
assert.match(PAKISTANI_INTRO, /15 are in Brooklyn/)
assert.doesNotMatch(PAKISTANI_INTRO, /^pakistani restaurants nyc:/)
assert.ok(PAKISTANI_INTRO.includes(FOOD_SAFETY_SENTENCE))
assert.ok(PAKISTANI_INTRO.includes("Brooklyn"))
assert.ok(PAKISTANI_INTRO.includes("Coney Island Avenue"))
assert.ok(PAKISTANI_INTRO.includes("Jackson Heights"))
assert.equal(FOOD_SAFETY_SENTENCE, "Grade A is a food-safety grade, not a health claim.")
assert.equal(
  PAKISTANI_GRADE_A_COUNT + PAKISTANI_GRADE_B_COUNT + PAKISTANI_GRADE_C_COUNT + PAKISTANI_GRADE_PENDING_COUNT + PAKISTANI_NOT_YET_GRADED_COUNT,
  PAKISTANI_ESTABLISHMENT_COUNT
)

for (const row of rawRows as Array<{ cuisine_description?: string }>) {
  assert.equal(row.cuisine_description, "Pakistani")
}

assert.deepEqual(
  PAKISTANI_NOTABLE_NTAS.map((row) => [row.code, row.name, row.borough, row.count, row.gradeA]),
  [
    ["BK42", "Flatbush", "Brooklyn", 7, 5],
    ["BK27", "Bath Beach", "Brooklyn", 4, 1],
    ["QN28", "Jackson Heights", "Queens", 4, 2],
  ]
)

assert.equal(DERA.camis, DERA_CAMIS)
assert.equal(DERA.slug, DERA_SLUG)
assert.equal(DERA.name, "Dera Restaurant")
assert.equal(DERA.officialDba, "DERA")
assert.equal(DERA.gradeCode, "A")
assert.equal(DERA.score, 12)
assert.equal(DERA.inspectionDate, "2026-08-05")
assert.equal(DERA.inspectionDateLabel, "August 5, 2026")
assert.equal(DERA.place, "Jackson Heights, Queens")
assert.equal(DERA.address, "72-09 Broadway, Queens, NY 11372")
assert.equal(DERA.ntaCode, "QN28")
assert.match(DERA.factualLine, /Published as Dera Restaurant in Jackson Heights, Queens/)
assert.match(DERA.factualLine, /3\.7 from 3,593 reviews/)
assert.match(DERA.factualLine, /halal/)
assert.equal(DERA.olderGrade, null)
assert.equal(DERA.skippedBlankDate, null)
assert.equal(getYoutubeShort(DERA_SLUG)?.videoId, DERA_SHORT_VIDEO_ID)
assert.equal(getYoutubeShort(DERA_SLUG)?.embedUrl, "https://www.youtube-nocookie.com/embed/Yx-dcjJIjrQ")

assert.deepEqual(
  PAKISTANI_BOROUGHS.map((group) => [group.borough, group.restaurants.length, group.gradeA, group.inspected]),
  [
    ["Brooklyn", 15, 9, 15],
    ["Queens", 10, 6, 10],
    ["Manhattan", 7, 2, 7],
    ["Bronx", 4, 0, 4],
    ["Staten Island", 1, 0, 1],
  ]
)

for (const group of PAKISTANI_BOROUGHS) {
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

for (const row of PAKISTANI_RESTAURANTS) {
  assert.doesNotMatch(row.factualLine, /\$\d|delicious|hours|quote/i)
  assert.match(row.factualLine, /Pakistani|Published as/)
  if (!row.slug) assert.match(row.factualLine, /No published listing matched/)
  if (row.inspectionDate) assert.ok(row.inspectionDate >= "1901-01-01", row.camis)
}

assert.deepEqual(PAKISTANI_EXCEPTIONS, [
  "Gyro Cafe also has an older Grade Pending, score 62, on August 3, 2026. The table uses the later visit.",
  "Shandar Sweet & Restaurant also has an older Grade B, score 27, on July 29, 2025. The table uses the later visit.",
  "Kabab King also has an older Grade Pending, score 42, on February 18, 2026. The table uses the later visit.",
  "Bbq Village also has an older Grade Pending, score 33, on July 21, 2026. The table uses the later visit.",
  "Shirazi Karahi also has an older Grade Pending, score 4, on August 21, 2025. The table uses the later visit.",
  "Curry King Restaurant has a later row on September 16, 2026 with no grade and no score. That row is not used. The table uses August 28, 2025.",
  "Kaafi also has an older Grade A, score 13, on May 7, 2025. The table uses the later visit.",
  "Kolachi also has an older Grade A, score 7, on November 6, 2025. The table uses the later visit.",
  "Lahori Kabab also has an older Grade Pending, score 33, on September 16, 2026. The table uses the later visit.",
  "Karahi King Restaurant & Catering also has an older Grade B, score 21, on October 6, 2025. The table uses the later visit.",
  "Chaman Restaurant also has an older Grade C, score 62, on December 2, 2025. The table uses the later visit.",
  "Pak Chandni Chowk Restaurant also has an older Grade B, score 27, on May 5, 2025. The table uses the later visit.",
])

assert.equal(PAKISTANI_FAQS.length, 5)
assert.match(PAKISTANI_FAQS[2].answer, /41376444/)
assert.match(PAKISTANI_FAQS[2].answer, /August 5, 2026/)
assert.match(PAKISTANI_FAQS[2].answer, /scored 12/)
assert.match(PAKISTANI_FAQS[2].answer, /letter on that inspection is A/)
assert.match(PAKISTANI_FAQS[2].answer, /72-09 Broadway/)
assert.match(PAKISTANI_FAQS[2].answer, /0 to 13/)
assert.match(PAKISTANI_FAQS[2].answer, /Grade A is a food-safety grade, not a health claim/)
assert.match(PAKISTANI_FAQS[4].answer, /1900/)
assert.match(PAKISTANI_FAQS[3].answer, /Brooklyn has 15/)
assert.match(PAKISTANI_FAQS[3].answer, /Brooklyn has the most/)
assert.match(PAKISTANI_FAQS[3].answer, /Coney Island Avenue in Brooklyn has 8/)
assert.match(PAKISTANI_FAQS[3].answer, /Jackson Heights \(QN28\) and Bath Beach \(BK27\) each have 4/)
assert.match(PAKISTANI_FAQS[1].answer, /Grade C on that latest inspection: 0/)
assert.match(PAKISTANI_FAQS[1].answer, /17 of the 37/)
assert.match(PAKISTANI_FAQS[0].answer, /37 distinct CAMIS/)

const siteUrl = "https://www.eatrealfoodnyc.com"
const article = articleSchema(siteUrl)
const faqs = faqPageSchema()
const org = organizationSchema(siteUrl)
assert.equal(article["@type"], "Article")
assert.equal(article.headline, PAKISTANI_TITLE)
assert.equal(article.description, PAKISTANI_DESCRIPTION)
assert.equal(article.dateModified, "2026-12-02")
assert.equal(article.author.length, 2)
assert.equal(faqs["@type"], "FAQPage")
assert.equal(faqs.mainEntity.length, 5)
for (const [index, entity] of faqs.mainEntity.entries()) {
  assert.equal(entity.name, PAKISTANI_FAQS[index].question)
  assert.equal(entity.acceptedAnswer.text, PAKISTANI_FAQS[index].answer)
}
assert.equal(org["@type"], "Organization")
assert.equal(org.name, "Eat Real Food NYC")
assert.equal("founder" in org, false)
assert.equal("address" in org, false)
assert.equal("geo" in org, false)
assert.equal("aggregateRating" in org, false)
assert.equal("areaServed" in org, false)
assert.equal("knowsAbout" in org, false)
assert.deepEqual(Object.keys(org).sort(), ["@context", "@type", "logo", "name", "url"])
const short = getYoutubeShort(DERA_SLUG)
assert.ok(short)
const video = buildYoutubeShortVideoObject(short, `${siteUrl}/restaurants/${DERA_SLUG}`)
assert.deepEqual(validateJsonLd([article, faqs, org, video], ["Article", "FAQPage", "Organization", "VideoObject"]), [])

const guide = getGuideBySlug("pakistani-restaurants-nyc")
assert.ok(guide)
assert.equal(guide.title, PAKISTANI_TITLE)
assert.equal(guide.metaTitle, PAKISTANI_TITLE)
assert.equal(guide.description, PAKISTANI_DESCRIPTION)
assert.deepEqual(guide.keywords, [PAKISTANI_KEYWORD])

for (const href of [
  "/guides/nyc-health-grades-explained",
  "/data/nyc-restaurant-score-13-cliff",
  "/guides/turkish-restaurants-nyc",
  "/guides/polish-restaurants-nyc",
  "/guides/peruvian-restaurants-nyc",
  "/guides/ethiopian-restaurants-nyc",
  BROOKLYN_HUB,
  FLATBUSH_HUB,
  QUEENS_HUB,
  JACKSON_HEIGHTS_HUB,
  "/restaurants/dera-restaurant-jackson",
  "/restaurants/haandi",
  "/restaurants/al-mehran-restaurant-hms-certified",
]) {
  assert.ok(pageInternalHrefs().includes(href), href)
}

const page = readFileSync(new URL("../app/guides/pakistani-restaurants-nyc/page.tsx", import.meta.url), "utf8")
assert.match(page, /<table/)
assert.match(page, /GuideLayout/)
assert.doesNotMatch(page, /emitBreadcrumb=\{false\}/)
assert.match(page, /GuideYoutubeShort/)
assert.match(page, /DERA_SLUG/)
assert.match(page, /faqPageSchema/)
assert.match(page, /articleSchema/)
assert.match(page, /organizationSchema/)
assert.match(page, /PAKISTANI_INTRO/)
assert.match(page, /1900/)
assert.match(page, /Jackson Heights/)
assert.match(page, /CONEY_STREET_LABEL/)
assert.match(page, /NYC_HEALTH_GRADING_URL/)
assert.doesNotMatch(page, /export const revalidate/)
assert.doesNotMatch(page, /areaServed|knowsAbout/)

const guides = readFileSync(new URL("../config/guides.ts", import.meta.url), "utf8")
assert.match(guides, /pakistani-restaurants-nyc/)
const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /GUIDES\.map/)
const llms = readFileSync(new URL("../lib/llms-txt.ts", import.meta.url), "utf8")
assert.match(llms, /guides\/pakistani-restaurants-nyc/)
assert.match(llms, /2026-12-01T06:00:20\.000/)
assert.match(llms, /2026-11-30/)
const llmsFull = readFileSync(new URL("../../public/llms-full.txt", import.meta.url), "utf8")
assert.match(llmsFull, /guides\/pakistani-restaurants-nyc/)
assert.match(llmsFull, /2026-12-01T06:00:20\.000/)
assert.match(llmsFull, /Coney Island Avenue/)
const links = readFileSync(new URL("../lib/listing-guide-links.ts", import.meta.url), "utf8")
assert.match(links, /pakistani-restaurants-nyc/)
const context = readFileSync(new URL("../components/inspection-context.tsx", import.meta.url), "utf8")
assert.match(context, /pakistani-restaurants-nyc/)
assert.match(context, /jackson heights/)
assert.match(context, /Queens/)
const halal = readFileSync(new URL("../app/guides/halal-food-guide-nyc/page.tsx", import.meta.url), "utf8")
assert.match(halal, /guides\/pakistani-restaurants-nyc/)
assert.match(halal, /Pakistani restaurants NYC/)
const guidesIndex = readFileSync(new URL("../app/guides/page.tsx", import.meta.url), "utf8")
assert.match(guidesIndex, /getGuidesByCategory/)

console.log("pakistani restaurants tests passed")
