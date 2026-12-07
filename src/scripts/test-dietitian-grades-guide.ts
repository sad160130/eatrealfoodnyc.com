import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { getGuideBySlug } from "../config/guides"
import {
  DIETITIAN_GUIDE_FAQS,
  DIETITIAN_GUIDE_H1,
  DIETITIAN_GUIDE_LEDE,
  DIETITIAN_GUIDE_PATH,
  DIETITIAN_GUIDE_SLUG,
  LISA_QUOTE_GRADE,
  LISA_QUOTE_ORDER,
  LISA_QUOTE_TAGS,
  NYNG_BOOK,
  NYNG_CONTACT,
  NYNG_HOME,
} from "../content/dietitian-grades-guide"
import { DIETITIAN_GRADES_GUIDE_DESCRIPTION, DIETITIAN_GRADES_GUIDE_TITLE, TITLE_MAX, DESCRIPTION_MAX } from "../lib/seo-titles"
import { pageMeta } from "../lib/page-meta"

const QUOTE_GRADE =
  "Although the grading is important for consumers to evaluate whether they're comfortable dining somewhere and sets certain standards on restaurant cleanliness, it has nothing to do with the overall nutritional value of the meals on the menu. A restaurant with a variety of nutritious dishes might grade low for other reasons and standards that are set by city legislatures."
const QUOTE_TAGS =
  "While eating out doesn't always have to mean eating the most balanced or nutrient-dense meals to maintain a healthy lifestyle, it's a bonus when you can order meals that include plant-forward options such as veggies, nuts or seeds and beans or legumes. Further, dishes with fish, chicken breast or tofu also provide extra heart-healthy lean protein."
const QUOTE_ORDER =
  "Ordering a dish with a balance of vegetables, lean protein and anti-inflammatory fats such as avocado, nuts, seeds or olive oil is guaranteed to be nutrient-dense."

assert.equal(
  DIETITIAN_GUIDE_LEDE,
  "Eating out in New York is easier when you separate two signals: the letter in the window, which records kitchen conditions on inspection day, and the words on the menu, which may or may not tell you much about the meal."
)
assert.equal(LISA_QUOTE_GRADE, QUOTE_GRADE)
assert.equal(LISA_QUOTE_TAGS, QUOTE_TAGS)
assert.equal(LISA_QUOTE_ORDER, QUOTE_ORDER)
assert.equal(DIETITIAN_GUIDE_FAQS.length, 3)
for (const quote of [QUOTE_GRADE, QUOTE_TAGS, QUOTE_ORDER]) {
  assert.ok(DIETITIAN_GUIDE_FAQS.some((faq) => faq.answer.includes(quote)), "FAQ answer keeps the quote")
}
assert.equal(DIETITIAN_GRADES_GUIDE_TITLE.length <= TITLE_MAX, true, DIETITIAN_GRADES_GUIDE_TITLE)
assert.equal(DIETITIAN_GRADES_GUIDE_DESCRIPTION.length <= DESCRIPTION_MAX, true, String(DIETITIAN_GRADES_GUIDE_DESCRIPTION.length))

const guide = getGuideBySlug(DIETITIAN_GUIDE_SLUG)
assert.ok(guide)
assert.equal(guide.title, DIETITIAN_GUIDE_H1)
assert.equal(guide.publishedDate, "2026-12-01")
assert.equal(guide.category, "Health & Safety")

const meta = pageMeta({
  path: DIETITIAN_GUIDE_PATH,
  title: DIETITIAN_GRADES_GUIDE_TITLE,
  description: DIETITIAN_GRADES_GUIDE_DESCRIPTION,
  type: "article",
  brand: false,
})
assert.equal(meta.alternates?.canonical, "https://www.eatrealfoodnyc.com/guides/how-a-dietitian-reads-nyc-restaurant-grades")

const page = readFileSync("src/app/guides/how-a-dietitian-reads-nyc-restaurant-grades/page.tsx", "utf8")
assert.equal(page.includes("nofollow"), false)
assert.ok(page.includes('target="_blank" rel="noopener noreferrer"'))
assert.ok(page.includes("LISA_QUOTE_GRADE"))
assert.ok(page.includes("LISA_QUOTE_TAGS"))
assert.ok(page.includes("LISA_QUOTE_ORDER"))
assert.ok(page.includes(NYNG_HOME) || page.includes("NYNG_HOME"))
assert.equal(page.includes("NYNG_BOOK") && page.includes("NYNG_CONTACT") && page.includes("NYNG_HOME"), true)
for (const phrase of [
  "score 8, December 2, 2025",
  "score 11, June 30, 2025",
  "score 12, December 16, 2025",
  "score 10, January 21, 2026",
  "score 9, February 6, 2026",
  "score 13, February 5, 2026",
  "November 28, 2026",
  "December 1, 2026",
  "43nn-pn8j",
  "136 Madison Avenue",
  "277 Park Avenue",
  "57 West 57th Street",
  "Om Juice Bar",
  "Ammos Estiatorio",
  "Vegan On The Fly",
  "/restaurants/om-juice-bar",
  "/restaurants/avo-midtown-mn",
  "/restaurants/ammos-estiatorio",
  "/restaurants/vegan-on-the-fly",
  "/restaurants/inday-flatiron",
  "/restaurants/friedmans-flatiron",
  "datePublished: DIETITIAN_GUIDE_DATE",
  "dateModified: guideContentDate(guide)",
]) {
  assert.ok(page.includes(phrase), phrase)
}

const grades = readFileSync("src/app/guides/nyc-health-grades-explained/page.tsx", "utf8")
assert.ok(grades.includes("/guides/how-a-dietitian-reads-nyc-restaurant-grades"))
assert.ok(grades.includes("how a dietitian reads NYC restaurant grades and menu tags"))

console.log("dietitian grades guide: quotes, canonical, links, and scores match")
