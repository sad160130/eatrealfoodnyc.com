import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  CATERING_FORM_DISCLOSURE,
  CATERING_FORM_ID,
  CATERING_HERO_CTA_LABEL,
  CATERING_HERO_HEADING,
  cateringHeroCopy,
} from "../lib/catering-hero"
import { CATERING_FAQS, CATERING_REQUEST_SECTIONS } from "../lib/money-pages"
import { wordCount } from "../lib/hub-record"

const live = cateringHeroCopy({ published: 2212, gradeA: 1349 })
assert.equal(live.heading, "Office and holiday party food from a Grade A kitchen")
assert.equal(
  live.subhead,
  "1,349 of 2,212 published listings hold a NYC Department of Health Grade A. One short form sends the date, the headcount, and the neighborhood."
)
assert.equal(live.ctaLabel, "Send a free catering request")
assert.equal(live.disclosure, CATERING_FORM_DISCLOSURE)
assert.equal(live.heading, CATERING_HERO_HEADING)
assert.equal(live.ctaLabel, CATERING_HERO_CTA_LABEL)

const proof = `${live.heading} ${live.subhead}`
assert.equal(proof.includes("does not take payment"), false)
assert.equal(proof.includes("price"), false)
assert.equal(proof.toLowerCase().includes("book"), false)
assert.equal(proof.includes("guarantee"), false)
assert.equal(proof.includes("within"), false)
assert.equal(proof.includes("today"), false)
assert.equal(proof.includes("tomorrow"), false)

assert.equal(CATERING_FORM_DISCLOSURE.split("does not take payment").length - 1, 1)
assert.match(CATERING_FORM_DISCLOSURE, /free/)
assert.match(CATERING_FORM_DISCLOSURE, /A restaurant decides whether it caters/)
assert.equal(CATERING_FORM_DISCLOSURE.includes("$"), false)

const one = cateringHeroCopy({ published: 10, gradeA: 1 })
assert.equal(
  one.subhead,
  "1 of 10 published listings hold a NYC Department of Health Grade A. One short form sends the date, the headcount, and the neighborhood."
)

const noGrade = cateringHeroCopy({ published: 10, gradeA: 0 })
assert.equal(noGrade.subhead.includes("0 of"), false)
assert.equal(noGrade.subhead.includes("Grade A."), false)
assert.match(noGrade.subhead, /10 published listings/)
assert.match(noGrade.subhead, /One short form/)

const empty = cateringHeroCopy({ published: 0, gradeA: 0 })
assert.equal(empty.subhead.includes("0"), false)
assert.match(empty.subhead, /One short form sends the date, the headcount, and the neighborhood/)
assert.equal(empty.disclosure, live.disclosure)

const fractional = cateringHeroCopy({ published: 10.5, gradeA: 4.2 })
assert.equal(fractional.subhead.includes("10.5"), false)
assert.equal(fractional.subhead.includes("4.2"), false)
assert.equal(fractional.subhead.includes("0"), false)

const page = readFileSync(new URL("../app/catering/page.tsx", import.meta.url), "utf8")
assert.match(page, /cateringHeroCopy/)
assert.match(page, /published: snapshot\.publishedCount/)
assert.match(page, /gradeA: snapshot\.gradeAPublished/)
assert.match(page, /HolidayHeroCta/)
assert.equal(page.split("<HolidayHeroCta").length - 1, 1)
assert.equal(page.split("<h1").length - 1, 1)
assert.match(page, /CATERING_FORM_ID/)
assert.match(page, /href=\{"#" \+ CATERING_FORM_ID\}/)
assert.equal(CATERING_FORM_ID, "catering-request")
assert.equal(page.split("hero.disclosure").length - 1, 1)
assert.match(page, /HolidayCateringBanner/)
assert.match(page, /UpdatedWebPage/)
assert.match(page, /latestInspectionLabel/)
assert.match(page, /dataAsOfSentence\(snapshot\.latestInspectionLabel\)/)
assert.match(page, /CATERING_REQUEST_SECTIONS/)
assert.equal(page.includes("dek mt-4 hidden md:block"), false)
assert.equal(page.includes("dek mt-8 md:hidden"), false)
assert.equal(page.includes("does not take payment"), false)
assert.equal(page.includes("Request catering in NYC"), false)
assert.equal(page.includes("CATERING_INTRO"), false)
assert.equal(page.split("<CateringForm").length - 1, 1)

const faqs = readFileSync(new URL("../lib/money-pages.ts", import.meta.url), "utf8")
assert.equal(faqs.includes("CATERING_INTRO"), false)
assert.match(faqs, /Does it cost anything to request catering/)
assert.match(faqs, /does not collect payment on this page/)
assert.match(faqs, /What is saved when I send the catering form/)
assert.match(faqs, /Which restaurants can the request name/)
const added = [
  ...CATERING_REQUEST_SECTIONS.flatMap((section) => [section.heading, ...section.paragraphs]),
  ...CATERING_FAQS.slice(-2).flatMap((faq) => [faq.question, faq.answer]),
].join(" ")
const addedWords = wordCount(added)
assert.ok(addedWords >= 250 && addedWords <= 340, `catering addition is ${addedWords} words`)
assert.doesNotMatch(added, /\u2014/)
assert.doesNotMatch(added, /guarantee|within \d|partner name|reply within/i)
assert.match(added, /published listing/)
assert.match(added, /1 to 5,000/)

console.log("catering hero tests passed")
