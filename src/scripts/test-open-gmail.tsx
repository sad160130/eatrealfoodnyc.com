import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import OpenGmailButton from "../components/open-gmail-button"
import { OPEN_GMAIL_HREF, OPEN_GMAIL_LABEL, OPEN_GMAIL_NOTE } from "../lib/open-gmail"

const EM = "\u2014"
const EN = "\u2013"

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

assert.equal(
  OPEN_GMAIL_HREF,
  "https://mail.google.com/mail/u/0/#search/from%3A%40eatrealfoodnyc.com+in%3Aanywhere"
)
assert.equal(OPEN_GMAIL_LABEL, "Open Gmail")
assert.match(OPEN_GMAIL_NOTE, /Spam and Promotions/)
assert.equal(OPEN_GMAIL_HREF.includes(EM) || OPEN_GMAIL_NOTE.includes(EM), false)
assert.equal(OPEN_GMAIL_HREF.includes(EN) || OPEN_GMAIL_NOTE.includes(EN), false)

const html = renderToStaticMarkup(<OpenGmailButton />)
assert.match(html, /<a /)
assert.equal(html.includes(`href="${OPEN_GMAIL_HREF}"`), true)
assert.match(html, /target="_blank"/)
assert.match(html, /rel="noopener noreferrer"/)
assert.match(html, />Open Gmail</)
assert.match(html, /Spam and Promotions/)
assert.equal(html.includes(EM), false)
assert.equal(html.includes(EN), false)

const darkHtml = renderToStaticMarkup(<OpenGmailButton tone="dark" />)
assert.match(darkHtml, /Open Gmail/)
assert.match(darkHtml, /target="_blank"/)

const form = read("../components/newsletter-signup-form.tsx")
const prompt = read("../components/newsletter-page-prompt.tsx")
const confirm = read("../app/newsletter/confirm/page.tsx")
const claim = read("../components/claim-form.tsx")
const listing = read("../app/restaurants/[slug]/page.tsx")
const approval = read("../lib/claim-approval.ts")
const approvalMail = read("../lib/claim-approval-mail.ts")
const featured = read("../components/claimed-featured-panel.tsx")
const script = read("./approve-claim.ts")
const admin = read("../app/api/admin/approve-claim/route.ts")

assert.match(form, /OpenGmailButton/)
assert.match(form, /NEWSLETTER_SIGNUP_SUCCESS/)
assert.match(prompt, /NewsletterSignupForm/)
assert.equal(prompt.includes("onSuccess={() => setVisible(false)}"), false)
assert.match(confirm, /OpenGmailButton/)
assert.match(confirm, /check spam or promotions/)
assert.match(claim, /OpenGmailButton/)
assert.match(claim, /If the claim is approved, we will email you/)
assert.match(claim, /\$49\/month/)
assert.match(claim, /href="\/partner-with-us\?ref=listing#featured"/)
assert.match(claim, /Payment never changes an official grade or a ranking/)
assert.equal(claim.includes(EM) || claim.includes(EN), false)

assert.match(approval, /UPDATE restaurants r SET is_verified = true/)
assert.match(listing, /restaurant\.isVerified \? null :/)
assert.match(listing, /claimed=\{Boolean\(restaurant\.isVerified\)\}/)
assert.match(listing, /<OwnerPartnerPricing path=\{`\/restaurants\/\$\{restaurant\.slug\}`\} place=\{restaurant\.neighborhood \?\? undefined\} claimSlug=\{restaurant\.slug\} claimed=\{Boolean\(restaurant\.isVerified\)\} \/>/)
assert.match(featured, /Featured \$\{partnerTierPrice\(featured\)\}|Featured \{partnerTierPrice\(featured\)\}/)
assert.match(featured, /href="\/partner-with-us\?ref=listing#featured"/)
assert.match(featured, /Payment never changes an official grade/)
assert.match(approvalMail, /\$49\/month/)
assert.match(approvalMail, /CLAIM_PARTNER_URL/)
assert.match(approvalMail, /Payment never changes a grade or directory ranking/)
assert.match(admin, /notifyClaimApproved/)
assert.match(script, /notifyClaimApproved/)
assert.ok(script.indexOf("if (!apply)") < script.indexOf("await approveClaim("))
assert.ok(script.indexOf("await approveClaim(") < script.indexOf("await notifyClaimApproved("))

console.log("open gmail and claim featured tests passed")
