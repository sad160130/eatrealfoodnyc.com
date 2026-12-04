import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import extract from "../data/williamsburg-grade-a-city-file.json"
import { WILLIAMSBURG_GRAPHIC, williamsburgCityFileFaqs } from "../components/williamsburg-city-file"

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
const graphicSum = WILLIAMSBURG_GRAPHIC.parts.reduce((sum, part) => sum + part.gradeA, 0)
const graphicLetter = WILLIAMSBURG_GRAPHIC.parts.reduce((sum, part) => sum + part.letterGraded, 0)
assert.equal(graphicSum, WILLIAMSBURG_GRAPHIC.gradeA)
assert.equal(graphicLetter, WILLIAMSBURG_GRAPHIC.letterGraded)
const graphicCore = WILLIAMSBURG_GRAPHIC.parts
  .filter((part) => part.code === "BK72" || part.code === "BK73")
  .reduce((sum, part) => sum + part.gradeA, 0)
assert.equal(graphicCore, extract.gradeA, "graphic BK72+BK73 Grade A matches the November 27 extract")
for (const part of WILLIAMSBURG_GRAPHIC.parts) {
  if (part.code === "BK90") continue
  const row = extract.ntaCounts.find((item) => item.code === part.code)
  assert.equal(row?.gradeA, part.gradeA, part.code)
}
assert.match(source, /East Williamsburg/)
assert.match(source, /publishedCount/)
assert.match(source, /Three Grade A counts/)
assert.doesNotMatch(source, /92\.0% vs\. 90\.4%/)
const faqs = williamsburgCityFileFaqs({ count: 31, asOf: "November 18, 2026" })
assert.equal(faqs.some((faq) => faq.question.startsWith("Which NYC restaurants")), false)
const same = faqs.find((faq) => faq.question === "Is the city-file count the same as the published listings?")
assert.ok(same)
assert.match(same.answer, /31 is the published operational restaurants/)
assert.match(same.answer, /November 18, 2026/)
assert.match(same.answer, /402 is the latest Grade A count in 2010 NTAs BK72 and BK73/)
assert.match(same.answer, /November 27, 2026/)
assert.match(same.answer, /561 of 610/)
assert.match(same.answer, /East Williamsburg \(BK90\)/)
assert.match(same.answer, /three different sets/)
assert.doesNotMatch(same.answer, /\bbest\b/i)

console.log("williamsburg city file tests passed", { gradeA: extract.gradeA })
