import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DESCRIPTION_MAX, TITLE_MAX } from "../lib/seo-titles"
import { FOOD_SAFETY_SENTENCE } from "../lib/nta-grade-share"
import { getGuideBySlug } from "../config/guides"
import { getYoutubeShort, buildYoutubeShortVideoObject } from "../lib/youtube-shorts"
import { validateJsonLd } from "../lib/validate-jsonld"
import rawRows from "../data/turkish-inspections-43nn-pn8j.json"
import {
  BROOKLYN_HUB,
  CLINTON_NTA,
  DOHMH_DATASET_ID,
  DOHMH_FILE_ROWS,
  DOHMH_NEWEST_INSPECTION_DATE,
  DOHMH_NEWEST_INSPECTION_LABEL,
  DOHMH_RECORD_DATE,
  DOHMH_RECORD_DATE_LABEL,
  GREAT_KILLS_HUB,
  GREAT_KILLS_NTA,
  NYC_HEALTH_GRADING_URL,
  RIVA,
  RIVA_CAMIS,
  RIVA_SHORT_VIDEO_ID,
  RIVA_SLUG,
  SHEEPSHEAD_HUB,
  SHEEPSHEAD_NTA,
  STATEN_ISLAND_HUB,
  TURKISH_BOROUGHS,
  TURKISH_DESCRIPTION,
  TURKISH_ESTABLISHMENT_COUNT,
  TURKISH_EXCEPTIONS,
  TURKISH_FAQS,
  TURKISH_GRADE_A_COUNT,
  TURKISH_GRADE_B_COUNT,
  TURKISH_GRADE_C_COUNT,
  TURKISH_GRADE_PENDING_COUNT,
  TURKISH_INSPECTED_COUNT,
  TURKISH_INTRO,
  TURKISH_KEYWORD,
  TURKISH_LINKED_COUNT,
  TURKISH_NOTABLE_NTAS,
  TURKISH_NOT_YET_GRADED_COUNT,
  TURKISH_NOT_YET_INSPECTED_COUNT,
  TURKISH_PATH,
  TURKISH_PLACEHOLDER_ROW_COUNT,
  TURKISH_RESTAURANTS,
  TURKISH_ROW_COUNT,
  TURKISH_TITLE,
  TURKISH_UNMATCHED,
  articleSchema,
  faqPageSchema,
  organizationSchema,
  pageInternalHrefs,
} from "../data/turkish-restaurants-nyc"

assert.equal(TURKISH_KEYWORD, "turkish restaurants nyc")
assert.equal(TURKISH_TITLE, "Turkish Restaurants NYC: Inspection Grades Checked (2026)")
assert.ok(TURKISH_TITLE.length <= TITLE_MAX, String(TURKISH_TITLE.length))
assert.ok(TURKISH_DESCRIPTION.length <= DESCRIPTION_MAX, `${TURKISH_DESCRIPTION.length}: ${TURKISH_DESCRIPTION}`)
assert.match(TURKISH_DESCRIPTION, /37 of them in Brooklyn/)
assert.match(TURKISH_DESCRIPTION, /44 hold a Grade A/)
assert.equal(TURKISH_PATH, "/guides/turkish-restaurants-nyc")
assert.equal(GREAT_KILLS_HUB, "/nyc/staten-island/great-kills/healthy-restaurants")
assert.equal(SHEEPSHEAD_HUB, "/nyc/brooklyn/sheepshead-bay/healthy-restaurants")
assert.equal(STATEN_ISLAND_HUB, "/nyc/staten-island/healthy-restaurants")
assert.equal(BROOKLYN_HUB, "/nyc/brooklyn/healthy-restaurants")
assert.equal(DOHMH_DATASET_ID, "43nn-pn8j")
assert.equal(NYC_HEALTH_GRADING_URL, "https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page")
assert.equal(DOHMH_RECORD_DATE, "2026-11-30T06:00:15.000")
assert.equal(DOHMH_RECORD_DATE_LABEL, "November 30, 2026")
assert.equal(DOHMH_NEWEST_INSPECTION_DATE, "2026-11-28")
assert.equal(DOHMH_NEWEST_INSPECTION_LABEL, "November 28, 2026")
assert.equal(DOHMH_FILE_ROWS, 295570)
assert.equal(TURKISH_ESTABLISHMENT_COUNT, 77)
assert.equal(TURKISH_ROW_COUNT, 864)
assert.equal(TURKISH_GRADE_A_COUNT, 44)
assert.equal(TURKISH_GRADE_B_COUNT, 4)
assert.equal(TURKISH_GRADE_C_COUNT, 1)
assert.equal(TURKISH_GRADE_PENDING_COUNT, 8)
assert.equal(TURKISH_NOT_YET_GRADED_COUNT, 20)
assert.equal(TURKISH_INSPECTED_COUNT, 77)
assert.equal(TURKISH_NOT_YET_INSPECTED_COUNT, 0)
assert.equal(TURKISH_PLACEHOLDER_ROW_COUNT, 0)
assert.equal(TURKISH_LINKED_COUNT, 20)
assert.equal(TURKISH_UNMATCHED.length, 6)
assert.deepEqual(
  TURKISH_UNMATCHED.map((row) => row.slug),
  [
    "beyti-turkish-kebab",
    "glloglu-cafebakery",
    "istanbul-bay-bensonhurst",
    "istanbul-bay-authentic-mediterranean-restaurant",
    "leyla",
    "tacis-beyti",
  ]
)
assert.equal(SHEEPSHEAD_NTA.count, 6)
assert.equal(SHEEPSHEAD_NTA.gradeA, 5)
assert.equal(CLINTON_NTA.count, 6)
assert.equal(CLINTON_NTA.gradeA, 4)
assert.equal(GREAT_KILLS_NTA.count, 1)
assert.equal(GREAT_KILLS_NTA.gradeA, 1)
assert.equal(TURKISH_RESTAURANTS.length, 77)
assert.equal(new Set(TURKISH_RESTAURANTS.map((row) => row.camis)).size, 77)
assert.match(TURKISH_INTRO, /77 establishments in the NYC inspection file list Turkish cuisine/)
assert.match(TURKISH_INTRO, /37 are in Brooklyn/)
assert.doesNotMatch(TURKISH_INTRO, /^turkish restaurants nyc:/)
assert.ok(TURKISH_INTRO.includes(FOOD_SAFETY_SENTENCE))
assert.ok(TURKISH_INTRO.includes("Brooklyn"))
assert.ok(TURKISH_INTRO.includes("44"))
assert.equal(FOOD_SAFETY_SENTENCE, "Grade A is a food-safety grade, not a health claim.")
assert.equal(
  TURKISH_GRADE_A_COUNT + TURKISH_GRADE_B_COUNT + TURKISH_GRADE_C_COUNT + TURKISH_GRADE_PENDING_COUNT + TURKISH_NOT_YET_GRADED_COUNT,
  TURKISH_ESTABLISHMENT_COUNT
)

for (const row of rawRows as Array<{ cuisine_description?: string }>) {
  assert.equal(row.cuisine_description, "Turkish")
}

assert.deepEqual(
  TURKISH_NOTABLE_NTAS.map((row) => [row.code, row.name, row.borough, row.count, row.gradeA]),
  [
    ["MN15", "Clinton", "Manhattan", 6, 4],
    ["BK17", "Sheepshead Bay-Gerritsen Beach-Manhattan Beach", "Brooklyn", 6, 5],
    ["BK19", "Brighton Beach", "Brooklyn", 5, 2],
    ["BK25", "Homecrest", "Brooklyn", 4, 4],
    ["BK44", "Madison", "Brooklyn", 4, 3],
    ["MN17", "Midtown-Midtown South", "Manhattan", 4, 2],
    ["BK73", "North Side-South Side", "Brooklyn", 4, 3],
  ]
)

assert.equal(RIVA.camis, RIVA_CAMIS)
assert.equal(RIVA.slug, RIVA_SLUG)
assert.equal(RIVA.name, "Riva Mediterranean & Turkish Cuisine")
assert.equal(RIVA.officialDba, "RIVA CAFE NYC")
assert.equal(RIVA.gradeCode, "A")
assert.equal(RIVA.score, 10)
assert.equal(RIVA.inspectionDate, "2026-11-23")
assert.equal(RIVA.inspectionDateLabel, "November 23, 2026")
assert.equal(RIVA.place, "Great Kills, Staten Island")
assert.equal(RIVA.address, "4318 Amboy Road, Staten Island, NY 10312")
assert.equal(RIVA.ntaCode, "SI54")
assert.match(RIVA.factualLine, /Published as Riva Mediterranean & Turkish Cuisine in Great Kills, Staten Island/)
assert.match(RIVA.factualLine, /4\.8 from 505 reviews/)
assert.match(RIVA.factualLine, /halal/)
assert.equal(RIVA.olderGrade, null)
assert.equal(RIVA.skippedBlankDate, null)
assert.equal(getYoutubeShort(RIVA_SLUG)?.videoId, RIVA_SHORT_VIDEO_ID)
assert.equal(getYoutubeShort(RIVA_SLUG)?.embedUrl, "https://www.youtube-nocookie.com/embed/a6n0zpO07Fs")

assert.deepEqual(
  TURKISH_BOROUGHS.map((group) => [group.borough, group.restaurants.length, group.gradeA, group.inspected]),
  [
    ["Brooklyn", 37, 23, 37],
    ["Manhattan", 24, 15, 24],
    ["Queens", 9, 3, 9],
    ["Staten Island", 7, 3, 7],
  ]
)
assert.equal(TURKISH_BOROUGHS.some((group) => group.borough === "Bronx"), false)

for (const group of TURKISH_BOROUGHS) {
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

for (const row of TURKISH_RESTAURANTS) {
  assert.doesNotMatch(row.factualLine, /\$\d|delicious|hours|quote/i)
  assert.match(row.factualLine, /Turkish|Published as/)
  if (!row.slug) assert.match(row.factualLine, /No published listing matched/)
  if (row.inspectionDate) assert.ok(row.inspectionDate >= "1901-01-01", row.camis)
}

assert.deepEqual(TURKISH_EXCEPTIONS, [
  "Degirmen also has an older Grade C, score 42, on April 27, 2026. The table uses the later visit.",
  "Sahara Turkish Grill also has an older Grade Pending, score 64, on November 17, 2025. The table uses the later visit.",
  "Mya & Brooklyn also has an older Grade A, score 9, on January 2, 2025. The table uses the later visit.",
  "Taste Of Georgia also has an older Grade A, score 5, on March 13, 2024. The table uses the later visit.",
  "Istanbul Clinton Hill also has an older Grade A, score 10, on December 2, 2024. The table uses the later visit.",
  "Pavlova Bakery also has an older Grade A, score 11, on June 11, 2025. The table uses the later visit.",
  "NY Bakery and Desserts Times Square has a later row on March 9, 2026 with no grade and no score. That row is not used. The table uses December 2, 2025.",
  "Sophra Grill has a later row on December 23, 2025 with no grade and no score. That row is not used. The table uses September 24, 2025.",
  "ABA Turkish Restaurant also has an older Grade A, score 12, on February 5, 2025. The table uses the later visit.",
  "Sahara's Turkish Cuisine also has an older Grade B, score 24, on January 2, 2025. The table uses the later visit.",
  "Little Rascal also has an older Grade C, score 33, on July 16, 2025. The table uses the later visit.",
  "Safir Mediterranean also has an older Grade A, score 10, on November 21, 2024. The table uses the later visit.",
  "Kebab House also has an older Grade A, score 13, on March 13, 2025. The table uses the later visit.",
  "Zirve Turkish Grill also has an older Grade C, score 44, on June 4, 2025. The table uses the later visit.",
  "Salda also has an older Grade A, score 10, on April 10, 2025. The table uses the later visit.",
  "Grand Sahara Mediterranean Grill also has an older Grade A, score 12, on December 19, 2024. The table uses the later visit.",
])

assert.equal(TURKISH_FAQS.length, 5)
assert.match(TURKISH_FAQS[2].answer, /50141566/)
assert.match(TURKISH_FAQS[2].answer, /November 23, 2026/)
assert.match(TURKISH_FAQS[2].answer, /scored 10/)
assert.match(TURKISH_FAQS[2].answer, /letter on that inspection is A/)
assert.match(TURKISH_FAQS[2].answer, /4318 Amboy Road/)
assert.match(TURKISH_FAQS[2].answer, /0 to 13/)
assert.match(TURKISH_FAQS[4].answer, /1900/)
assert.match(TURKISH_FAQS[3].answer, /Brooklyn has 37/)
assert.match(TURKISH_FAQS[3].answer, /The Bronx has 0/)
assert.match(TURKISH_FAQS[3].answer, /Brooklyn has the most/)
assert.match(TURKISH_FAQS[1].answer, /Grade C on that latest inspection: 1/)
assert.match(TURKISH_FAQS[1].answer, /44 of the 77/)

const siteUrl = "https://www.eatrealfoodnyc.com"
const article = articleSchema(siteUrl)
const faqs = faqPageSchema()
const org = organizationSchema(siteUrl)
assert.equal(article["@type"], "Article")
assert.equal(article.headline, TURKISH_TITLE)
assert.equal(article.description, TURKISH_DESCRIPTION)
assert.equal(article.dateModified, "2026-12-01")
assert.equal(article.author.length, 2)
assert.equal(faqs["@type"], "FAQPage")
assert.equal(faqs.mainEntity.length, 5)
for (const [index, entity] of faqs.mainEntity.entries()) {
  assert.equal(entity.name, TURKISH_FAQS[index].question)
  assert.equal(entity.acceptedAnswer.text, TURKISH_FAQS[index].answer)
}
assert.equal(org["@type"], "Organization")
assert.equal(org.name, "Eat Real Food NYC")
assert.equal("founder" in org, false)
assert.equal("address" in org, false)
assert.equal("geo" in org, false)
assert.equal("aggregateRating" in org, false)
assert.deepEqual(Object.keys(org).sort(), ["@context", "@type", "logo", "name", "url"])
const short = getYoutubeShort(RIVA_SLUG)
assert.ok(short)
const video = buildYoutubeShortVideoObject(short, `${siteUrl}/restaurants/${RIVA_SLUG}`)
assert.deepEqual(validateJsonLd([article, faqs, org, video], ["Article", "FAQPage", "Organization", "VideoObject"]), [])

const guide = getGuideBySlug("turkish-restaurants-nyc")
assert.ok(guide)
assert.equal(guide.title, TURKISH_TITLE)
assert.equal(guide.metaTitle, TURKISH_TITLE)
assert.equal(guide.description, TURKISH_DESCRIPTION)
assert.deepEqual(guide.keywords, [TURKISH_KEYWORD])

for (const href of [
  "/guides/nyc-health-grades-explained",
  "/data/nyc-restaurant-score-13-cliff",
  "/guides/peruvian-restaurants-nyc",
  "/guides/ethiopian-restaurants-nyc",
  "/guides/polish-restaurants-nyc",
  BROOKLYN_HUB,
  SHEEPSHEAD_HUB,
  STATEN_ISLAND_HUB,
  GREAT_KILLS_HUB,
  "/restaurants/riva-mediterranean-turkish-cuisine",
  "/restaurants/beyti-turkish-kebab",
  "/restaurants/deniz",
  "/restaurants/pera-soho",
]) {
  assert.ok(pageInternalHrefs().includes(href), href)
}

const page = readFileSync(new URL("../app/guides/turkish-restaurants-nyc/page.tsx", import.meta.url), "utf8")
assert.match(page, /<table/)
assert.match(page, /GuideYoutubeShort/)
assert.match(page, /RIVA_SLUG/)
assert.match(page, /faqPageSchema/)
assert.match(page, /articleSchema/)
assert.match(page, /organizationSchema/)
assert.match(page, /TURKISH_INTRO/)
assert.match(page, /1900/)
assert.match(page, /Great Kills/)
assert.match(page, /NYC_HEALTH_GRADING_URL/)
assert.doesNotMatch(page, /export const revalidate/)

const guides = readFileSync(new URL("../config/guides.ts", import.meta.url), "utf8")
assert.match(guides, /turkish-restaurants-nyc/)
const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /GUIDES\.map/)
const llms = readFileSync(new URL("../lib/llms-txt.ts", import.meta.url), "utf8")
assert.match(llms, /guides\/turkish-restaurants-nyc/)
assert.match(llms, /2026-11-30T06:00:15\.000/)
assert.match(llms, /2026-11-28/)
const llmsFull = readFileSync(new URL("../../public/llms-full.txt", import.meta.url), "utf8")
assert.match(llmsFull, /guides\/turkish-restaurants-nyc/)
assert.match(llmsFull, /2026-11-30T06:00:15\.000/)
const links = readFileSync(new URL("../lib/listing-guide-links.ts", import.meta.url), "utf8")
assert.match(links, /turkish-restaurants-nyc/)
const context = readFileSync(new URL("../components/inspection-context.tsx", import.meta.url), "utf8")
assert.match(context, /turkish-restaurants-nyc/)
assert.match(context, /great kills/)
assert.match(context, /Staten Island/)
const guidesIndex = readFileSync(new URL("../app/guides/page.tsx", import.meta.url), "utf8")
assert.match(guidesIndex, /getGuidesByCategory/)

console.log("turkish restaurants tests passed")
