import assert from "node:assert/strict"
import { KOSHER_CERTIFICATIONS, kosherCertification } from "../data/kosher-certifications"
import {
  effectiveDietaryTags,
  kosherFaqAnswer,
  listingHasEffectiveTag,
} from "../lib/kosher-tag"
import { restaurantFaqs } from "../lib/restaurant-faq"

assert.equal(Object.keys(KOSHER_CERTIFICATIONS).length, 65)
assert.equal(kosherCertification("2nd-ave-deli-kips")?.agency, "Rabbi Zev Schwarcz")
assert.equal(kosherCertification("russ-daughters-cafe"), null)
assert.equal(kosherCertification("katzs-delicatessen"), null)

assert.deepEqual(
  effectiveDietaryTags("2nd-ave-deli-kips", "kosher|vegetarian"),
  ["kosher", "vegetarian"]
)
assert.deepEqual(
  effectiveDietaryTags("russ-daughters-cafe", "kosher"),
  []
)
assert.deepEqual(
  effectiveDietaryTags("katzs-delicatessen", "kosher|vegetarian"),
  ["vegetarian"]
)
assert.equal(listingHasEffectiveTag("russ-daughters-cafe", "kosher", "kosher"), false)
assert.equal(listingHasEffectiveTag("2nd-ave-deli-kips", "kosher", "kosher"), true)

const keptFaqs = restaurantFaqs({
  name: "2nd Ave Deli",
  slug: "2nd-ave-deli-kips",
  grade: "A",
  score: 10,
  inspectionDate: "1/1/2026",
  address: "162 E 33rd St",
  neighborhood: "Kips Bay",
  borough: "Manhattan",
  dietaryTags: "kosher",
  workingHours: null,
  rating: 4.5,
  reviews: 100,
  dataMonth: "January 2027",
  nearby: [],
})
const keptKosher = keptFaqs.find((faq) => faq.question === "Is 2nd Ave Deli kosher?")
assert.ok(keptKosher)
assert.equal(
  keptKosher?.answer,
  kosherFaqAnswer("2nd Ave Deli", "Rabbi Zev Schwarcz")
)
assert.equal(keptFaqs.some((faq) => faq.answer.includes("We tag it kosher")), false)

const removedFaqs = restaurantFaqs({
  name: "Russ & Daughters Cafe",
  slug: "russ-daughters-cafe",
  grade: "A",
  score: 11,
  inspectionDate: "12/29/2025",
  address: "127 Orchard St",
  neighborhood: "Lower East Side",
  borough: "Manhattan",
  dietaryTags: "kosher",
  workingHours: null,
  rating: 4.6,
  reviews: 3569,
  dataMonth: "January 2027",
  nearby: [],
})
assert.equal(removedFaqs.some((faq) => /kosher/i.test(faq.question)), false)
assert.equal(removedFaqs.some((faq) => faq.answer.includes("We tag it kosher")), false)

for (const entry of Object.values(KOSHER_CERTIFICATIONS)) {
  assert.equal(entry.checkedOn, "2027-01-01")
  assert.ok(entry.agency.length > 0)
  assert.ok(entry.sourceUrl.startsWith("http"))
  assert.equal(/[\u2013\u2014]/.test(entry.agency + entry.sourceNote + entry.name), false)
}

console.log("test-kosher-tag: ok")
