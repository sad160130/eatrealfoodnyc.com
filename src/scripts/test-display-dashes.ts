import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { normalizeDisplayDashes, visiblePlaque, PENDING_PLAQUE } from "../lib/display-dashes"
import { presentGrade } from "../lib/grade-display"
import { notYetInspectedPresentation } from "../lib/inspection-correction"
import { WEEKLY_PICKS_EXCLUDED_SLUGS, weeklyPicksExcluded } from "../lib/weekly-grade-a-picks"

const EN = "\u2013"
const EM = "\u2014"

assert.equal(normalizeDisplayDashes(`Souvlaki GR ${EN} Midtown West`), "Souvlaki GR - Midtown West")
assert.equal(
  normalizeDisplayDashes(`TAP Brazilian Café ${EN} 100% Gluten-Free`),
  "TAP Brazilian Café - 100% Gluten-Free"
)
assert.equal(normalizeDisplayDashes(`0${EN}13`), "0 to 13")
assert.equal(normalizeDisplayDashes(`14${EN}27`), "14 to 27")
assert.equal(normalizeDisplayDashes(`A covers 0${EM}13 points`), "A covers 0 to 13 points")
assert.equal(normalizeDisplayDashes("Grade A"), "Grade A")

assert.equal(visiblePlaque(EN), PENDING_PLAQUE)
assert.equal(visiblePlaque(EM), PENDING_PLAQUE)
assert.equal(visiblePlaque("A"), "A")
assert.equal(PENDING_PLAQUE, "N/A")

assert.equal(presentGrade("Z").plaque, EN)
assert.equal(presentGrade("P").plaque, EN)
assert.equal(presentGrade(null).plaque, EN)
assert.equal(presentGrade("A").plaque, "A")
assert.equal(notYetInspectedPresentation("BONY's fidi deli", "50189225").plaque, EN)

const required = [
  "annapurna-bhavan",
  "charcoal-grill-modern-buffet",
  "tonys-di-napoli",
  "bonys-fidi-deli",
  "boon-dee-moo-ka-ta-thai-bbq",
  "overthrow-hospitality",
  "akino",
  "nomad",
  "astro",
  "nyc-health-grades-explained",
  "healthy-breakfast-nyc",
]
assert.deepEqual([...WEEKLY_PICKS_EXCLUDED_SLUGS], required)
for (const slug of required) assert.equal(weeklyPicksExcluded(slug), true, slug)

const restaurantPage = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const grades = readFileSync(new URL("../app/guides/nyc-health-grades-explained/page.tsx", import.meta.url), "utf8")
const breakfast = readFileSync(new URL("../app/guides/healthy-breakfast-nyc/page.tsx", import.meta.url), "utf8")
const card = readFileSync(new URL("../components/restaurant-card.tsx", import.meta.url), "utf8")
assert.equal(restaurantPage.includes("normalizeDisplayDashes"), false)
assert.equal(restaurantPage.includes("visiblePlaque"), false)
assert.match(restaurantPage, /presentGrade\(/)
assert.match(restaurantPage, /0\u201313/)
assert.equal(grades.includes("normalizeDisplayDashes"), false)
assert.match(grades, /0\u201313/)
assert.equal(breakfast.includes("normalizeDisplayDashes"), false)
assert.equal(breakfast.includes("visiblePlaque"), false)
assert.match(card, /normalizeDisplayDashes/)
assert.match(card, /visiblePlaque/)

console.log("display dash tests passed")
