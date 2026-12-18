import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dietFaqs } from "../lib/hub-copy"
import {
  VEGAN_BEST_DATASET,
  VEGAN_BEST_GRADE_SENTENCE,
  VEGAN_BEST_PICK_LIMIT,
  VEGAN_BEST_QUESTION,
  veganBestAnswer,
  veganBestFaq,
  veganBestNames,
} from "../lib/vegan-best-faq"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

assert.equal(VEGAN_BEST_QUESTION, "Best vegan restaurants in NYC")
assert.equal(VEGAN_BEST_DATASET, "NYC DOHMH dataset 43nn-pn8j")
assert.equal(
  VEGAN_BEST_GRADE_SENTENCE,
  "Grade A is an official NYC DOHMH food-safety inspection letter, not a taste ranking."
)
assert.equal(VEGAN_BEST_PICK_LIMIT, 3)
assert.equal(VEGAN_BEST_QUESTION.includes(EM), false)
assert.equal(VEGAN_BEST_QUESTION.includes(EN), false)

const live = veganBestAnswer({
  count: 105,
  gradeA: 76,
  graded: 80,
  names: [
    "Breckenridge Green Café",
    "Cuffie Ridge Jamaican Vegan Café",
    "Vegan Grill",
    "Fatboy's Vegan Burgers",
  ],
})
assert.equal(
  live,
  "Best vegan restaurants in NYC: 105 vegan restaurants are listed, and 76 of 80 with a letter grade hold Grade A (NYC DOHMH dataset 43nn-pn8j). Grade A listings on this page include Breckenridge Green Café, Cuffie Ridge Jamaican Vegan Café, and Vegan Grill. Grade A is an official NYC DOHMH food-safety inspection letter, not a taste ranking."
)
assert.equal(live.includes("Fatboy's Vegan Burgers"), false)
assert.match(live, /105/)
assert.match(live, /76/)
assert.match(live, /43nn-pn8j/)
assert.match(live, /food-safety inspection letter/)
assert.match(live, /not a taste ranking/)
assert.equal(live.includes(EM), false)
assert.equal(live.includes(EN), false)

const other = veganBestAnswer({ count: 12, gradeA: 1, graded: 4, names: ["Only One"] })
assert.match(other, /12 vegan restaurants are listed, and 1 of 4 with a letter grade holds Grade A/)
assert.match(other, /include Only One\./)
assert.equal(other.includes(EM), false)
assert.equal(other.includes(EN), false)

const big = veganBestAnswer({ count: 1200, gradeA: 1000, graded: 1100, names: [] })
assert.match(big, /1,200 vegan restaurants are listed, and 1,000 of 1,100 with a letter grade hold Grade A/)
assert.equal(big.includes("include"), false)

const dashed = veganBestAnswer({
  count: 3,
  gradeA: 2,
  graded: 2,
  names: [`Cafe${EM}North`, `Spot${EN}East`, "Third"],
})
assert.equal(dashed.includes(EM), false)
assert.equal(dashed.includes(EN), false)
assert.match(dashed, /Cafe - North, Spot - East, and Third/)

const blanks = veganBestAnswer({ count: 5, gradeA: 3, graded: 4, names: ["  ", ""] })
assert.equal(blanks.includes("include"), false)

const noneGraded = veganBestAnswer({ count: 4, gradeA: 0, graded: 2, names: ["Should Not Appear"] })
assert.match(noneGraded, /4 vegan restaurants are listed\. None of 2 with a letter grade holds Grade A/)
assert.equal(noneGraded.includes("Should Not Appear"), false)

const ungraded = veganBestAnswer({ count: 1, gradeA: 0, graded: 0, names: ["Nope"] })
assert.match(ungraded, /1 vegan restaurant is listed\. None has a matched NYC DOHMH letter grade/)
assert.equal(ungraded.includes("Nope"), false)

const one = veganBestAnswer({ count: 1, gradeA: 1, graded: 1, names: ["Solo"] })
assert.match(one, /1 vegan restaurant is listed, and 1 of 1 with a letter grade holds Grade A/)
assert.match(one, /include Solo\./)

assert.deepEqual(veganBestNames(["A", "A", "B", "C", "D"]), ["A", "B", "C"])

const faq = veganBestFaq({
  count: 105,
  gradeA: 76,
  graded: 80,
  names: ["Breckenridge Green Café", "Cuffie Ridge Jamaican Vegan Café", "Vegan Grill"],
})
assert.equal(faq.question, VEGAN_BEST_QUESTION)
assert.equal(faq.answer, live)

const base = dietFaqs({
  label: "Vegan",
  place: "NYC",
  count: 105,
  gradeA: 76,
  graded: 80,
  topBorough: { name: "Manhattan", count: 62 },
  topNeighborhood: { name: "Williamsburg", borough: "Brooklyn", count: 8 },
  policy:
    "We tag a restaurant vegan only when it identifies that way or has substantial vegan menu coverage. A single dish is not enough, and a missing grade is not a dietary claim.",
})
const composed = [faq, ...base]
assert.equal(composed.length, 5)
assert.equal(composed[0]?.question, "Best vegan restaurants in NYC")
assert.deepEqual(
  composed.slice(1).map((item) => item.question),
  [
    "How many vegan restaurants are listed in NYC?",
    "Which borough has the most listed vegan restaurants?",
    "Which neighborhood has the most listed vegan restaurants?",
    "What does the vegan tag mean?",
  ]
)
assert.equal(base.some((item) => item.question === VEGAN_BEST_QUESTION), false)

const gluten = dietFaqs({
  label: "Gluten-Free",
  place: "NYC",
  count: 10,
  gradeA: 8,
  graded: 9,
  policy: "A gluten-free tag is not a certification.",
})
assert.equal(gluten.some((item) => item.question === VEGAN_BEST_QUESTION), false)

const page = readFileSync(new URL("../app/healthy-restaurants/[diet-type]/page.tsx", import.meta.url), "utf8")
assert.match(page, /if \(tag === "vegan"\)/)
assert.match(page, /veganBestFaq\(\{/)
assert.match(page, /count: totalCount/)
assert.match(page, /gradeA: gradeSplit\.gradeA/)
assert.match(page, /graded: gradeSplit\.graded/)
assert.match(page, /displayedGradeCode\(row\) === "A"/)
assert.match(page, /faqs=\{faqs\}/)
assert.equal(page.includes(VEGAN_BEST_QUESTION), false)

const hubCopy = readFileSync(new URL("../lib/hub-copy.ts", import.meta.url), "utf8")
assert.equal(hubCopy.includes(VEGAN_BEST_QUESTION), false)

const schema = readFileSync(new URL("../components/faq-schema.tsx", import.meta.url), "utf8")
assert.match(schema, /"@type": "FAQPage"/)
assert.match(schema, /name: faq\.question/)
assert.match(schema, /text: faq\.answer/)

console.log("vegan best faq tests passed")
