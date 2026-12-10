import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildRestaurantSchema } from "../lib/schema"
import { currentInspectionStatus, displayedGradeCode } from "../lib/current-inspection-status"
import { isCurrentGradeA } from "../lib/latest-city-inspection"
import { getBoroughContextualLinks } from "../lib/internal-links"
import { buildInspectionGlance } from "../lib/inspection-glance"

const historyOnly = currentInspectionStatus({
  inspection_grade: "A",
  inspection_score: 5,
  inspection_date: "9/8/2022",
  inspection_camis: "50110049",
  visits: [
    { dateIso: "2025-01-15", score: 25, letter: null },
    { dateIso: "2023-04-18", score: 23, letter: null },
    { dateIso: "2022-09-08", score: 5, letter: "A" },
  ],
})
assert.equal(historyOnly.status, "grade pending")
assert.equal(historyOnly.score, 25)
assert.equal(historyOnly.dateIso, "2025-01-15")
assert.equal(historyOnly.pendingNewer, true)
assert.equal(historyOnly.pendingLine, "Latest city inspection: Jan 15, 2025, 25 points, grade pending re-inspection")
assert.equal(historyOnly.lastLetter?.letter, "A")
assert.equal(historyOnly.lastLetter?.dateIso, "2022-09-08")
assert.equal(historyOnly.lastLetter?.score, 5)
assert.equal(isCurrentGradeA({
  inspection_grade: "A",
  inspection_score: 5,
  inspection_date: "9/8/2022",
  inspection_camis: "50110049",
  visits: historyOnly ? undefined : undefined,
}), false)
assert.equal(displayedGradeCode({
  inspection_grade: "A",
  inspection_score: 5,
  inspection_date: "9/8/2022",
  visits: [
    { dateIso: "2025-01-15", score: 25, letter: null },
    { dateIso: "2022-09-08", score: 5, letter: "A" },
  ],
}), "Z")

const fromSnapshot = currentInspectionStatus({
  inspection_grade: "A",
  inspection_score: 5,
  inspection_date: "9/8/2022",
  inspection_camis: "50110049",
})
assert.equal(fromSnapshot.status, "grade pending")
assert.equal(fromSnapshot.score, 25)
assert.equal(fromSnapshot.dateIso, "2025-01-15")

const chazz = currentInspectionStatus({
  inspection_grade: "A",
  inspection_score: 13,
  inspection_date: "10/3/2024",
  inspection_camis: "50066417",
})
assert.equal(chazz.status, "grade pending")
assert.equal(chazz.score, 37)
assert.equal(chazz.dateIso, "2026-03-25")
assert.match(chazz.pendingLine ?? "", /Mar 25, 2026, 37 points/)

const pendingColumns = currentInspectionStatus({
  inspection_grade: "A",
  inspection_score: 13,
  inspection_date: "11/7/2025",
  inspection_camis: "50147280",
  latest_inspection_date: "5/28/2026",
  latest_inspection_score: 29,
  visits: null,
})
assert.equal(pendingColumns.status, "grade pending")
assert.equal(pendingColumns.score, 29)
assert.equal(pendingColumns.dateLabel, "May 28, 2026")
assert.equal(pendingColumns.pendingLine, "Latest city inspection: May 28, 2026, 29 points, grade pending re-inspection")
assert.equal(pendingColumns.lastLetter?.letter, "A")
assert.equal(pendingColumns.lastLetter?.score, 13)
assert.equal(isCurrentGradeA({
  inspection_grade: "A",
  inspection_score: 13,
  inspection_date: "11/7/2025",
  latest_inspection_date: "5/28/2026",
  latest_inspection_score: 29,
  visits: null,
}), false)

const newerGraded = currentInspectionStatus({
  inspection_grade: "B",
  inspection_score: 20,
  inspection_date: "1/2/2024",
  inspection_camis: "50000099",
  visits: [
    { dateIso: "2026-11-02", score: 9, letter: "A" },
    { dateIso: "2024-01-02", score: 20, letter: "B" },
  ],
})
assert.equal(newerGraded.status, "A")
assert.equal(newerGraded.score, 9)
assert.equal(newerGraded.dateIso, "2026-11-02")
assert.equal(newerGraded.pendingNewer, false)
assert.equal(newerGraded.lastLetter?.letter, "A")
assert.equal(isCurrentGradeA({
  inspection_grade: "B",
  inspection_score: 20,
  inspection_date: "1/2/2024",
  visits: [{ dateIso: "2026-11-02", score: 9, letter: "A" }],
}), false)

const unchanged = currentInspectionStatus({
  inspection_grade: "A",
  inspection_score: 12,
  inspection_date: "9/29/2026",
  inspection_camis: "50102810",
  visits: [{ dateIso: "2026-09-29", score: 12, letter: "A" }],
})
assert.equal(unchanged.status, "A")
assert.equal(unchanged.score, 12)
assert.equal(unchanged.dateIso, "2026-09-29")
assert.equal(unchanged.pendingNewer, false)

const noCamis = currentInspectionStatus({
  inspection_grade: "A",
  inspection_score: 12,
  inspection_date: "5/21/2025",
  inspection_camis: null,
})
assert.equal(noCamis.status, "A")
assert.equal(noCamis.score, 12)
assert.equal(noCamis.dateIso, "2025-05-21")
assert.equal(noCamis.pendingNewer, false)
assert.equal(isCurrentGradeA({ inspection_grade: "A", inspection_score: 12, inspection_date: "5/21/2025" }), true)

const pendingSchema = buildRestaurantSchema({
  name: "Junoon",
  slug: "junoon",
  address: "27 W 24th St",
  city: "New York",
  state: "NY",
  latitude: 40.74,
  longitude: -73.99,
  phone: null,
  website: null,
  type: "Indian",
  rating: 4.4,
  reviews: 1000,
  inspection_grade: "A",
  inspection_score: 5,
  inspection_date: "9/8/2022",
  inspection_camis: "50110049",
  visits: [
    { dateIso: "2025-01-15", score: 25, letter: null },
    { dateIso: "2022-09-08", score: 5, letter: "A" },
  ],
  updated_at: "2026-12-08T00:00:00.000Z",
})
const gradeProperty = pendingSchema.additionalProperty.find((row) => row.name === "NYC Health Inspection Grade")
assert.equal(gradeProperty?.value, "Grade pending")
assert.equal(pendingSchema.additionalProperty.some((row) => String(row.name).startsWith("Official")), false)
assert.equal(pendingSchema.additionalProperty.some((row) => row.value === "NYC DOHMH Grade A"), false)
assert.ok(pendingSchema.additionalProperty.some((row) => row.name === "Latest NYC DOHMH inspection" && String(row.value).includes("grade pending")))
assert.ok(pendingSchema.additionalProperty.some((row) => row.name === "Last letter on file" && String(row.value).includes("2022-09-08")))

const glance = buildInspectionGlance({
  grade: "A",
  score: 5,
  inspectionDate: "9/8/2022",
  visits: [
    { dateIso: "2025-01-15", score: 25, letter: null, gradePending: false, violations: 4 },
    { dateIso: "2022-09-08", score: 5, letter: "A", gradePending: false, violations: 1 },
  ],
  inspectionCount: 2,
})
assert.equal(glance.statusLabel, "Grade pending")
assert.equal(glance.score, 25)
assert.equal(glance.dateLabel, "Jan 15, 2025")

const glanceSource = readFileSync(new URL("../components/inspection-glance.tsx", import.meta.url), "utf8")
assert.match(glanceSource, /What does Grade Pending mean\?/)
assert.match(glanceSource, /\/guides\/what-does-grade-pending-mean/)
for (const borough of ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"]) {
  const links = getBoroughContextualLinks(borough)
  assert.ok(links.some(([anchor, href]) => anchor === "What does Grade Pending mean?" && href === "/guides/what-does-grade-pending-mean"), borough)
}

const bonyStored = {
  slug: "bonys-fidi-deli",
  inspection_grade: "A",
  inspection_score: 8,
  inspection_date: "12/10/2024",
  inspection_camis: "50102700",
  visits: [{ dateIso: "2024-12-10", score: 8, letter: "A" as const }],
}
const bonyStatus = currentInspectionStatus(bonyStored)
assert.equal(bonyStatus.status, "none")
assert.equal(bonyStatus.score, null)
assert.equal(bonyStatus.dateIso, null)
assert.equal(bonyStatus.lastLetter, null)
assert.equal(displayedGradeCode(bonyStored), null)
assert.equal(isCurrentGradeA(bonyStored), false)

const bonySchema = buildRestaurantSchema({
  name: "BONY\u2019s fidi deli",
  slug: "bonys-fidi-deli",
  address: "40 Exchange Pl, New York, NY 10005",
  city: "New York",
  state: "NY",
  latitude: 40.7,
  longitude: -74.0,
  phone: null,
  website: null,
  type: "Deli",
  rating: 4.7,
  reviews: 44,
  inspection_grade: "A",
  inspection_score: 8,
  inspection_date: "12/10/2024",
  inspection_camis: "50102700",
  visits: bonyStored.visits,
  updated_at: "2026-12-10T00:00:00.000Z",
})
assert.equal("aggregateRating" in bonySchema, false)
assert.equal("review" in bonySchema, false)
const bonyGrade = bonySchema.additionalProperty.find((row) => row.name === "NYC DOHMH inspection status")
assert.ok(bonyGrade)
assert.match(String(bonyGrade?.value), /No NYC DOHMH inspection on file yet for BONY\u2019s fidi deli \(CAMIS 50189225\)/)
assert.match(String(bonyGrade?.value), /not yet been inspected/)
assert.equal(bonySchema.additionalProperty.some((row) => row.name === "NYC DOHMH CAMIS" && row.value === "50189225"), true)
assert.equal(bonySchema.additionalProperty.some((row) => String(row.value).includes("Grade A")), false)
assert.equal(bonySchema.additionalProperty.some((row) => row.name === "NYC Health Inspection Score"), false)
assert.equal(bonySchema.additionalProperty.some((row) => row.value === "50102700"), false)

console.log("current inspection status tests passed")
