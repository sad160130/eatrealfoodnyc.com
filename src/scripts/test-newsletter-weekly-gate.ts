import assert from "node:assert/strict"
import { buildNewsletterIssue, newsletterIssueBlockers, newsletterIssueLinks } from "../lib/newsletter-issue"
import { NEWSLETTER_HOLD_IDS, NEWSLETTER_NEVER_MAIL_IDS, newsletterMailingEmails } from "../lib/newsletter-subscribers"
import { runNewsletterWeekly } from "../lib/newsletter-weekly"

const neverMail = [4, 5, 14, 15, 17, 18, 20, 21, 23, 24, 25, 27, 28, 32, 33, 39, 40, 41, 43, 44, 47, 48, 50, 54, 55, 56, 57, 58, 61, 62, 65, 67, 68]
const hold = [34, 42, 52]
assert.deepEqual([...NEWSLETTER_NEVER_MAIL_IDS], neverMail)
assert.deepEqual([...NEWSLETTER_HOLD_IDS], hold)

const mailed = newsletterMailingEmails([
  { id: 3, email: "keep@example.com" },
  { id: 4, email: "never@example.com" },
  { id: 34, email: "hold@example.com" },
  { id: 70, email: "also@example.com" },
])
assert.deepEqual(mailed, ["keep@example.com", "also@example.com"])

const now = new Date("2026-11-19T14:00:00.000Z")
const thin = buildNewsletterIssue([
  {
    name: "Only Grade A",
    slug: "only-grade-a",
    borough: "Manhattan",
    neighborhood: "East Village",
    inspection_grade: "A",
    inspection_date: "11/19/2026",
    is_published: true,
  },
], "2026-11-19")
assert.equal(newsletterIssueBlockers(thin).includes("new listings section is empty"), true)
assert.equal(thin.text.includes("\u2014") || thin.html.includes("\u2013"), false)

const ready = buildNewsletterIssue([
  {
    name: "Ready Cafe",
    slug: "ready-cafe",
    borough: "Manhattan",
    neighborhood: "East Village",
    inspection_grade: "A",
    inspection_date: "11/19/2026",
    created_at: "2026-11-18",
    is_published: true,
  },
], "2026-11-19")
assert.deepEqual(newsletterIssueBlockers(ready), [])
assert.equal(ready.newListings.length, 1)
assert.equal(ready.ctas.some((cta) => cta.path === "/partner-with-us#optional-paid-placement"), true)
assert.equal(ready.ctas.some((cta) => cta.path === "/data#neighborhood-report"), true)
assert.equal(newsletterIssueLinks(ready).every((url) => url.includes("utm_source=newsletter")), true)

async function main() {
let delivered = false
const aborted = await runNewsletterWeekly({
  now,
  allowLive: true,
  loadRestaurants: async () => [],
  loadConfirmedEmails: async () => ["reader@example.com"],
  deliver: async () => {
    delivered = true
    return { sent: 1, failed: 0, skipped: 0, capped: false }
  },
  checkLink: async () => true,
})
assert.equal(aborted.aborted, true)
assert.equal(aborted.sent, 0)
assert.equal(delivered, false)

const brokenLink = await runNewsletterWeekly({
  now,
  allowLive: true,
  loadRestaurants: async () => [{
    name: "Ready Cafe",
    slug: "ready-cafe",
    borough: "Manhattan",
    neighborhood: "East Village",
    inspection_grade: "A",
    inspection_date: "11/19/2026",
    created_at: "2026-11-18",
    is_published: true,
  }],
  loadConfirmedEmails: async () => ["reader@example.com"],
  deliver: async () => {
    delivered = true
    return { sent: 1, failed: 0, skipped: 0, capped: false }
  },
  checkLink: async () => false,
})
assert.equal(brokenLink.aborted, true)
assert.equal(delivered, false)

console.log("newsletter weekly gate tests passed")
}

main()
