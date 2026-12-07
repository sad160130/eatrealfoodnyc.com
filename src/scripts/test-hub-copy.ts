import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { placeIntro, pluralVerb } from "../lib/hub-copy"
import { hubOpening } from "../lib/hub-record"

assert.equal(pluralVerb(1, "holds", "hold"), "holds")
assert.equal(pluralVerb(0, "holds", "hold"), "hold")
assert.equal(pluralVerb(2, "holds", "hold"), "hold")

const williamsburg = placeIntro({
  place: "Williamsburg",
  borough: "Brooklyn",
  count: 48,
  gradeA: 36,
  gradeB: 2,
  gradeC: 1,
  latestMonth: "November 28, 2026",
  diets: [],
}).join(" ")
assert.match(williamsburg, /2 hold Grade B and 1 holds Grade C/)
assert.match(williamsburg, /The newest inspection date on file is November 28, 2026/)
assert.doesNotMatch(williamsburg, /1 hold Grade C/)

const oneEach = placeIntro({
  place: "SoHo",
  borough: "Manhattan",
  count: 3,
  gradeA: 1,
  gradeB: 1,
  gradeC: 1,
  latestMonth: null,
  diets: [],
}).join(" ")
assert.match(oneEach, /1 of 3 with an A, B, or C holds Grade A/)
assert.match(oneEach, /1 holds Grade B and 1 holds Grade C/)

const directory = hubOpening({
  place: "Williamsburg, Brooklyn",
  total: 48,
  gradeA: 36,
  gradeB: 2,
  gradeC: 1,
  updated: new Date("2026-11-28T00:00:00.000Z"),
  mode: "all",
  asOf: "directory",
})
assert.match(directory, /The newest inspection date on file is November 28, 2026/)
assert.doesNotMatch(directory, /record edit/)

const page = readFileSync(new URL("../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx", import.meta.url), "utf8")
assert.match(page, /updated=\{hubStamp\(restaurants\)\}/)
assert.doesNotMatch(page, /updated=\{snapshot\.latestInspectionAt\}/)
assert.doesNotMatch(page, /asOf="directory"/)
assert.match(page, /latestMonth: snapshot\.latestInspectionLabel/)

console.log("hub copy tests passed")
