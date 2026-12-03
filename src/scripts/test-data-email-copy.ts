import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { HIGH_SCORE } from "../lib/compliance-csv"
import { DATA_SAMPLE_LIMIT } from "../lib/data-sample"
import {
  EMAIL_CONTENTS_CTA_SOURCE,
  EMAIL_CONTENTS_HEADING,
  PRE_PERMIT_SENTENCE,
  emailContentsCopy,
  type EmailContentsCopy,
} from "../lib/data-email-copy"

const HYPE = /\b(unlock|supercharge|game-changer|game changer|revolutionary)\b/i
const DASH = /[—–]/

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function wordCount(sentence: string): number {
  return sentence.replace(/[.!?]+$/g, "").trim().split(/\s+/).filter(Boolean).length
}

function allSentences(copy: EmailContentsCopy): string[] {
  return [copy.heading, copy.subhead, ...copy.outcome, copy.leadsTitle, ...copy.leads, copy.openingsTitle, ...copy.openings, copy.cta].flatMap(
    sentences
  )
}

function assertCopyRules(copy: EmailContentsCopy, label: string) {
  for (const sentence of allSentences(copy)) {
    assert.equal(DASH.test(sentence), false, `${label} has a dash: ${sentence}`)
    assert.equal(HYPE.test(sentence), false, `${label} has hype: ${sentence}`)
    const words = wordCount(sentence)
    assert.ok(words <= 20, `${label} sentence has ${words} words: ${sentence}`)
    assert.ok(words > 0, `${label} has an empty sentence`)
  }
}

const live = emailContentsCopy({ pending: 374, highScore: 335, closed: 0, notInspected: 293, sampleLimit: DATA_SAMPLE_LIMIT })
assert.equal(live.heading, EMAIL_CONTENTS_HEADING)
assert.equal(live.heading, "The week's list is already filtered")
assert.match(live.subhead, /Two CSVs arrive each Monday/)
assert.match(live.subhead, /inspection leads/)
assert.match(live.subhead, /new openings/)
assert.equal(live.leadsTitle, "Inspection leads")
assert.equal(live.openingsTitle, "New openings")
assert.equal(live.leads.includes(PRE_PERMIT_SENTENCE), false)
assert.equal(live.openings.at(-1), PRE_PERMIT_SENTENCE)
assert.match(live.leads.join(" "), new RegExp(`score is ${HIGH_SCORE} or more`))
assert.match(live.leads.join(" "), /Grade C threshold/)
assert.match(live.leads.join(" "), /business status is not operational/)
assert.match(live.leads.join(" "), /374 Grade Pending rows/)
assert.match(live.leads.join(" "), new RegExp(`335 rows at ${HIGH_SCORE} points or more`))
assert.equal(/\b0\b/.test(live.leads.join(" ")), false, "a zero closed count is not shown")
assert.equal(live.leads.some((line) => /non-operational/.test(line)), false)
assert.match(live.openings.join(" "), /293 published listings match this rule/)
assert.match(live.openings.join(" "), /blank or N/)
assert.match(live.openings.join(" "), /new-openings\.csv/)
assert.match(live.leads.join(" "), /inspection-leads\.csv/)
assert.equal(live.cta, `See ${DATA_SAMPLE_LIMIT} real rows in a free sample.`)
assertCopyRules(live, "live-shaped counts")

const zeros = emailContentsCopy({ pending: 0, highScore: 0, closed: 0, notInspected: 0, sampleLimit: DATA_SAMPLE_LIMIT })
assert.equal(/\b0\b/.test([...zeros.leads, ...zeros.openings, ...zeros.outcome].join(" ")), false)
assert.equal(zeros.leads.some((line) => /This database has/.test(line)), false)
assert.equal(zeros.openings.some((line) => /match this rule/.test(line)), false)
assert.match(zeros.leads.join(" "), /not operational/)
assert.equal(zeros.openings.at(-1), PRE_PERMIT_SENTENCE)
assertCopyRules(zeros, "all-zero counts")

const ones = emailContentsCopy({ pending: 1, highScore: 1, closed: 1, notInspected: 1, sampleLimit: DATA_SAMPLE_LIMIT })
assert.match(ones.leads.join(" "), /1 Grade Pending row\./)
assert.match(ones.leads.join(" "), new RegExp(`1 row at ${HIGH_SCORE} points or more`))
assert.match(ones.leads.join(" "), /1 non-operational row\./)
assert.match(ones.openings.join(" "), /1 published listing matches this rule/)
assertCopyRules(ones, "singular counts")

const grouped = emailContentsCopy({ pending: 1234, highScore: 0, closed: 2, notInspected: 0, sampleLimit: 0 })
assert.match(grouped.leads.join(" "), /1,234 Grade Pending rows/)
assert.equal(grouped.leads.some((line) => /points or more\./.test(line) && /This database has/.test(line)), false)
assert.match(grouped.leads.join(" "), /2 non-operational rows/)
assert.equal(grouped.openings.some((line) => /match this rule/.test(line)), false)
assert.equal(grouped.cta, "See a free sample of real rows.")
assert.equal(/\b0\b/.test(grouped.cta), false)
assertCopyRules(grouped, "grouped counts")

const page = readFileSync(new URL("../app/data/page.tsx", import.meta.url), "utf8")
assert.equal(page.split("<h1").length - 1, 1)
assert.match(page, /emailContentsCopy\(\{ pending, highScore, closed, notInspected, sampleLimit: DATA_SAMPLE_LIMIT \}\)/)
assert.match(page, /inspection_grade: \{ in: \["Z", "P"\] \}/)
assert.match(page, /inspection_score: \{ gte: HIGH_SCORE \}/)
assert.match(page, /NOT: \{ business_status: "OPERATIONAL" \}/)
assert.match(page, /inspection_date: null/)
assert.equal(page.includes("This directory does not store a pre-permit flag"), false)
assert.equal(page.includes("column is specified and left empty"), false)
assert.equal(page.includes("—"), false)

const cta = readFileSync(new URL("../components/data-product-cta.tsx", import.meta.url), "utf8")
assert.match(cta, /track\("data_cta_click", \{ source: EMAIL_CONTENTS_CTA_SOURCE \}\)/)
assert.match(cta, /href="#free-sample"/)
assert.equal(cta.includes("data_email_contents_click"), false)
assert.equal(EMAIL_CONTENTS_CTA_SOURCE, "what_in_email")

console.log("data email copy tests passed")
