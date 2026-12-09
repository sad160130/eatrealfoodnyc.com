import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { restaurantCapsule } from "../lib/answer-capsule"
import { restaurantFaqs } from "../lib/restaurant-faq"
import { buildRestaurantSchema } from "../lib/schema"
import {
  officialBadgeLead,
  officialFaqGradeAnswer,
  officialGradeFacts,
  officialLede,
  officialListingOpening,
  officialRecordSentence,
  sourceRecordLabel,
} from "../lib/official-grade"

const dirt = officialGradeFacts({
  grade: "A",
  camis: "50016891",
  score: 7,
  inspectionDate: "11/12/2025",
})
assert.ok(dirt)
assert.equal(dirt.dateLong, "November 12, 2025")
assert.equal(dirt.dateIso, "2025-11-12")
assert.equal(
  officialLede("Dirt Candy", "Lower East Side, Manhattan", dirt),
  "Dirt Candy in Lower East Side, Manhattan holds an official NYC DOHMH Grade A (score 7, inspected November 12, 2025)."
)
assert.equal(
  officialRecordSentence("Dirt Candy", dirt),
  "Official NYC DOHMH record: Dirt Candy received Grade A, score 7, on its November 12, 2025 inspection."
)
assert.equal(
  officialFaqGradeAnswer(dirt),
  "Official NYC DOHMH Grade A, score 7, from its November 12, 2025 inspection."
)
assert.equal(
  officialBadgeLead("Dirt Candy", dirt),
  "Dirt Candy currently holds an official NYC DOHMH Grade A (score 7, inspected November 12, 2025). The badge is free and updates when the grade does."
)
assert.equal(sourceRecordLabel(dirt.camis), "Source: NYC Open Data record, CAMIS 50016891")

const lede = restaurantCapsule({
  name: "Dirt Candy",
  neighborhood: "Lower East Side",
  borough: "Manhattan",
  grade: "A",
  score: 7,
  inspectionDate: "11/12/2025",
  tags: ["vegan"],
  address: "86 Allen St",
  type: "Vegetarian",
  inspectionCamis: "50016891",
})
assert.equal(
  lede,
  "Dirt Candy, a vegetarian restaurant at 86 Allen St in Lower East Side, Manhattan, holds an official NYC DOHMH Grade A (score 7, inspected November 12, 2025)."
)
assert.equal(
  officialListingOpening({
    name: "Dirt Candy",
    place: "Lower East Side, Manhattan",
    type: "Vegetarian",
    address: "86 Allen St",
    facts: dirt,
  }),
  lede
)
assert.match(lede, /vegetarian/)
assert.match(lede, /86 Allen St/)
assert.match(lede, /Grade A/)

const genericType = officialListingOpening({
  name: "Little Canal",
  place: "Chinatown, Manhattan",
  type: "Restaurant",
  address: "26 Canal St",
  facts: dirt,
})
assert.equal(
  genericType,
  "Little Canal at 26 Canal St in Chinatown, Manhattan holds an official NYC DOHMH Grade A (score 7, inspected November 12, 2025)."
)
assert.equal(genericType.includes("restaurant restaurant"), false)
assert.match(
  officialListingOpening({
    name: "Little Canal",
    place: "Chinatown, Manhattan",
    type: "Chinese Restaurant",
    address: "26 Canal St",
    facts: dirt,
  }),
  /a chinese restaurant at 26 Canal St/
)
assert.match(genericType, /holds an official NYC DOHMH Grade A \(score 7, inspected November 12, 2025\)/)

const pending = restaurantCapsule({
  name: "Pending Place",
  neighborhood: "Chelsea",
  borough: "Manhattan",
  grade: "Z",
  score: 20,
  inspectionDate: "9/1/2026",
  tags: [],
  address: null,
  type: null,
  inspectionCamis: "50000001",
})
assert.equal(pending.toLowerCase().includes("official"), false)
assert.equal(officialGradeFacts({ grade: "Z", camis: "50000001", score: 20, inspectionDate: "9/1/2026" }), null)
assert.equal(officialGradeFacts({ grade: "N", camis: "50000001", score: 2, inspectionDate: "9/1/2026" }), null)
assert.equal(officialGradeFacts({ grade: "A", camis: "  ", score: 2, inspectionDate: "9/1/2026" }), null)
assert.equal(
  officialGradeFacts({
    grade: "A",
    camis: "50156850",
    score: 11,
    inspectionDate: "10/2/2025",
    attribution: "inspected_under_host_kitchen_permit",
  }),
  null
)

const faqs = restaurantFaqs({
  name: "Dirt Candy",
  grade: "A",
  score: 7,
  inspectionDate: "11/12/2025",
  address: "86 Allen St",
  neighborhood: "Lower East Side",
  borough: "Manhattan",
  dietaryTags: "vegan",
  workingHours: null,
  rating: 4.5,
  reviews: 1515,
  dataMonth: "November 2026",
  nearby: [],
  inspectionCamis: "50016891",
})
assert.equal(faqs[0].question, "What is Dirt Candy's NYC health inspection grade?")
assert.equal(faqs[0].answer, "Official NYC DOHMH Grade A, score 7, from its November 12, 2025 inspection.")

const pendingFaqs = restaurantFaqs({
  name: "Pending Place",
  grade: "Z",
  score: 20,
  inspectionDate: "9/1/2026",
  address: "1 Main St",
  neighborhood: "Chelsea",
  borough: "Manhattan",
  dietaryTags: null,
  workingHours: null,
  rating: null,
  reviews: 0,
  dataMonth: "November 2026",
  nearby: [],
  inspectionCamis: "50000001",
})
assert.equal(pendingFaqs[0].answer.toLowerCase().includes("official"), false)

const schema = buildRestaurantSchema({
  name: "Dirt Candy",
  slug: "dirt-candy",
  address: "86 Allen St",
  city: "New York",
  state: "NY",
  latitude: 40.7,
  longitude: -73.9,
  phone: null,
  website: null,
  type: "Vegetarian",
  rating: 4.5,
  reviews: 1515,
  inspection_grade: "A",
  inspection_score: 7,
  inspection_date: "11/12/2025",
  inspection_camis: "50016891",
  updated_at: "2026-12-02T00:00:00.000Z",
})
const gradeProperty = schema.additionalProperty.find((row) => row.value === "NYC DOHMH Grade A")
assert.equal(gradeProperty?.name, "Official NYC DOHMH inspection grade")
assert.ok(schema.additionalProperty.some((row) => row.name === "NYC DOHMH inspection score" && row.value === "7"))
assert.ok(schema.additionalProperty.some((row) => row.name === "NYC DOHMH inspection date" && row.value === "2025-11-12"))
assert.ok(schema.additionalProperty.some((row) => row.name === "NYC Health Inspection Score" && row.value === 7))

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(page, /id: "official-grade"/)
assert.match(page, /Official NYC DOHMH Grade \$\{official\.grade\}/)
assert.match(page, /label=\{gradeSourceLabel\}/)
const gradeAt = page.indexOf('dt className="eyebrow">Grade')
const factBox = page.slice(gradeAt, page.indexOf("Score", gradeAt))
assert.match(factBox, /<OfficialGradeLink/)
assert.equal(factBox.includes("gradeSourceLabel"), false)

const card = readFileSync(new URL("../components/restaurant-card.tsx", import.meta.url), "utf8")
assert.match(card, /gradeLinkLabel/)
assert.equal(card.includes('label="NYC DOHMH grade"'), false)
const gradeHub = readFileSync(new URL("../components/grade-a-hub.tsx", import.meta.url), "utf8")
assert.match(gradeHub, /gradeLinkLabel="NYC DOHMH grade"/)
const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8")
assert.equal(home.includes('gradeLinkLabel="NYC DOHMH grade"'), false)

const badge = readFileSync(new URL("../app/restaurants/[slug]/badge/page.tsx", import.meta.url), "utf8")
assert.match(badge, /officialBadgeLead/)
assert.match(badge, /path: `\/restaurants\/\$\{slug\}`/)

console.log("official grade token tests passed")
