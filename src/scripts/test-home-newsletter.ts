import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  HOME_NEWSLETTER_BUTTON,
  HOME_NEWSLETTER_HEADLINE,
  HOME_NEWSLETTER_TRUST,
  homeNewsletterCopy,
} from "../lib/home-newsletter"

const live = homeNewsletterCopy({
  gradeA: 1540,
  latestInspectionLabel: "November 28, 2026",
})

assert.equal(live.headline, HOME_NEWSLETTER_HEADLINE)
assert.equal(live.headline, "This week's Grade A list")
assert.equal(
  live.subhead,
  "1,540 published listings hold a NYC DOHMH Grade A. The newest inspection date on a published listing is November 28, 2026. Thursday's email lists those with an inspection date in the last seven days, and the neighborhood with the most."
)
assert.equal(live.buttonLabel, HOME_NEWSLETTER_BUTTON)
assert.equal(live.buttonLabel, "Get the weekly Grade A list")
assert.equal(live.trustLine, HOME_NEWSLETTER_TRUST)
assert.equal(live.trustLine, "Free. One email a week, after you confirm. Unsubscribe anytime.")
assert.equal(live.subhead.includes("$"), false)
assert.equal(live.subhead.toLowerCase().includes("subscriber"), false)

const noDate = homeNewsletterCopy({ gradeA: 1540, latestInspectionLabel: null })
assert.equal(noDate.subhead.includes("newest inspection"), false)
assert.equal(
  noDate.subhead,
  "1,540 published listings hold a NYC DOHMH Grade A. Thursday's email lists those with an inspection date in the last seven days, and the neighborhood with the most."
)

const none = homeNewsletterCopy({ gradeA: 0, latestInspectionLabel: "November 28, 2026" })
assert.equal(none.headline, HOME_NEWSLETTER_HEADLINE)
assert.equal(none.subhead.includes("0 published"), false)
assert.equal(none.subhead.includes("November 28, 2026"), true)
assert.equal(
  none.subhead,
  "The newest inspection date on a published listing is November 28, 2026. Thursday's email lists published restaurants with a current NYC DOHMH Grade A inspected in the last seven days, and the neighborhood with the most."
)

const empty = homeNewsletterCopy({ gradeA: 0, latestInspectionLabel: null })
assert.equal(empty.subhead.includes("0"), false)
assert.equal(
  empty.subhead,
  "Thursday's email lists published restaurants with a current NYC DOHMH Grade A inspected in the last seven days, and the neighborhood with the most."
)

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8")
assert.match(page, /homeNewsletterCopy/)
assert.match(page, /headline=\{newsletter\.headline\}/)
assert.match(page, /subhead=\{newsletter\.subhead\}/)
assert.match(page, /buttonLabel=\{newsletter\.buttonLabel\}/)
assert.match(page, /trustLine=\{newsletter\.trustLine\}/)
assert.equal(page.split("<h1").length - 1, 1)

const signup = readFileSync(new URL("../components/newsletter-signup-form.tsx", import.meta.url), "utf8")
const wrapper = readFileSync(new URL("../components/newsletter-signup.tsx", import.meta.url), "utf8")
assert.match(signup, /subscribeNewsletter/)
assert.match(signup, /track\("newsletter_signup"/)
assert.match(signup, /result\.delivery/)
assert.match(signup, /name="email"/)
assert.match(signup, /name="consent"/)
assert.match(signup, /name="source_path"/)
assert.match(signup, /NEWSLETTER_HONEYPOT_FIELD/)
assert.equal(signup.includes("company_website"), false)
assert.match(signup, /name="started_at"/)
assert.match(signup, /Grade A Eats This Week/)
assert.match(signup, /What you get/)
assert.match(signup, /Signing up…/)
assert.match(wrapper, /NewsletterSignupForm/)
assert.match(wrapper, /headline=\{headline\}/)
assert.match(wrapper, /subhead=\{subhead\}/)
assert.match(wrapper, /buttonLabel=\{buttonLabel\}/)
assert.match(wrapper, /trustLine=\{trustLine\}/)

const action = readFileSync(new URL("../app/actions/newsletter.ts", import.meta.url), "utf8")
assert.match(action, /export async function subscribeNewsletter/)
assert.equal(signup.includes("/api/newsletter"), false)

console.log("home newsletter copy tests passed")
