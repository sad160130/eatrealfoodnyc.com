import assert from "node:assert/strict"
import { isCurrentGradeA } from "../lib/latest-city-inspection"
import {
  closureNoticeText,
  closureStatusFromRows,
  isClosedNoReopenFromRows,
  isClosureAction,
  isReopenAction,
} from "../lib/closure-status"
import { setClosedNoReopenCacheForTests } from "../lib/closure-status-load"
import { CLOSED_ACTION, RECLOSED_ACTION, REOPENED_ACTION } from "../lib/closure-status"
import { selectTopPicks } from "../lib/top-picks"

const closedOnly = [
  {
    inspectionDate: "2026-10-28",
    action: CLOSED_ACTION,
    grade: "N",
  },
]

const closedThenReopened = [
  {
    inspectionDate: "2026-10-02",
    action: CLOSED_ACTION,
    grade: null,
  },
  {
    inspectionDate: "2026-10-09",
    action: REOPENED_ACTION,
    grade: "A",
  },
]

const neverClosed = [
  {
    inspectionDate: "2026-06-22",
    action: "Violations were cited in the following area(s).",
    grade: "C",
  },
  {
    inspectionDate: "2026-04-24",
    action: "Violations were cited in the following area(s).",
    grade: null,
  },
]

const closedThenLaterInspection = [
  {
    inspectionDate: "2026-09-01",
    action: RECLOSED_ACTION,
    grade: "N",
  },
  {
    inspectionDate: "2026-09-15",
    action: "No violations were recorded at the time of this inspection.",
    grade: "A",
  },
]

assert.equal(isClosureAction(CLOSED_ACTION), true)
assert.equal(isClosureAction(RECLOSED_ACTION), true)
assert.equal(isReopenAction(REOPENED_ACTION), true)

const closed = closureStatusFromRows(closedOnly)
assert.equal(closed.closedNoReopen, true, "closed with no reopen")
assert.equal(closed.closureDate, "2026-10-28")
assert.equal(isClosedNoReopenFromRows(closedOnly), true)

const reopened = closureStatusFromRows(closedThenReopened)
assert.equal(reopened.closedNoReopen, false, "closed then reopened")
assert.equal(reopened.closureDate, null)

const open = closureStatusFromRows(neverClosed)
assert.equal(open.closedNoReopen, false, "never closed")

const laterVisit = closureStatusFromRows(closedThenLaterInspection)
assert.equal(laterVisit.closedNoReopen, false, "later graded non-closure inspection clears closure")

const notice = closureNoticeText("2026-10-28", "2026-12-28")
assert.equal(
  notice,
  "Closed by the NYC Health Department on October 28, 2026; no reopening inspection on record as of December 28, 2026."
)
assert.equal(notice?.includes("\u2014"), false)
assert.equal(notice?.includes("\u2013"), false)

setClosedNoReopenCacheForTests({
  recordDate: "2026-12-28",
  checkedOn: "2026-12-28",
  byCamis: {
    "50182618": { closureDate: "2026-10-28", action: CLOSED_ACTION },
  },
})
assert.equal(
  isCurrentGradeA({
    inspection_grade: "A",
    inspection_camis: "50182618",
    inspection_date: "10/28/2026",
    inspection_score: 12,
  }),
  false,
  "closed listing is not current Grade A"
)
assert.equal(
  isCurrentGradeA({
    inspection_grade: "A",
    inspection_camis: "40364335",
    inspection_date: "4/6/2026",
    inspection_score: 13,
  }),
  true,
  "open Grade A listing stays current"
)

const picks = selectTopPicks(
  [
    {
      slug: "pure-bowl-go",
      inspection_grade: "A",
      inspection_camis: "50182618",
      rating: 4.8,
      reviews: 40,
    },
    {
      slug: "sweetgreen",
      inspection_grade: "A",
      inspection_camis: "40364335",
      rating: 4.6,
      reviews: 80,
    },
  ],
  4
)
assert.deepEqual(
  picks.map((row) => row.slug),
  ["sweetgreen"],
  "closed listing is excluded from top picks"
)

setClosedNoReopenCacheForTests(null)

console.log("closure status tests passed")
