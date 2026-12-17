import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  WEEKLY_PICKS_BUTTON,
  WEEKLY_PICKS_EXCLUDED_SLUGS,
  WEEKLY_PICKS_HEADLINE,
  WEEKLY_PICKS_LINE,
  weeklyPicksExcluded,
  withWeeklyPicksSource,
} from "../lib/weekly-grade-a-picks"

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

for (const slug of required) {
  assert.equal(weeklyPicksExcluded(slug), true, slug)
}
assert.equal(WEEKLY_PICKS_EXCLUDED_SLUGS.length, required.length)
assert.equal(weeklyPicksExcluded("sweetgreen"), false)
assert.equal(weeklyPicksExcluded(undefined), false)
assert.equal(weeklyPicksExcluded("applebees-grill-bar-mariners"), false)

assert.equal(WEEKLY_PICKS_HEADLINE, "Weekly NYC Grade A Picks")
assert.equal(
  WEEKLY_PICKS_LINE,
  "Every week: new Grade A inspections, new listings, and one neighborhood guide. Free. Unsubscribe anytime."
)
assert.equal(WEEKLY_PICKS_BUTTON, "Get the picks")
for (const line of [WEEKLY_PICKS_HEADLINE, WEEKLY_PICKS_LINE, WEEKLY_PICKS_BUTTON]) {
  assert.equal(line.includes("\u2014"), false, line)
  assert.equal(line.includes("\u2013"), false, line)
  assert.equal(line.includes(" -- "), false, line)
}

assert.equal(withWeeklyPicksSource("/", "home"), "/?source=home")
assert.equal(
  withWeeklyPicksSource("/restaurants/sweetgreen", "restaurant"),
  "/restaurants/sweetgreen?source=restaurant"
)
assert.equal(
  withWeeklyPicksSource("/nyc/brooklyn/williamsburg/healthy-restaurants", "neighborhood"),
  "/nyc/brooklyn/williamsburg/healthy-restaurants?source=neighborhood"
)
assert.equal(withWeeklyPicksSource("/?source=home", "home").length <= 200, true)
assert.equal(withWeeklyPicksSource("https://evil.example/restaurants/x", "restaurant"), "https://evil.example/restaurants/x")

const form = readFileSync(new URL("../components/newsletter-signup-form.tsx", import.meta.url), "utf8")
assert.match(form, /if \(result\.delivery\) track\("newsletter_signup", \{ source_path: source, delivery: result\.delivery \}\)/)
assert.match(form, /if \(result\.delivery && placement\) track\("newsletter_signup_submit", \{ placement \}\)/)
assert.match(form, /name="source_path"/)
assert.match(form, /subscribeNewsletter/)

const block = readFileSync(new URL("../components/weekly-grade-a-picks.tsx", import.meta.url), "utf8")
assert.match(block, /weeklyPicksExcluded\(slug\)/)
assert.match(block, /withWeeklyPicksSource\(sourcePath, placement\)/)
assert.match(block, /WEEKLY_PICKS_HEADLINE/)
assert.match(block, /placement=\{placement\}/)

const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8")
assert.match(home, /<WeeklyGradeAPicks placement="home" sourcePath="\/" \/>/)

const listing = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(listing, /weeklyPicksExcluded\(restaurant\.slug\)/)
assert.match(listing, /placement="restaurant"/)
assert.match(listing, /<NewsletterSignup sourcePath=\{`\/restaurants\/\$\{restaurant\.slug\}`\} \/>/)

const guides = readFileSync(new URL("../components/guide-layout.tsx", import.meta.url), "utf8")
assert.match(guides, /guide\.category === "Neighborhood Guides"/)
assert.match(guides, /weeklyPicksExcluded\(guide\.slug\)/)
assert.match(guides, /placement="neighborhood"/)
assert.match(guides, /headline="Grade A Eats This Week"/)

for (const file of [
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
  "../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx",
  "../app/nyc/[borough]/[neighborhood]/page.tsx",
  "../app/healthy-restaurants/page.tsx",
  "../app/healthy-restaurants/[diet-type]/page.tsx",
  "../components/grade-a-hub.tsx",
  "../components/neighborhood-diet-hub.tsx",
  "../components/neighborhood-restaurant-list.tsx",
]) {
  assert.match(readFileSync(new URL(file, import.meta.url), "utf8"), /<WeeklyGradeAPicks/, file)
}

const grades = readFileSync(new URL("../app/guides/nyc-health-grades-explained/page.tsx", import.meta.url), "utf8")
const breakfast = readFileSync(new URL("../app/guides/healthy-breakfast-nyc/page.tsx", import.meta.url), "utf8")
assert.equal(grades.includes("WeeklyGradeAPicks"), false)
assert.equal(breakfast.includes("WeeklyGradeAPicks"), false)
assert.equal(grades.includes("generateMetadata") || grades.includes("export const metadata") || grades.includes("title:"), true)

console.log("weekly grade a picks tests passed")
