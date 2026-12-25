import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dietFaqs } from "../lib/hub-copy"
import {
  GLUTEN_FREE_BEST_DATASET,
  GLUTEN_FREE_BEST_GRADE_SENTENCE,
  GLUTEN_FREE_BEST_PICK_LIMIT,
  GLUTEN_FREE_BEST_QUESTION,
  glutenFreeBestAnswer,
  glutenFreeBestFaq,
  glutenFreeBestNames,
} from "../lib/gluten-free-best-faq"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

assert.equal(GLUTEN_FREE_BEST_QUESTION, "Best gluten-free restaurants in NYC")
assert.equal(GLUTEN_FREE_BEST_DATASET, "NYC DOHMH dataset 43nn-pn8j")
assert.equal(
  GLUTEN_FREE_BEST_GRADE_SENTENCE,
  "Grade A is an official NYC DOHMH food-safety inspection letter, not a taste ranking."
)
assert.equal(GLUTEN_FREE_BEST_PICK_LIMIT, 3)
assert.equal(GLUTEN_FREE_BEST_QUESTION.includes(EM), false)
assert.equal(GLUTEN_FREE_BEST_QUESTION.includes(EN), false)

const live = glutenFreeBestAnswer({
  count: 37,
  gradeA: 29,
  graded: 30,
  names: [
    "TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Astoria - NYC",
    "TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Upper West Side - NYC",
    "TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Midtown East - NYC",
    "Kesté Pizza e Vino",
  ],
})
assert.equal(
  live,
  "Best gluten-free restaurants in NYC: 37 gluten-free restaurants are listed, and 29 of 30 with a letter grade hold Grade A (NYC DOHMH dataset 43nn-pn8j). Grade A listings on this page include TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Astoria - NYC, TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Upper West Side - NYC, and TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Midtown East - NYC. Grade A is an official NYC DOHMH food-safety inspection letter, not a taste ranking."
)
assert.equal(live.includes("Kesté Pizza e Vino"), false)
assert.match(live, /37/)
assert.match(live, /29/)
assert.match(live, /43nn-pn8j/)
assert.match(live, /food-safety inspection letter/)
assert.match(live, /not a taste ranking/)
assert.equal(live.includes(EM), false)
assert.equal(live.includes(EN), false)

const other = glutenFreeBestAnswer({ count: 12, gradeA: 1, graded: 4, names: ["Only One"] })
assert.match(other, /12 gluten-free restaurants are listed, and 1 of 4 with a letter grade holds Grade A/)
assert.match(other, /include Only One\./)
assert.equal(other.includes(EM), false)
assert.equal(other.includes(EN), false)

const big = glutenFreeBestAnswer({ count: 1200, gradeA: 1000, graded: 1100, names: [] })
assert.match(big, /1,200 gluten-free restaurants are listed, and 1,000 of 1,100 with a letter grade hold Grade A/)
assert.equal(big.includes("include"), false)

const dashed = glutenFreeBestAnswer({
  count: 3,
  gradeA: 2,
  graded: 2,
  names: [`Cafe${EM}North`, `Spot${EN}East`, "Third"],
})
assert.equal(dashed.includes(EM), false)
assert.equal(dashed.includes(EN), false)
assert.match(dashed, /Cafe - North, Spot - East, and Third/)

const blanks = glutenFreeBestAnswer({ count: 5, gradeA: 3, graded: 4, names: ["  ", ""] })
assert.equal(blanks.includes("include"), false)

const noneGraded = glutenFreeBestAnswer({ count: 4, gradeA: 0, graded: 2, names: ["Should Not Appear"] })
assert.match(noneGraded, /4 gluten-free restaurants are listed\. None of 2 with a letter grade holds Grade A/)
assert.equal(noneGraded.includes("Should Not Appear"), false)

const ungraded = glutenFreeBestAnswer({ count: 1, gradeA: 0, graded: 0, names: ["Nope"] })
assert.match(ungraded, /1 gluten-free restaurant is listed\. None has a matched NYC DOHMH letter grade/)
assert.equal(ungraded.includes("Nope"), false)

const one = glutenFreeBestAnswer({ count: 1, gradeA: 1, graded: 1, names: ["Solo"] })
assert.match(one, /1 gluten-free restaurant is listed, and 1 of 1 with a letter grade holds Grade A/)
assert.match(one, /include Solo\./)

assert.deepEqual(glutenFreeBestNames(["A", "A", "B", "C", "D"]), ["A", "B", "C"])

const faq = glutenFreeBestFaq({
  count: 37,
  gradeA: 29,
  graded: 30,
  names: [
    "TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Astoria - NYC",
    "TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Upper West Side - NYC",
    "TAP Brazilian Café - 100% Gluten-Free | Tapioca Sandwiches & Açaí | Midtown East - NYC",
  ],
})
assert.equal(faq.question, GLUTEN_FREE_BEST_QUESTION)
assert.equal(faq.answer, live)

const base = dietFaqs({
  label: "Gluten-Free",
  place: "NYC",
  count: 37,
  gradeA: 29,
  graded: 30,
  topBorough: { name: "Manhattan", count: 26 },
  topNeighborhood: { name: "Hell's Kitchen", borough: "Manhattan", count: 3 },
  policy:
    "We tag a restaurant gluten-free only when it identifies that way or has substantial gluten-free menu coverage. A single dish is not enough, and a missing grade is not a dietary claim.",
})
const composed = [faq, ...base]
assert.equal(composed.length, 5)
assert.equal(composed[0]?.question, "Best gluten-free restaurants in NYC")
assert.deepEqual(
  composed.slice(1).map((item) => item.question),
  [
    "How many gluten-free restaurants are listed in NYC?",
    "Which borough has the most listed gluten-free restaurants?",
    "Which neighborhood has the most listed gluten-free restaurants?",
    "What does the gluten-free tag mean?",
  ]
)
assert.equal(base.some((item) => item.question === GLUTEN_FREE_BEST_QUESTION), false)

const vegan = dietFaqs({
  label: "Vegan",
  place: "NYC",
  count: 10,
  gradeA: 8,
  graded: 9,
  policy: "A vegan tag is not a certification.",
})
assert.equal(vegan.some((item) => item.question === GLUTEN_FREE_BEST_QUESTION), false)

const page = readFileSync(new URL("../app/healthy-restaurants/[diet-type]/page.tsx", import.meta.url), "utf8")
assert.match(page, /if \(tag === "gluten-free"\)/)
assert.match(page, /glutenFreeBestFaq\(\{/)
assert.match(page, /count: totalCount/)
assert.match(page, /gradeA: gradeSplit\.gradeA/)
assert.match(page, /graded: gradeSplit\.graded/)
assert.match(page, /displayedGradeCode\(row\) === "A"/)
assert.match(page, /faqs=\{faqs\}/)
assert.equal(page.includes(GLUTEN_FREE_BEST_QUESTION), false)

const hubCopy = readFileSync(new URL("../lib/hub-copy.ts", import.meta.url), "utf8")
assert.equal(hubCopy.includes(GLUTEN_FREE_BEST_QUESTION), false)

const schema = readFileSync(new URL("../components/faq-schema.tsx", import.meta.url), "utf8")
assert.match(schema, /"@type": "FAQPage"/)
assert.match(schema, /name: faq\.question/)
assert.match(schema, /text: faq\.answer/)

console.log("gluten-free best faq tests passed")
