import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { NEWSLETTER_SIGNUP_SUCCESS } from "../lib/newsletter-signup"
import { latestNewsletterIssuePath, welcomeContent } from "../lib/newsletter-mail"
import {
  newsletterCountryConfirmed,
  newsletterDomainHasMx,
  newsletterGmailDotBomb,
  newsletterRoleLocal,
} from "../lib/newsletter-mx"
import { newsletterSignupEmailOk } from "../lib/newsletter-email"

assert.equal(NEWSLETTER_SIGNUP_SUCCESS, "You're subscribed. Check your inbox for this week's picks.")
assert.equal(NEWSLETTER_SIGNUP_SUCCESS.includes("\u2014"), false)
assert.equal(NEWSLETTER_SIGNUP_SUCCESS.includes("\u2013"), false)

assert.equal(newsletterCountryConfirmed("US"), true)
assert.equal(newsletterCountryConfirmed("ca"), true)
assert.equal(newsletterCountryConfirmed(" us "), true)
assert.equal(newsletterCountryConfirmed("GB"), false)
assert.equal(newsletterCountryConfirmed(""), false)
assert.equal(newsletterCountryConfirmed(null), false)

for (const local of ["sales", "admin", "info", "support", "contact", "noreply", "marketing", "office", "hello"]) {
  assert.equal(newsletterRoleLocal(`${local}@example.com`), true, local)
  assert.equal(newsletterRoleLocal(`${local.toUpperCase()}+tag@example.com`), true, local)
}
assert.equal(newsletterRoleLocal("hello.there@example.com"), false)
assert.equal(newsletterRoleLocal("reader@example.com"), false)

assert.equal(newsletterGmailDotBomb("a.b.c.d.e@gmail.com"), true)
assert.equal(newsletterGmailDotBomb("a.b.c.d@gmail.com"), false)
assert.equal(newsletterSignupEmailOk("a.b.c.d@gmail.com"), false)
assert.equal(newsletterSignupEmailOk("a.b.c@gmail.com"), true)
assert.equal(newsletterSignupEmailOk("a..b@gmail.com"), false)
assert.equal(newsletterGmailDotBomb("a.b.c.d.e@googlemail.com"), true)
assert.equal(newsletterGmailDotBomb("a.b.c.d.e@example.com"), false)

async function main() {
assert.equal(await newsletterDomainHasMx("this-domain-should-not-exist.invalid", 50), true)

const issue = latestNewsletterIssuePath(new Date("2026-12-17T15:00:00.000Z"))
assert.equal(issue, "/newsletter/issues/2026-12-17")
const welcome = welcomeContent(`https://www.eatrealfoodnyc.com${issue}`, "https://www.eatrealfoodnyc.com/newsletter/unsubscribe?token=abc")
assert.match(welcome.text, /This week's issue/)
assert.match(welcome.text, /Unsubscribe/)
assert.equal(welcome.text.includes("confirm"), false)
assert.equal(welcome.html.includes("\u2014"), false)
assert.equal(welcome.text.includes("\u2013"), false)

const action = readFileSync(new URL("../app/actions/newsletter.ts", import.meta.url), "utf8")
const subscribers = readFileSync(new URL("../lib/newsletter-subscribers.ts", import.meta.url), "utf8")
const form = readFileSync(new URL("../components/newsletter-signup-form.tsx", import.meta.url), "utf8")
const page = readFileSync(new URL("../app/newsletter/page.tsx", import.meta.url), "utf8")
const home = readFileSync(new URL("../lib/home-newsletter.ts", import.meta.url), "utf8")
assert.match(action, /sendNewsletterWelcome/)
assert.equal(action.includes("sendNewsletterConfirmation"), false)
assert.equal(action.includes(".update"), false)
assert.match(action, /duplicate_unchanged/)
assert.match(action, /created_held/)
assert.match(action, /newsletterDomainHasMx/)
assert.match(action, /newsletterSignupEmailOk/)
assert.match(action, /x-vercel-ip-country/)
assert.match(action, /turnstileMode\.mode !== "enforced" && trap\.detail === "empty"/)
assert.match(subscribers, /confirmed,/)
assert.match(subscribers, /\$\{confirmed\}/)
assert.match(form, /NEWSLETTER_SIGNUP_SUCCESS/)
assert.match(form, /OpenGmailButton/)
assert.equal(form.includes("after you confirm"), false)
assert.equal(form.includes("confirmation link"), false)
assert.equal(page.includes("after you confirm"), false)
assert.equal(page.includes("confirmation link"), false)
assert.equal(home.includes("after you confirm"), false)

console.log("newsletter single opt-in tests passed")
}

main()
