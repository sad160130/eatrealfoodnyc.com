import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import extract from "../data/williamsburg-grade-a-city-file.json"

const ntaSum = extract.ntaCounts.reduce((sum, row) => sum + row.gradeA, 0)
assert.equal(extract.gradeA, extract.restaurants.length)
assert.equal(extract.gradeA, ntaSum)
assert.equal(extract.datasetId, "43nn-pn8j")
assert.equal(extract.recordDateLabel, "November 27, 2026")
const names = extract.restaurants.map((row) => row.name.toUpperCase())
const sorted = [...names].sort()
assert.deepEqual(names, sorted)
assert.ok(extract.restaurants.every((row) => row.camis && row.address && row.inspectionDate))
const source = readFileSync(new URL("../components/williamsburg-city-file.tsx", import.meta.url), "utf8")
assert.doesNotMatch(source, /\bbest\b/i)
assert.match(source, /Sources/)
assert.match(source, /williamsburg-grade-a-2026-11-30\.webp/)
assert.match(source, /Williamsburg Grade A breakdown and 4-step verification guide/)

console.log("williamsburg city file tests passed", { gradeA: extract.gradeA })
