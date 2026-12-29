import assert from "node:assert/strict"
import { currentInspectionStatus, displayedGradeCode } from "../lib/current-inspection-status"
import {
  FROZEN_CHARCOAL_CAMIS,
  FROZEN_OUTPUT_PATHS,
  FROZEN_PRODUCTION_TODAY,
  FROZEN_UNTIL,
  americaNewYorkDay,
  frozenCtrListingSlug,
  frozenCtrOutputPath,
  frozenCtrOutputsActive,
} from "../lib/frozen-ctr-pages"
import { isCurrentGradeA } from "../lib/latest-city-inspection"
import { applyLatestCityInspection } from "../lib/listing-inspection"
import { restaurantListingTitle } from "../lib/seo-titles"
import { breakfastGuideTitle, boroughHubTitle, manhattanHubDescription } from "../lib/seo-titles"

assert.equal(FROZEN_UNTIL, "2027-01-11")
assert.equal(FROZEN_OUTPUT_PATHS.length, 4)

const today = new Date("2026-12-29T15:00:00Z")
const lastFrozenMorning = new Date("2027-01-11T04:59:00Z")
const expiryMorning = new Date("2027-01-11T05:00:00Z")

assert.equal(americaNewYorkDay(today), "2026-12-29")
assert.equal(frozenCtrOutputsActive(today), true)
assert.equal(americaNewYorkDay(lastFrozenMorning), "2027-01-10")
assert.equal(frozenCtrOutputsActive(lastFrozenMorning), true)
assert.equal(americaNewYorkDay(expiryMorning), "2027-01-11")
assert.equal(frozenCtrOutputsActive(expiryMorning), false)

for (const path of FROZEN_OUTPUT_PATHS) {
  assert.equal(frozenCtrOutputPath(path, today), true, `${path} stays frozen today`)
  assert.equal(frozenCtrOutputPath(path, expiryMorning), false, `${path} switches on 11 January`)
}
assert.equal(frozenCtrOutputPath("/restaurants/fuel-health-food-ii", today), false)
assert.equal(frozenCtrListingSlug("charcoal-grill-modern-buffet", today), true)
assert.equal(frozenCtrListingSlug("charcoal-grill-modern-buffet", expiryMorning), false)

const charcoalStored = {
  slug: "charcoal-grill-modern-buffet",
  name: "Charcoal Grill & Modern Buffet",
  borough: "Queens",
  address: "133-40 79th St, Howard Beach, NY 11414",
  inspection_grade: "C",
  inspection_score: 41,
  inspection_date: "8/17/2026",
  inspection_camis: FROZEN_CHARCOAL_CAMIS,
}

const frozenStatus = currentInspectionStatus(charcoalStored)
if (frozenCtrOutputsActive()) {
  assert.equal(frozenStatus.status, "C", "frozen charcoal keeps production Grade C")
  assert.equal(frozenStatus.score, 41)
  assert.equal(displayedGradeCode(charcoalStored), "C")
  const frozenTitle = restaurantListingTitle({
    name: charcoalStored.name,
    neighborhood: "Ozone Park",
    borough: "Queens",
    grade: frozenStatus.status,
    inspectionDate: charcoalStored.inspection_date,
    type: null,
    snapshot: new Date("2026-12-23T00:00:00Z"),
  })
  assert.equal(frozenTitle, FROZEN_PRODUCTION_TODAY.charcoalTitle)
} else {
  assert.equal(frozenStatus.status, "grade pending", "after expiry charcoal uses the latest city visit")
}

const liveCharcoal = applyLatestCityInspection({ ...charcoalStored, slug: "not-frozen-charcoal" })
const liveStatus = currentInspectionStatus({
  ...liveCharcoal,
  slug: "not-frozen-charcoal",
  productionInspection: false,
})
assert.equal(liveStatus.status, "grade pending", "after the extract overlay the latest visit has no letter")
assert.equal(liveStatus.score, 5)
assert.equal(liveStatus.dateIso, "2026-12-14")

const storedA = {
  slug: "fuel-health-food-ii",
  name: "Fuel Health Food II",
  borough: "Brooklyn",
  address: "7004 3rd Ave, Brooklyn, NY 11209",
  inspection_grade: "A",
  inspection_score: 2,
  inspection_date: "7/15/2025",
  inspection_camis: null as string | null,
}
assert.equal(isCurrentGradeA(storedA, { production: true }), true, "production Grade A keeps a stored A")
assert.equal(isCurrentGradeA(storedA), false, "latest-inspection-wins drops that stored A")

assert.equal(
  breakfastGuideTitle(FROZEN_PRODUCTION_TODAY.breakfastGradeA),
  "Healthy Breakfast Near Me in NYC: 321 Grade A by 8 AM"
)
assert.equal(
  boroughHubTitle("Manhattan", FROZEN_PRODUCTION_TODAY.manhattanGradeA, 2026, FROZEN_PRODUCTION_TODAY.manhattanListed),
  "Healthy Restaurants in Manhattan: 762 Grade A of 1,170"
)
assert.equal(
  manhattanHubDescription(FROZEN_PRODUCTION_TODAY.manhattanListed, FROZEN_PRODUCTION_TODAY.manhattanGradeA),
  "Browse 1,170 Manhattan restaurants by official NYC Grade A, diet and neighborhood. 762 hold Grade A."
)

async function productionHtml(path: string): Promise<string | null> {
  try {
    const response = await fetch(`https://www.eatrealfoodnyc.com${path}`, {
      headers: { "User-Agent": "eatrealfoodnyc-frozen-ctr-test" },
    })
    if (!response.ok) return null
    return await response.text()
  } catch {
    return null
  }
}

async function assertProductionToday() {
  if (!frozenCtrOutputsActive()) return
  const charcoal = await productionHtml("/restaurants/charcoal-grill-modern-buffet")
  const grades = await productionHtml("/guides/nyc-health-grades-explained")
  const breakfast = await productionHtml("/guides/healthy-breakfast-nyc")
  const manhattan = await productionHtml("/nyc/manhattan/healthy-restaurants")
  if (!charcoal || !grades || !breakfast || !manhattan) {
    console.log("production pages were not reachable; local frozen outputs still match the recorded production figures")
    return
  }
  assert.match(charcoal, /<title>Charcoal Grill &amp; Modern Buffet Reviews &amp; Health Grade C/)
  assert.match(charcoal, /Last inspected Aug 17, 2026, score 41 \(Grade C\)/)
  assert.match(grades, />1,527<\/p><p class="eyebrow mt-2"[^>]*>Grade A among published listings/)
  assert.match(grades, />2,362<\/p><p class="eyebrow mt-2"[^>]*>Published listings/)
  assert.match(breakfast, /<title>Healthy Breakfast Near Me in NYC: 321 Grade A by 8 AM/)
  assert.match(manhattan, /<title>Healthy Restaurants in Manhattan: 762 Grade A of 1,170/)
  assert.match(manhattan, /Browse 1,170 Manhattan restaurants by official NYC Grade A, diet and neighborhood. 762 hold Grade A./)
}

assertProductionToday()
  .then(() => {
    console.log("frozen CTR page tests passed")
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
