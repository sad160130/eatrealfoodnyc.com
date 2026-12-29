import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { restaurantCapsule } from "../lib/answer-capsule"
import { restaurantFaqs } from "../lib/restaurant-faq"
import { buildRestaurantSchema } from "../lib/schema"
import { officialGradeFacts, sourceRecordLabel } from "../lib/official-grade"
import { restaurantListingTitle } from "../lib/seo-titles"
import { selectTopPicks } from "../lib/top-picks"
import { summarizePublishedGrades } from "../lib/grade-guide-snapshot"
import { planInspectionUpdates, type GradeSnapshot } from "../lib/dohmh-grade"
import { runDohmhRefresh } from "../lib/dohmh-refresh"
import {
  gradeFactLinkLabel,
  inspectionDriftCsv,
  inspectionDriftRows,
  isCurrentGradeA,
  MATCHED_GRADE_LINK_LABEL,
  pendingReinspection,
  planLatestInspectionWrites,
  UNMATCHED_GRADE_LINK_LABEL,
  type CityInspection,
} from "../lib/latest-city-inspection"

const mogadorCity: CityInspection[] = [
  {
    camis: "41683816",
    grade: null,
    score: 25,
    inspectionDate: "2026-09-22T00:00:00.000",
    inspectionType: "Cycle Inspection / Initial Inspection",
  },
  {
    camis: "41683816",
    grade: "A",
    score: 9,
    inspectionDate: "2024-03-04T00:00:00.000",
    inspectionType: "Cycle Inspection / Re-inspection",
  },
]

const mogadorListing = {
  id: 9,
  slug: "cafe-mogador-williamsburg",
  name: "Cafe Mogador",
  is_published: true,
  inspection_camis: "41683816",
  inspection_grade: "A",
  inspection_score: 9,
  inspection_date: "3/4/2024",
}

const newerPlan = planLatestInspectionWrites([mogadorListing], mogadorCity)
assert.equal(newerPlan.writes.length, 1)
assert.equal(newerPlan.writes[0].date, "9/22/2026")
assert.equal(newerPlan.writes[0].score, 25)
assert.equal(newerPlan.writes[0].inspectionType, "Cycle Inspection / Initial Inspection")

const letterPlan = planInspectionUpdates(
  [mogadorListing],
  [
    {
      camis: "41683816",
      name: "CAFE MOGADOR",
      borough: "brooklyn",
      grade: "A",
      score: 9,
      inspectionDate: "2024-03-04",
      addressKey: null,
    } satisfies GradeSnapshot,
  ]
)
assert.equal(letterPlan.writes.length, 0, "a snapshot that still carries the older letter does not invent a newer visit")

const pending = pendingReinspection({
  gradeDate: mogadorListing.inspection_date,
  latestDate: newerPlan.writes[0].date,
  latestScore: newerPlan.writes[0].score,
})
assert.ok(pending)
assert.equal(pending.line, "Latest city inspection: Sep 22, 2026, 25 points, grade pending re-inspection")
assert.equal(pending.date, "Sep 22, 2026")
assert.equal(pending.score, 25)
assert.equal(
  isCurrentGradeA({ inspection_grade: "A", latest_inspection_date: newerPlan.writes[0].date }),
  false
)
assert.equal(
  officialGradeFacts({
    grade: "A",
    camis: "41683816",
    score: 9,
    inspectionDate: "3/4/2024",
    latestInspectionDate: "9/22/2026",
    latestInspectionScore: 25,
  }),
  null
)

const faqs = restaurantFaqs({
  name: "Cafe Mogador",
  grade: "A",
  score: 9,
  inspectionDate: "3/4/2024",
  address: "133 Wythe Ave",
  neighborhood: "Williamsburg",
  borough: "Brooklyn",
  dietaryTags: null,
  workingHours: null,
  rating: 4.4,
  reviews: 2000,
  dataMonth: "December 2026",
  nearby: [],
  inspectionCamis: "41683816",
  latestInspectionDate: "9/22/2026",
  latestInspectionScore: 25,
})
assert.equal(faqs[0].answer.includes("Official"), false)
assert.match(faqs[0].answer, /Latest city inspection: Sep 22, 2026, 25 points, grade pending re-inspection/)
assert.match(faqs[1].answer, /Sep 22, 2026/)
assert.equal(faqs[1].answer.includes("latest inspection we hold"), false)

const capsule = restaurantCapsule({
  name: "Cafe Mogador",
  neighborhood: "Williamsburg",
  borough: "Brooklyn",
  grade: "A",
  score: 9,
  inspectionDate: "3/4/2024",
  tags: [],
  address: "133 Wythe Ave",
  type: "Mediterranean",
  inspectionCamis: "41683816",
  latestInspectionDate: "9/22/2026",
  latestInspectionScore: 25,
})
assert.equal(capsule.toLowerCase().includes("official"), false)
assert.match(capsule, /Sep 22, 2026, 25 points, grade pending re-inspection/)

const title = restaurantListingTitle({
  name: "Cafe Mogador",
  neighborhood: "Williamsburg",
  borough: "Brooklyn",
  grade: null,
  inspectionDate: "3/4/2024",
  type: "Mediterranean",
  snapshot: new Date("2026-12-02T00:00:00.000Z"),
  rating: 4.4,
  reviews: 2000,
})
assert.equal(title.includes("Grade A"), false)
assert.equal(title.toLowerCase().includes("official"), false)

const schema = buildRestaurantSchema({
  name: "Cafe Mogador",
  slug: "cafe-mogador-williamsburg",
  address: "133 Wythe Ave",
  city: "New York",
  state: "NY",
  latitude: 40.7,
  longitude: -73.9,
  phone: null,
  website: null,
  type: "Mediterranean",
  rating: 4.4,
  reviews: 2000,
  inspection_grade: "A",
  inspection_score: 9,
  inspection_date: "3/4/2024",
  inspection_camis: "41683816",
  latest_inspection_date: "9/22/2026",
  latest_inspection_score: 25,
  updated_at: "2026-12-02T00:00:00.000Z",
})
assert.equal(
  schema.additionalProperty.some((row) => String(row.name).startsWith("Official")),
  false
)
assert.ok(schema.additionalProperty.some((row) => row.value === pending.line))

const picks = selectTopPicks(
  [
    { slug: "cafe-mogador-williamsburg", inspection_grade: "A", latest_inspection_date: "9/22/2026", rating: 4.6, reviews: 400 },
    { slug: "soom-soom", inspection_grade: "A", rating: 4.5, reviews: 300 },
  ],
  4
)
assert.deepEqual(picks.map((row) => row.slug), ["soom-soom"])

const grades = summarizePublishedGrades([
  { inspection_grade: "A", inspection_date: "3/4/2024", latest_inspection_date: "9/22/2026" },
  { inspection_grade: "A", inspection_date: "11/1/2026" },
])
assert.equal(grades.A, 1)
assert.equal(grades.pendingReinspection, 1)
assert.equal(grades.ungraded, 0)

const sameDayCity: CityInspection[] = [
  {
    camis: "50000001",
    grade: null,
    score: 25,
    inspectionDate: "2026-09-22",
    inspectionType: "Cycle Inspection / Initial Inspection",
  },
  {
    camis: "50000001",
    grade: "A",
    score: 7,
    inspectionDate: "2026-09-22",
    inspectionType: "Cycle Inspection / Re-inspection",
  },
]
const sameDay = planLatestInspectionWrites(
  [{ id: 2, inspection_camis: "50000001", inspection_date: "9/22/2026", inspection_grade: "A" }],
  sameDayCity
)
assert.equal(sameDay.writes.length, 0, "a same-date inspection does not replace the letter or set a pending row")
assert.equal(
  pendingReinspection({ gradeDate: "9/22/2026", latestDate: "9/22/2026", latestScore: 25 }),
  null
)
assert.equal(isCurrentGradeA({ inspection_grade: "A" }), true)
assert.ok(
  officialGradeFacts({ grade: "A", camis: "50000001", score: 7, inspectionDate: "9/22/2026" })
)
const sameDayDrift = inspectionDriftRows(
  [{
    slug: "same-day",
    name: "Same Day",
    is_published: true,
    inspection_camis: "50000001",
    inspection_grade: "A",
    inspection_score: 7,
    inspection_date: "9/22/2026",
  }],
  sameDayCity
)
assert.equal(sameDayDrift.length, 0)

const absentDrift = inspectionDriftRows(
  [
    {
      slug: "grand-sahara",
      name: "Grand Sahara",
      is_published: true,
      inspection_camis: "50097547",
      inspection_grade: "A",
      inspection_score: 12,
      inspection_date: "1/15/2024",
    },
    {
      slug: "name-only",
      name: "Name Only",
      is_published: true,
      inspection_camis: null,
      inspection_grade: "A",
      inspection_score: 5,
      inspection_date: "1/1/2024",
    },
    {
      slug: "hidden",
      name: "Hidden",
      is_published: false,
      inspection_camis: "50097547",
      inspection_grade: "A",
      inspection_score: 5,
      inspection_date: "1/1/2024",
    },
  ],
  [{ camis: "41683816", grade: "A", score: 9, inspectionDate: "2026-11-01", inspectionType: null }]
)
assert.equal(absentDrift.length, 1)
assert.equal(absentDrift[0].slug, "grand-sahara")
assert.equal(absentDrift[0].reason, "camis-absent")
assert.equal(absentDrift[0].city_inspection_date, "")
const absentPlan = planLatestInspectionWrites(
  [{ id: 3, inspection_camis: "50097547", inspection_date: "1/15/2024", inspection_grade: "A" }],
  [{ camis: "41683816", grade: "A", score: 9, inspectionDate: "2026-11-01" }]
)
assert.equal(absentPlan.writes.length, 0, "a CAMIS missing from this pull is not a grade write")

const newerDrift = inspectionDriftRows(
  [mogadorListing],
  mogadorCity
)
assert.equal(newerDrift.length, 1)
assert.equal(newerDrift[0].reason, "newer-inspection")
assert.equal(newerDrift[0].city_inspection_date, "2026-09-22")
assert.equal(newerDrift[0].city_score, "25")
const csv = inspectionDriftCsv(newerDrift)
assert.match(csv, /^slug,name,camis,reason,/)
assert.match(csv, /cafe-mogador-williamsburg,Cafe Mogador,41683816,newer-inspection/)
assert.equal(csv.includes("UPDATE"), false)

assert.equal(gradeFactLinkLabel(null, false), UNMATCHED_GRADE_LINK_LABEL)
assert.equal(gradeFactLinkLabel("  ", true), UNMATCHED_GRADE_LINK_LABEL)
assert.equal(UNMATCHED_GRADE_LINK_LABEL, "Search NYC DOHMH records")
assert.equal(gradeFactLinkLabel("41683816", false), MATCHED_GRADE_LINK_LABEL)
assert.equal(MATCHED_GRADE_LINK_LABEL, "Official NYC DOHMH inspection grade")
assert.equal(gradeFactLinkLabel("41683816", true), sourceRecordLabel("41683816"))

const unchangedTitle = restaurantListingTitle({
  name: "Soom Soom",
  neighborhood: "Greenwich Village",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "11/1/2026",
  type: "Mediterranean",
  snapshot: new Date("2026-12-02T00:00:00.000Z"),
  rating: 4.5,
  reviews: 800,
})
assert.match(unchangedTitle, /Grade A/)

const second = planLatestInspectionWrites(
  [{
    id: 9,
    inspection_camis: "41683816",
    inspection_date: "3/4/2024",
    latest_inspection_date: "9/22/2026",
    latest_inspection_score: 25,
    latest_inspection_type: "Cycle Inspection / Initial Inspection",
  }],
  mogadorCity
)
assert.equal(second.writes.length, 0, "a second pass with the same pending inspection writes nothing")

const cleared = planLatestInspectionWrites(
  [{
    id: 9,
    inspection_camis: "41683816",
    inspection_date: "3/4/2024",
    latest_inspection_date: "9/22/2026",
    latest_inspection_score: 25,
    latest_inspection_type: "Cycle Inspection / Initial Inspection",
  }],
  [{
    camis: "41683816",
    grade: "A",
    score: 8,
    inspectionDate: "2026-11-20",
    inspectionType: "Cycle Inspection / Re-inspection",
  }]
)
assert.equal(cleared.writes.length, 1)
assert.equal(cleared.writes[0].date, null)
assert.equal(cleared.writes[0].score, null)
assert.equal(cleared.writes[0].inspectionType, null)

async function refreshCase() {
const letterWrites: unknown[] = []
const latestWrites: Array<{ date: string | null; score: number | null }> = []
const refresh = await runDohmhRefresh({
  dry: false,
  now: new Date("2026-12-02T12:00:00.000Z"),
  fetchInspections: async () => [
    {
      camis: "41683816",
      name: "CAFE MOGADOR",
      borough: "Brooklyn",
      grade: null,
      score: 25,
      inspectionDate: "2026-09-22T00:00:00.000",
      inspectionType: "Cycle Inspection / Initial Inspection",
      building: "133",
      street: "Wythe Ave",
      zip: "11249",
    },
  ],
  loadRestaurants: async () => [mogadorListing],
  applyWrites: async (batch) => {
    letterWrites.push(...batch)
    return batch.length
  },
  applyLatestWrites: async (batch) => {
    latestWrites.push(...batch)
    return batch.length
  },
})
assert.equal(letterWrites.length, 1)
assert.equal((letterWrites[0] as { toGrade: string | null; toScore: number | null; toDate: string }).toGrade, null)
assert.equal((letterWrites[0] as { toScore: number | null }).toScore, 25)
assert.equal((letterWrites[0] as { toDate: string }).toDate, "9/22/2026")
assert.equal(latestWrites.length, 1)
assert.equal(latestWrites[0].score, 25)
assert.equal(refresh.latestInspectionsPlanned, 1)
assert.equal(refresh.latestInspectionsUpdated, 1)
assert.equal(refresh.restaurantsUpdated, 2)
}

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(page, /current\.pendingLine/)
assert.match(page, /titleGrade = current\.status === "A" \|\| current\.status === "B" \|\| current\.status === "C" \? current\.status : null/)
assert.match(page, /gradeFactLinkLabel/)
assert.match(page, /Official NYC DOHMH Grade \$\{official\.grade\}/)
const migration = readFileSync(
  new URL("../../prisma/migrations/20261202180000_latest_city_inspection/migration.sql", import.meta.url),
  "utf8"
)
const migrationSql = migration
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
assert.equal(/\bUPDATE\b/i.test(migrationSql), false, "the migration adds columns and does not update rows")
const script = readFileSync(new URL("./report-inspection-drift.ts", import.meta.url), "utf8")
assert.equal(script.includes("$executeRaw"), false)
assert.equal(script.includes(".update("), false)
assert.match(script, /read-only/i)
assert.match(script, /--apply/)

refreshCase()
  .then(() => {
    console.log("latest city inspection tests passed")
  })
  .catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
