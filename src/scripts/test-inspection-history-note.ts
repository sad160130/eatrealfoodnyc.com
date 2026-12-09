import assert from "node:assert/strict"
import { inspectionHistoryNote, latestViolationLines, violationCounts } from "../lib/inspection-glance"
import { presentGrade } from "../lib/grade-display"

assert.equal(
  inspectionHistoryNote(null),
  "This is the most recent inspection we hold. We do not store earlier visits, so we cannot show a trend."
)
assert.equal(inspectionHistoryNote(3), null)
assert.match(inspectionHistoryNote(1) ?? "", /only inspection date/)
assert.equal(presentGrade("C").shortLabel, "Grade C")
assert.equal(presentGrade("Z").shortLabel, "Grade Pending")
assert.equal(presentGrade("P").shortLabel, "Grade Pending")
assert.equal(presentGrade("N").shortLabel, "Grade Pending — not yet graded")
assert.equal(presentGrade(null).shortLabel, "Grade Pending — not yet graded")
assert.equal(presentGrade("N").title, "Not Yet Graded")

const pulled = latestViolationLines([
  {
    inspection_date: "2026-11-01T00:00:00.000",
    record_date: "2026-11-02T00:00:00.000",
    violation_code: "10F",
    critical_flag: "Not Critical",
    violation_description: "Non-food contact surface improper.",
  },
  {
    inspection_date: "2026-11-01T00:00:00.000",
    record_date: "2026-11-02T00:00:00.000",
    violation_code: "02G",
    critical_flag: "Critical",
    violation_description: "Cold food not held at or below 41 degrees.",
  },
  {
    inspection_date: "2024-01-01T00:00:00.000",
    violation_code: "99Z",
    critical_flag: "Critical",
    violation_description: "Older visit.",
  },
])
assert.equal(pulled.recordDate, "2026-11-02")
assert.deepEqual(pulled.lines.map((line) => line.code), ["02G", "10F"])
assert.deepEqual(violationCounts(pulled.lines), { critical: 1, notCritical: 1, other: 0, total: 2 })

console.log("inspection history note tests passed")
