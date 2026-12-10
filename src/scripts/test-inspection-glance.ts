import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  buildInspectionGlance,
  cleanInspectionAnswer,
  descriptionFacts,
  reduceInspectionRows,
} from "../lib/inspection-glance"
import { restaurantFaqs } from "../lib/restaurant-faq"
import { buildRestaurantSchema } from "../lib/schema"
import { restaurantListingDescription, restaurantListingTitle, TITLE_MAX } from "../lib/seo-titles"

const rows = [
  { inspection_date: "2025-11-15T00:00:00.000", score: "9", grade: "A", violation_code: "10F" },
  { inspection_date: "2025-11-15T00:00:00.000", score: "9", grade: "A", violation_code: "04L" },
  { inspection_date: "2024-06-01T00:00:00.000", score: "13", grade: "A", violation_code: "" },
  { inspection_date: "2023-01-02T00:00:00.000", score: "20", grade: "B", violation_code: "04N" },
  { inspection_date: "not-a-date", score: "4", grade: "A", violation_code: "10F" },
]
const series = reduceInspectionRows(rows, 5000)
assert.equal(series.truncated, false)
assert.equal(series.visits.length, 3)
assert.equal(series.visits[0].dateIso, "2025-11-15")
assert.equal(series.visits[0].score, 9)
assert.equal(series.visits[0].letter, "A")
assert.equal(series.visits[0].violations, 2)
assert.equal(series.visits[1].violations, 0)

const grouped = reduceInspectionRows([
  { inspection_date: "2026-11-28T00:00:00.000", score: "12", grade: "A", violations: "2" },
  { inspection_date: "2025-06-06T00:00:00.000", score: "12", grade: "A", violations: "4" },
], 100)
assert.equal(grouped.truncated, false)
assert.equal(grouped.visits.length, 2)
assert.equal(grouped.visits[0].violations, 2)
assert.equal(grouped.visits[0].score, 12)
assert.equal(grouped.visits[1].violations, 4)

const conflict = reduceInspectionRows([
  { inspection_date: "2025-01-01T00:00:00.000", score: "9", grade: "A", violation_code: "10F" },
  { inspection_date: "2025-01-01T00:00:00.000", score: "12", grade: "B", violation_code: "10F" },
], 5000)
assert.equal(conflict.visits[0].score, null)
assert.equal(conflict.visits[0].letter, null)
assert.equal(reduceInspectionRows(rows, 5).truncated, true)

const glance = buildInspectionGlance({
  grade: "A",
  score: 9,
  inspectionDate: "11/15/2025",
  visits: series.visits,
  inspectionCount: series.visits.length,
})
assert.equal(glance.statusLabel, "Grade A")
assert.equal(glance.score, 9)
assert.equal(glance.dateLabel, "Nov 15, 2025")
assert.equal(glance.inspectionCount, 3)
assert.equal(glance.trend, "better")
assert.equal(glance.previousScore, 13)
assert.equal(glance.latestViolations, 2)
assert.equal(
  glance.summary,
  "Latest NYC DOHMH inspection on Nov 15, 2025 scored 9 (Grade A), better than the previous inspection score of 13, across 3 inspections on record."
)
assert.equal(glance.history[0].line, "Nov 15, 2025 — score 9, Grade A, 2 violations")

const drifted = buildInspectionGlance({
  grade: "A",
  score: 9,
  inspectionDate: "11/15/2025",
  visits: [
    { dateIso: "2025-11-15", score: 12, letter: "B", gradePending: false, violations: 3 },
    { dateIso: "2024-06-01", score: 13, letter: "A", gradePending: false, violations: 1 },
  ],
  inspectionCount: 2,
})
assert.equal(drifted.score, 9)
assert.equal(drifted.history[0].line, "Nov 15, 2025 — score 9, Grade A, 3 violations")
assert.equal(drifted.previousScore, 13)
assert.equal(drifted.trend, "better")

const newerFile = buildInspectionGlance({
  grade: "A",
  score: 51,
  inspectionDate: "4/28/2026",
  visits: [
    { dateIso: "2026-08-25", score: 5, letter: null, gradePending: true, violations: 1 },
    { dateIso: "2026-08-18", score: 32, letter: null, gradePending: true, violations: 6 },
    { dateIso: "2026-04-28", score: 51, letter: null, gradePending: true, violations: 9 },
    { dateIso: "2026-02-03", score: 26, letter: "B", gradePending: false, violations: 6 },
  ],
  inspectionCount: 4,
})
assert.equal(newerFile.dateLabel, "Aug 25, 2026")
assert.equal(newerFile.score, 5)
assert.equal(newerFile.statusLabel, "Grade pending")
assert.equal(newerFile.previousScore, 32)
assert.equal(newerFile.trend, "better")
assert.match(newerFile.summary, /Aug 25, 2026 scored 5 \(grade pending\), better than the previous inspection score of 32, across 4 inspections/)
assert.deepEqual(descriptionFacts(newerFile), {
  dateLabel: "Aug 25, 2026",
  score: 5,
  gradeBit: "grade pending",
})
assert.equal(newerFile.history[0].line.startsWith("Aug 25, 2026"), true)
assert.doesNotMatch(glance.summary, /clean/i)
assert.equal(glance.summary.split(".").length, 2)

const same = buildInspectionGlance({
  grade: "A",
  score: 9,
  inspectionDate: "11/15/2025",
  visits: [
    { dateIso: "2025-11-15", score: 9, letter: "A", gradePending: false, violations: 1 },
    { dateIso: "2024-06-01", score: 9, letter: "A", gradePending: false, violations: 0 },
  ],
  inspectionCount: 2,
})
assert.equal(same.trend, "same")
assert.match(same.summary, /the same as the previous inspection score of 9/)

const pending = buildInspectionGlance({
  grade: "A",
  score: 9,
  inspectionDate: "3/4/2024",
  latestInspectionDate: "9/22/2026",
  latestInspectionScore: 25,
  visits: [
    { dateIso: "2026-09-22", score: 25, letter: null, gradePending: true, violations: 4 },
    { dateIso: "2024-03-04", score: 9, letter: "A", gradePending: false, violations: 1 },
  ],
  inspectionCount: 2,
})
assert.equal(pending.statusLabel, "Grade pending")
assert.equal(pending.score, 25)
assert.equal(pending.dateLabel, "Sep 22, 2026")
assert.equal(pending.trend, "worse")
assert.equal(pending.previousScore, 9)
assert.match(pending.summary, /scored 25 \(grade pending\), worse than the previous inspection score of 9/)
assert.doesNotMatch(pending.summary, /Grade A/)

const storedOnly = buildInspectionGlance({
  grade: "Z",
  score: 20,
  inspectionDate: "9/1/2026",
  visits: null,
  inspectionCount: null,
})
assert.equal(storedOnly.statusLabel, "Grade pending")
assert.equal(storedOnly.inspectionCount, null)
assert.equal(storedOnly.inspectionCountLabel, "Not in the record we store")
assert.equal(storedOnly.trend, null)
assert.match(storedOnly.summary, /Sep 1, 2026 scored 20 \(grade pending\)/)
assert.doesNotMatch(storedOnly.summary, /across/)
assert.equal(storedOnly.history.length, 0)

const pendingFromDb = buildInspectionGlance({
  grade: "A",
  score: 9,
  inspectionDate: "3/4/2024",
  latestInspectionDate: "9/22/2026",
  latestInspectionScore: 25,
  visits: null,
  inspectionCount: null,
})
assert.equal(pendingFromDb.trend, "worse")
assert.equal(pendingFromDb.previousScore, 9)
assert.equal(pendingFromDb.inspectionCount, null)

const emptyFile = buildInspectionGlance({
  grade: "A",
  score: 9,
  inspectionDate: "11/15/2025",
  visits: [],
  inspectionCount: 0,
})
assert.equal(emptyFile.inspectionCount, null)
assert.doesNotMatch(emptyFile.summary, /0 inspections/)

const none = buildInspectionGlance({
  grade: null,
  score: null,
  inspectionDate: null,
  visits: null,
  inspectionCount: null,
})
assert.equal(none.statusLabel, "No grade on file")
assert.equal(none.summary, "No NYC DOHMH inspection date or score is stored for this listing.")

const host = buildInspectionGlance({
  grade: "A",
  score: 11,
  inspectionDate: "10/2/2025",
  visits: null,
  inspectionCount: null,
  hostPermit: true,
})
assert.match(host.summary, /host kitchen permit/)
assert.match(host.summary, /Oct 2, 2025 scored 11 \(Grade A\)/)
const hostAnswer = cleanInspectionAnswer("The Heavy Plate", host.summary, true)
assert.match(hostAnswer, /not a separate The Heavy Plate inspection/)
assert.match(hostAnswer, /not a verdict that the restaurant is clean/)
assert.ok(hostAnswer.startsWith(host.summary))

const answer = cleanInspectionAnswer("Annapurna Bhavan", glance.summary, false)
assert.ok(answer.startsWith(glance.summary))
assert.match(answer, /not a verdict that the restaurant is clean/)
assert.doesNotMatch(answer, /AggregateRating|delicious|tasty/)

const faqs = restaurantFaqs({
  name: "Annapurna Bhavan",
  grade: "A",
  score: 9,
  inspectionDate: "11/15/2025",
  address: "10 Main St",
  neighborhood: "Murray Hill",
  borough: "Manhattan",
  dietaryTags: null,
  workingHours: null,
  rating: null,
  reviews: 0,
  dataMonth: "December 2026",
  nearby: [],
  inspectionCamis: "41300000",
  inspectionGlance: glance,
})
const clean = faqs.find((faq) => faq.question === "Is Annapurna Bhavan clean?")
assert.ok(clean)
assert.equal(clean.answer, answer)
assert.equal(faqs.filter((faq) => faq.question === "Is Annapurna Bhavan clean?").length, 1)

const thin = restaurantFaqs({
  name: "No Record Cafe",
  grade: null,
  score: null,
  inspectionDate: null,
  address: null,
  neighborhood: null,
  borough: null,
  dietaryTags: null,
  workingHours: null,
  rating: null,
  reviews: 0,
  dataMonth: "December 2026",
  nearby: [],
})
assert.equal(thin.length, 1)
assert.equal(thin[0].question, "Is No Record Cafe clean?")

const names = [
  "Annapurna Bhavan",
  "Charcoal Grill & Modern Buffet",
  "Overthrow Hospitality",
  "Ki Omakase",
  "Tanner Smith's",
  "Juke Box Juice & Salads",
]
for (const name of names) {
  for (const grade of [null, "A", "Z", "N"]) {
    const title = restaurantListingTitle({
      name,
      neighborhood: "Murray Hill",
      borough: "Manhattan",
      grade,
      inspectionDate: "11/15/2025",
      type: "Restaurant",
      snapshot: new Date("2026-12-07T00:00:00Z"),
    })
    assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
    assert.ok(title.startsWith(name.slice(0, 12)), title)
    assert.equal(title.includes("Eat Real Food NYC"), false, title)
    if (grade === "A") assert.match(title, /Grade A/)
    else assert.doesNotMatch(title, /Grade [ABCZNP]/)
    const description = restaurantListingDescription({
      name,
      type: null,
      address: null,
      neighborhood: "Murray Hill",
      borough: "Manhattan",
      grade,
      score: grade ? 9 : null,
      inspectionDate: grade ? "11/15/2025" : null,
      rating: 4.5,
      reviews: 100,
      tags: [],
    })
    assert.ok(description.length <= 155, `${description.length}: ${description}`)
    assert.ok(description.startsWith(name), description)
    assert.doesNotMatch(description, /google|stars/i)
    if (grade === "A") assert.match(description, /\(Grade A\)/)
    if (grade === "Z" || grade === "N") assert.match(description, /\(grade pending\)/)
  }
}

const schema = buildRestaurantSchema({
  name: "Annapurna Bhavan",
  slug: "annapurna-bhavan",
  address: "10 Main St",
  city: "New York",
  state: "NY",
  latitude: 40.7,
  longitude: -73.9,
  phone: null,
  website: null,
  type: "Indian",
  rating: 4.5,
  reviews: 1515,
  inspection_grade: "A",
  inspection_score: 9,
  inspection_date: "11/15/2025",
  inspection_camis: "41300000",
  updated_at: "2026-12-07T00:00:00.000Z",
})
const schemaJson = JSON.stringify(schema)
assert.equal(schemaJson.includes("AggregateRating"), false)
assert.equal(schemaJson.includes("\"Review\""), false)

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const glanceSource = readFileSync(new URL("../components/inspection-glance.tsx", import.meta.url), "utf8")
assert.match(glanceSource, /Inspection review at a glance/)
assert.match(page, /InspectionGlanceBlock/)
assert.match(page, /inspectionGlance: glance/)
assert.equal(page.includes("AggregateRating"), false)
assert.equal(page.includes("buildReviewSchema"), false)
assert.equal(page.includes("buildReviewAggregateRating"), false)

const bonyFaqs = restaurantFaqs({
  name: "BONY\u2019s fidi deli",
  slug: "bonys-fidi-deli",
  grade: "A",
  score: 8,
  inspectionDate: "12/10/2024",
  address: "40 Exchange Pl, New York, NY 10005",
  neighborhood: "Financial District",
  borough: "Manhattan",
  dietaryTags: null,
  workingHours: null,
  rating: 4.7,
  reviews: 44,
  dataMonth: "December 2026",
  nearby: [],
  inspectionCamis: "50102700",
  visits: [{ dateIso: "2024-12-10", score: 8, letter: "A" }],
})
const bonyGradeFaq = bonyFaqs.find((faq) => faq.question.startsWith("What is"))
assert.match(bonyGradeFaq?.answer ?? "", /No NYC DOHMH inspection on file yet/)
assert.match(bonyGradeFaq?.answer ?? "", /CAMIS 50189225/)
assert.doesNotMatch(bonyGradeFaq?.answer ?? "", /Grade A/)
assert.equal(bonyFaqs.some((faq) => faq.question.startsWith("When was")), false)
assert.equal(bonyFaqs.some((faq) => faq.question.startsWith("What does a score")), false)
assert.match(bonyFaqs.find((faq) => faq.question.startsWith("How is"))?.answer ?? "", /4\.7\/5 from 44 Google reviews/)

console.log("inspection glance tests passed")
