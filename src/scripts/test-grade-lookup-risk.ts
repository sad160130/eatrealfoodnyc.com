import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  COMPARE_MAX_RESTAURANTS,
  RISK_CHECKER_MAX_PAGE_SIZE,
  compareHref,
  criticalBucketForCamis,
  filterRiskCheckerRows,
  hoursLabel,
  matchesHoursFilter,
  openByCutoff,
  paginateRiskCheckerRows,
  parseRiskCheckerQuery,
  sanitizeCompareSlugs,
  windowStartIso,
  type CriticalIndex,
  type RiskCheckerSourceRow,
} from "../lib/risk-checker"

const EM = "\u2014"
const EN = "\u2013"

function week(weekdayRanges: string[], weekendRanges: string[] = weekdayRanges): string {
  return JSON.stringify({
    Monday: weekdayRanges,
    Tuesday: weekdayRanges,
    Wednesday: weekdayRanges,
    Thursday: weekdayRanges,
    Friday: weekdayRanges,
    Saturday: weekendRanges,
    Sunday: weekendRanges,
  })
}

function row(partial: Partial<RiskCheckerSourceRow> & Pick<RiskCheckerSourceRow, "slug" | "name">): RiskCheckerSourceRow {
  return {
    neighborhood: "West Village",
    borough: "Manhattan",
    type: "Cafe",
    working_hours: week(["7AM-3PM"]),
    inspection_grade: "A",
    inspection_camis: "11111111",
    officialGrade: "A",
    gradeLabel: "Grade A",
    inspectionDateLabel: "April 6, 2026",
    ...partial,
  }
}

function index(partial?: Partial<CriticalIndex>): CriticalIndex {
  return {
    windowStartIso: "2024-12-28",
    fetchedAtIso: "2026-12-28T00:00:00.000Z",
    inspectedCamis: new Set(["11111111", "22222222", "33333333"]),
    criticalCounts: new Map([
      ["22222222", 2],
      ["33333333", 1],
    ]),
    ...partial,
  }
}

assert.equal(openByCutoff(week(["7AM-3PM"]), 8 * 60), true)
assert.equal(openByCutoff(week(["8AM-3PM"]), 8 * 60), true)
assert.equal(openByCutoff(week(["8:30AM-3PM"]), 8 * 60), false)
assert.equal(openByCutoff(week(["8:30AM-3PM"]), 9 * 60), true)
assert.equal(openByCutoff(week(["9AM-5PM"]), 9 * 60), true)
assert.equal(openByCutoff(week(["9:30AM-5PM"]), 9 * 60), false)
assert.equal(openByCutoff(week(["Open 24 hours"]), 8 * 60), true)
assert.equal(openByCutoff(null, 8 * 60), false)
assert.equal(matchesHoursFilter(week(["7AM-3PM"]), "any"), true)
assert.equal(matchesHoursFilter(week(["7AM-3PM"]), "open_by_8"), true)
assert.equal(matchesHoursFilter(week(["9AM-5PM"]), "open_by_8"), false)
assert.equal(matchesHoursFilter(week(["9AM-5PM"]), "open_by_9"), true)
assert.equal(matchesHoursFilter(week(["11AM-11PM"]), "open_late"), true)
assert.equal(matchesHoursFilter(week(["11AM-10PM"]), "open_late"), false)
assert.match(hoursLabel(week(["7AM-3PM"])), /Weekdays open by 7:00 AM/)
assert.equal(hoursLabel(null), "Hours not on file")

const criticalIndex = index()
assert.deepEqual(criticalBucketForCamis("11111111", criticalIndex), { bucket: "zero", count: 0 })
assert.deepEqual(criticalBucketForCamis("22222222", criticalIndex), { bucket: "flagged", count: 2 })
assert.deepEqual(criticalBucketForCamis("44444444", criticalIndex), { bucket: "no_inspection", count: null })
assert.deepEqual(criticalBucketForCamis(null, criticalIndex), { bucket: "not_on_file", count: null })
assert.deepEqual(criticalBucketForCamis("11111111", null), { bucket: "not_on_file", count: null })

const source = [
  row({ slug: "early-cafe", name: "Early Cafe", inspection_camis: "11111111", officialGrade: "A" }),
  row({
    slug: "flagged-italian",
    name: "Flagged Italian",
    type: "Italian restaurant",
    neighborhood: "Astoria",
    borough: "Queens",
    working_hours: week(["11AM-11PM"]),
    inspection_camis: "22222222",
    officialGrade: "B",
    gradeLabel: "Grade B",
  }),
  row({
    slug: "late-diner",
    name: "Late Diner",
    type: "Diner",
    working_hours: week(["11AM-10PM"]),
    inspection_camis: "33333333",
    officialGrade: "A",
  }),
  row({
    slug: "no-camis",
    name: "No Camis",
    inspection_camis: null,
    officialGrade: "A",
  }),
]

const queryBase = parseRiskCheckerQuery({})
assert.equal(queryBase.hours, "any")
assert.equal(queryBase.risk, "all")
assert.equal(queryBase.limit, 25)
assert.equal(parseRiskCheckerQuery({ limit: "500" }).limit, RISK_CHECKER_MAX_PAGE_SIZE)
assert.equal(parseRiskCheckerQuery({ borough: "Paris" }).borough, "")
assert.equal(parseRiskCheckerQuery({ borough: "Queens" }).borough, "Queens")

const westVillage = filterRiskCheckerRows(source, parseRiskCheckerQuery({ neighborhood: "West Village" }), criticalIndex)
assert.deepEqual(westVillage.map((item) => item.slug), ["early-cafe", "late-diner", "no-camis"])

const italian = filterRiskCheckerRows(source, parseRiskCheckerQuery({ cuisine: "Italian restaurant" }), criticalIndex)
assert.deepEqual(italian.map((item) => item.slug), ["flagged-italian"])

const openBy8 = filterRiskCheckerRows(source, parseRiskCheckerQuery({ hours: "open_by_8" }), criticalIndex)
assert.deepEqual(openBy8.map((item) => item.slug), ["early-cafe", "no-camis"])

const openLate = filterRiskCheckerRows(source, parseRiskCheckerQuery({ hours: "open_late" }), criticalIndex)
assert.deepEqual(openLate.map((item) => item.slug), ["flagged-italian"])

const gradeA = filterRiskCheckerRows(source, parseRiskCheckerQuery({ risk: "grade_a" }), criticalIndex)
assert.equal(gradeA.every((item) => item.officialGrade === "A"), true)
assert.equal(gradeA.some((item) => item.slug === "flagged-italian"), false)

const zero = filterRiskCheckerRows(source, parseRiskCheckerQuery({ risk: "zero_critical_24m" }), criticalIndex)
assert.deepEqual(zero.map((item) => item.slug), ["early-cafe"])

const flagged = filterRiskCheckerRows(source, parseRiskCheckerQuery({ risk: "flagged_critical_24m" }), criticalIndex)
assert.deepEqual(flagged.map((item) => item.slug), ["flagged-italian", "late-diner"])

const queensOpenLate = filterRiskCheckerRows(
  source,
  parseRiskCheckerQuery({ borough: "Queens", hours: "open_late", risk: "flagged_critical_24m" }),
  criticalIndex
)
assert.deepEqual(queensOpenLate.map((item) => item.slug), ["flagged-italian"])

const paged = paginateRiskCheckerRows(["a", "b", "c", "d"], 2, 2)
assert.deepEqual(paged.rows, ["c", "d"])
assert.equal(paged.total, 4)
assert.equal(paged.hasMore, false)
assert.equal(paginateRiskCheckerRows(Array.from({ length: 80 }, (_, i) => i), 1, 500).limit, RISK_CHECKER_MAX_PAGE_SIZE)

assert.equal(compareHref(["early-cafe"]), null)
assert.equal(compareHref(["early-cafe", "flagged-italian"]), "/compare?restaurants=early-cafe,flagged-italian")
assert.equal(
  compareHref(["early-cafe", "flagged-italian", "late-diner", "no-camis"]),
  "/compare?restaurants=early-cafe,flagged-italian,late-diner"
)
assert.deepEqual(sanitizeCompareSlugs(["Early-Cafe", "early-cafe", "bad slug", "late-diner"]), ["early-cafe", "late-diner"])
assert.equal(COMPARE_MAX_RESTAURANTS, 3)

const start = windowStartIso(new Date("2026-12-28T12:00:00.000Z"))
assert.equal(start, "2024-12-28")

const files = [
  "../lib/hours-parse.ts",
  "../lib/risk-checker.ts",
  "../lib/risk-checker-query.ts",
  "../lib/risk-checker-socrata.ts",
  "../components/grade-lookup-risk-checker.tsx",
  "../app/nyc/grade-lookup/page.tsx",
  "../app/api/grade-lookup-risk/route.ts",
  "./test-grade-lookup-risk.ts",
]
for (const file of files) {
  const text = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(text.includes(EM), false, `${file} has an em dash`)
  assert.equal(text.includes(EN), false, `${file} has an en dash`)
}

const page = readFileSync(new URL("../app/nyc/grade-lookup/page.tsx", import.meta.url), "utf8")
assert.match(page, /GRADE_LOOKUP_H1/)
assert.match(page, /Enter a restaurant name to look up the official NYC DOHMH grade/)
assert.match(page, /use ABCEats, the City&apos;s restaurant inspection lookup/)
assert.match(page, /Clean Dining &amp; Inspection Risk Checker/)
assert.equal(page.includes("/data/nyc-clean-kitchen-index"), false)

const comparePage = readFileSync(new URL("../app/compare/page.tsx", import.meta.url), "utf8")
assert.match(comparePage, /restaurants\?: string/)
assert.match(comparePage, /restaurantParam.split\(","\)\.slice\(0, 3\)/)

const api = readFileSync(new URL("../app/api/grade-lookup-risk/route.ts", import.meta.url), "utf8")
assert.match(api, /export async function GET/)
assert.match(api, /status: 405/)
assert.equal(api.includes("findMany"), false)

const queryFile = readFileSync(new URL("../lib/risk-checker-query.ts", import.meta.url), "utf8")
assert.match(queryFile, /PUBLISHED_LISTING_WHERE/)
assert.match(queryFile, /is_published|PUBLISHED_LISTING_WHERE/)

console.log("ok: grade lookup risk checker")
