import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dietCapsule, neighborhoodCapsule, restaurantCapsule, wordCount } from "../lib/answer-capsule"
import { DIET_HUB_CROSSLINKS, getListingHubLinks } from "../lib/internal-links"

function expectRange(label: string, text: string) {
  const words = wordCount(text)
  assert.ok(words >= 25 && words <= 45, `${label} is ${words} words: ${text}`)
}

const graded = restaurantCapsule({
  name: "Joe's Pizza",
  neighborhood: "SoHo",
  borough: "Manhattan",
  grade: "A",
  score: 9,
  inspectionDate: "2026-03-02",
  tags: ["Vegetarian"],
  address: "7 Carmine Street, New York, NY",
  type: "Pizza",
})
expectRange("graded", graded)
assert.ok(graded.includes("Grade A"))
assert.ok(graded.includes("score 9"))
assert.ok(graded.includes("Mar 2026"))
assert.ok(!graded.toLowerCase().includes("highly acclaimed"))

const hostKitchen = restaurantCapsule({
  name: "The Heavy Plate",
  neighborhood: "Midtown East",
  borough: "Manhattan",
  grade: "A",
  score: 11,
  inspectionDate: "10/2/2025",
  tags: [],
  address: "800 Third Avenue, New York, NY 10022",
  type: null,
  inspectionAttribution: "inspected_under_host_kitchen_permit",
  inspectionCamis: "50156850",
  inspectionPermitDba: "WONDER",
})
expectRange("host kitchen", hostKitchen)
assert.match(hostKitchen, /inspected under WONDER's host kitchen permit, CAMIS 50156850/)
assert.match(hostKitchen, /which holds NYC DOHMH Grade A/)
assert.doesNotMatch(hostKitchen, /The Heavy Plate holds/)
assert.doesNotMatch(hostKitchen, /The Heavy Plate was inspected/)

const bare = restaurantCapsule({
  name: "Corner Spot",
  neighborhood: "Astoria",
  borough: "Queens",
  grade: null,
  score: null,
  inspectionDate: null,
  tags: [],
  address: "1 30th Avenue, Astoria, NY",
  type: null,
})
expectRange("bare", bare)
assert.ok(bare.includes("no NYC DOHMH grade matched"))
assert.ok(!bare.includes("Grade A"))

const hood = neighborhoodCapsule({
  neighborhood: "SoHo",
  count: 20,
  graded: 12,
  gradeA: 9,
  latestMonth: "Mar 2026",
  tagged: 8,
})
expectRange("hood", hood)
assert.ok(hood.includes("12"))
assert.ok(hood.includes("Grade A"))
assert.ok(hood.includes("Mar 2026"))

const emptyHood = neighborhoodCapsule({
  neighborhood: "Tottenville",
  count: 4,
  graded: 0,
  gradeA: 0,
  latestMonth: null,
  tagged: 0,
})
expectRange("empty hood", emptyHood)
assert.ok(emptyHood.includes("None has a matched"))

const diet = dietCapsule({
  label: "Vegan",
  count: 32,
  gradeA: 10,
  gradeB: 2,
  gradeC: 1,
  latestMonth: "Jan 2026",
})
expectRange("diet", diet)
assert.ok(diet.includes("10 A"))
assert.ok(diet.includes("2 B"))
assert.ok(diet.includes("1 C"))

const kosher = dietCapsule({
  label: "Kosher",
  count: 82,
  gradeA: 61,
  gradeB: 9,
  gradeC: 0,
  latestMonth: "November 2026",
})
expectRange("kosher opening", kosher)
assert.ok(kosher.startsWith("82 kosher restaurants are published"))
assert.ok(kosher.includes("61 A"))
assert.ok(kosher.includes("9 B"))
assert.ok(kosher.includes("0 C"))
assert.equal(kosher.includes("dining guide"), false)

const dietPage = readFileSync(new URL("../app/healthy-restaurants/[diet-type]/page.tsx", import.meta.url), "utf8")
const guideLinkAt = dietPage.indexOf('href="/guides/kosher-dining-nyc-guide"')
const anchorAt = dietPage.indexOf("kosher restaurants in NYC")
assert.ok(guideLinkAt > 0 && anchorAt > guideLinkAt, "the grades page links to the guide with the citywide anchor")
assert.match(dietPage, /kosherHealthGradesDescription/)
assert.match(dietPage, /Published kosher listings/)
assert.doesNotMatch(dietPage, /best kosher restaurants/i)
assert.doesNotMatch(dietPage, /top kosher restaurants/i)
assert.match(dietPage, /THIN_DIET_DATA_DATE = new Set\(\["keto", "paleo", "raw-food"\]\)/)
assert.doesNotMatch(dietPage, /dateModified: new Date\(/)

const guidePage = readFileSync(new URL("../app/guides/kosher-dining-nyc-guide/page.tsx", import.meta.url), "utf8")
assert.match(guidePage, /publishedIn\(count, "NYC"\)/)
assert.match(guidePage, /id="kosher-restaurants-manhattan"/)
assert.match(guidePage, /id="kosher-restaurants-brooklyn"/)
assert.match(guidePage, /Kosher restaurants in Manhattan/)
assert.match(guidePage, /getSiteStats\(\)/)
assert.match(guidePage, /recordDate=\{siteStats\.dataAsOfLabel\}/)
assert.doesNotMatch(guidePage, /new Date\(\)/)
assert.doesNotMatch(guidePage, /November 13, 2026/)

const neighborhoodHub = readFileSync(new URL("../components/neighborhood-diet-hub.tsx", import.meta.url), "utf8")
assert.match(neighborhoodHub, /kosherNeighborhoodTitle/)
assert.match(neighborhoodHub, /all kosher restaurants in NYC/)
assert.match(neighborhoodHub, /\/guides\/kosher-dining-nyc-guide/)

const kosherLinks = getListingHubLinks(
  { slug: "cafe-kosher", borough: "Manhattan", neighborhood: "Midtown", dietary_tags: "kosher" },
  new Set(),
)
const kosherGuide = kosherLinks.find(([, href]) => href === "/guides/kosher-dining-nyc-guide")
assert.ok(kosherGuide, kosherLinks.map(([anchor]) => anchor).join(" | "))
assert.match(kosherGuide[0], /^(kosher restaurants in NYC|kosher restaurants|kosher dining|kosher dining in NYC)$/)
assert.equal(kosherLinks.some(([, href]) => href === "/healthy-restaurants/kosher"), false)
const veganLinks = getListingHubLinks(
  { slug: "cafe-vegan", borough: "Manhattan", neighborhood: "Midtown", dietary_tags: "vegan" },
  new Set(),
)
assert.equal(veganLinks.some(([, href]) => href === "/healthy-restaurants/vegan"), true)
const wholeFoodsKosher = DIET_HUB_CROSSLINKS["whole-foods"].find(([, href]) => href.includes("kosher"))
assert.deepEqual(wholeFoodsKosher, ["kosher restaurants in NYC", "/guides/kosher-dining-nyc-guide"])

console.log("answer capsule tests passed")
