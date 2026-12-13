import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { HIGH_SCORE } from "../lib/compliance-csv"
import { DATA_SAMPLE_LIMIT } from "../lib/data-sample"
import { DATA_PRODUCT } from "../config/data-product"
import { DATA_HERO_CTA_LABEL, DATA_HERO_HEADING, dataHeroCopy } from "../lib/data-hero"

const DASH = /[—–]| -- /
const HYPE = /\b(unlock|supercharge|game-changer|game changer|revolutionary|ultimate)\b/i

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function wordCount(sentence: string): number {
  return sentence.replace(/[.!?]+$/g, "").trim().split(/\s+/).filter(Boolean).length
}

function assertCopy(text: string, label: string) {
  assert.equal(DASH.test(text), false, `${label} has a dash`)
  assert.equal(HYPE.test(text), false, `${label} has hype`)
  assert.equal(text.includes("$"), false, `${label} mentions a price`)
  for (const sentence of sentences(text)) {
    const words = wordCount(sentence)
    assert.ok(words > 0 && words <= 20, `${label} sentence has ${words} words: ${sentence}`)
  }
}

const live = dataHeroCopy({
  pending: 401,
  highScore: 332,
  closed: 0,
  notInspected: 293,
  rowsAsOfLabel: "December 8, 2026",
})
assert.equal(live.heading, DATA_HERO_HEADING)
assert.equal(live.heading, "Two Monday CSVs: Grade Pending, high scores, closures, and new openings.")
assert.equal(/\d/.test(live.heading), false)
assert.equal(
  live.subhead,
  `401 Grade Pending rows. 332 rows at ${HIGH_SCORE} or more points. 0 non-operational rows. 293 published listings not yet inspected. Grade Pending, high scores, and non-operational rows share one CSV. New openings are the other. Rows as of December 8, 2026.`
)
assert.equal(live.ctaLabel, "Email me 10 free rows")
assert.equal(live.ctaLabel, DATA_HERO_CTA_LABEL)
assert.equal(live.ctaLabel, `Email me ${DATA_SAMPLE_LIMIT} free rows`)
assertCopy(`${live.heading} ${live.subhead}`, "live counts")

const one = dataHeroCopy({ pending: 1, highScore: 1, closed: 1, notInspected: 1, rowsAsOfLabel: null })
assert.equal(
  one.subhead,
  `1 Grade Pending row. 1 row at ${HIGH_SCORE} or more points. 1 non-operational row. 1 published listing not yet inspected. Grade Pending, high scores, and non-operational rows share one CSV. New openings are the other.`
)
assert.equal(one.subhead.includes("Rows as of"), false)
assertCopy(`${one.heading} ${one.subhead}`, "singular")

const grouped = dataHeroCopy({
  pending: 1234,
  highScore: 0,
  closed: 2,
  notInspected: 0,
  rowsAsOfLabel: "  December 8, 2026  ",
})
assert.match(grouped.subhead, /1,234 Grade Pending rows/)
assert.match(grouped.subhead, /0 rows at 28 or more points/)
assert.match(grouped.subhead, /2 non-operational rows/)
assert.match(grouped.subhead, /0 published listings not yet inspected/)
assert.match(grouped.subhead, /Rows as of December 8, 2026\.$/)
assertCopy(`${grouped.heading} ${grouped.subhead}`, "grouped")

for (const broken of [
  { pending: 1.5, highScore: 1, closed: 1, notInspected: 1 },
  { pending: Number.NaN, highScore: 1, closed: 1, notInspected: 1 },
  { pending: -1, highScore: 1, closed: 1, notInspected: 1 },
]) {
  const copy = dataHeroCopy({ ...broken, rowsAsOfLabel: "December 8, 2026" })
  assert.equal(copy.subhead.includes("1.5"), false)
  assert.equal(/\bNaN\b/.test(copy.subhead), false)
  assert.equal(copy.subhead.startsWith("Grade Pending, high scores, and non-operational rows share one CSV."), true)
  assert.match(copy.subhead, /Rows as of December 8, 2026\./)
  assertCopy(`${copy.heading} ${copy.subhead}`, "broken count")
}

const undated = dataHeroCopy({ pending: -1, highScore: 0, closed: 0, notInspected: 0, rowsAsOfLabel: "—" })
assert.equal(undated.subhead.includes("—"), false)
assert.equal(undated.subhead.includes("Rows as of"), false)
assert.equal(undated.heading, live.heading)

const page = readFileSync(new URL("../app/data/page.tsx", import.meta.url), "utf8")
const cta = readFileSync(new URL("../components/data-product-cta.tsx", import.meta.url), "utf8")
const product = readFileSync(new URL("../config/data-product.ts", import.meta.url), "utf8")
assert.equal(page.split("<h1").length - 1, 1)
assert.match(page, /dataHeroCopy\(\{/)
assert.match(page, /pending,/)
assert.match(page, /highScore,/)
assert.match(page, /closed,/)
assert.match(page, /notInspected,/)
assert.match(page, /rowsAsOfLabel: newestInspectionLabel/)
assert.equal(page.split("<DataHeroCta").length - 1, 1)
assert.match(page, /<DataHeroCta label=\{hero\.ctaLabel\} \/>/)
const h1At = page.indexOf("<h1")
const ctaAt = page.indexOf("<DataHeroCta")
const introAt = page.indexOf("{dataIntro.map")
const paidAt = page.indexOf("<DataProductCta")
const updatedAt = page.indexOf("<UpdatedWebPage")
assert.ok(h1At >= 0 && h1At < ctaAt && ctaAt < introAt && introAt < updatedAt && updatedAt < paidAt)
assert.equal(page.includes("The inspection changes before you hear about it."), false)
assert.equal(page.includes("This is the data section of Eat Real Food NYC."), false)
assert.match(page, /UpdatedWebPage/)
assert.match(page, /Buy the report/)
assert.match(page, /priceMonthlyUsd/)
assert.match(page, /priceYearlyUsd/)
assert.match(page, /priceUsd/)
assert.equal(page.includes("—"), false)
assert.match(cta, /href="#free-sample"/)
assert.match(cta, /data_hero_cta_click/)
assert.match(cta, /\{label\}/)
assert.match(product, /priceMonthlyUsd: 79/)
assert.match(product, /priceYearlyUsd: 790/)
assert.match(product, /priceUsd: 109/)
assert.match(product, /https:\/\/buy\.stripe\.com\/14A6oHbt93sc7sqgu1cV203/)
assert.match(product, /https:\/\/buy\.stripe\.com\/5kQ9AT7cT5Ak4ge3HfcV204/)
assert.match(product, /https:\/\/buy\.stripe\.com\/28E9ATeFl9QAbIG0v3cV206/)

const buyerAnswer = `${DATA_PRODUCT.name} emails two CSVs every Monday: inspection leads in one file and new openings in the other. A free ${DATA_SAMPLE_LIMIT}-row sample is on this page, with no card.`
const buyerWords = buyerAnswer.split(/\s+/).filter(Boolean)
assert.ok(buyerWords.length >= 28 && buyerWords.length <= 40, `buyer answer is ${buyerWords.length} words`)
assert.match(page, /\{DATA_PRODUCT\.name\} emails two CSVs every Monday: inspection leads in one file and new openings in the other\. A free \{DATA_SAMPLE_LIMIT\}-row sample is on this page, with no card\./)
const subheadAt = page.indexOf("{hero.subhead}")
const answerAt = page.indexOf("emails two CSVs every Monday")
const heroCtaAt = page.indexOf("<DataHeroCta")
assert.ok(subheadAt >= 0 && subheadAt < answerAt && answerAt < heroCtaAt)
const heroWords = `${live.heading} ${live.subhead}`.split(/\s+/).filter(Boolean).length
assert.ok(heroWords + buyerWords.length <= 100, `answer ends at word ${heroWords + buyerWords.length}`)
assert.match(page, /<h2 id="what-in-email" className="h2-serif">Which restaurants are on this week&apos;s list\?<\/h2>/)
assert.equal(page.includes("Data checked by"), false)
assert.match(page, /title: DATA_WEEKLY_TITLE/)
assert.match(page, /function emptySampleScore/)
assert.match(page, /score === "\\u2014" \? "None"/)
assert.equal(page.includes("\u2014"), false)
assert.equal(page.includes(" -- "), false)

console.log("data hero tests passed")
