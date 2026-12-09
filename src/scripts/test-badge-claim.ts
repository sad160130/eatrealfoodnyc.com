import { readFileSync } from "node:fs"
import { badgeKind, badgeSnippet, inspectionLabel, renderBadgeSvg } from "../lib/badge"
import { claimContent, claimOutcomeLog, claimTrapError, inspectClaimTrap, validateClaim } from "../lib/claim-submission"
import { CLAIM_HONEYPOT_FIELD, FORM_CLOCK_SKEW_MS, FORM_MAX_SUBMIT_MS, FORM_MIN_SUBMIT_MS, honeypotFieldIsOpaque, repairFormStartedAt } from "../lib/form-trap"

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
  console.log("ok: " + message)
}

assert(badgeKind("A") === "grade-a", "A is a Grade A badge")
assert(badgeKind("a") === "grade-a", "lowercase a is a Grade A badge")
assert(badgeKind("B") === "listed", "B is the neutral badge")
assert(badgeKind("Z") === "listed", "pending is the neutral badge")
assert(badgeKind(null) === "listed", "a missing grade is the neutral badge")
assert(badgeKind("") === "listed", "a blank grade is the neutral badge")

assert(inspectionLabel("11/10/2026") === "Inspected Nov 2026", "inspection month uses the stored date")
assert(inspectionLabel("1/1/1900") === null, "the 1900 placeholder is not an inspection month")
assert(inspectionLabel(null) === null, "a missing date has no inspection line")

const gradeA = renderBadgeSvg({ kind: "grade-a", inspected: "Inspected Nov 2026", theme: "light", width: 180, height: 60 })
assert(gradeA.includes("<title>Grade A on Eat Real Food NYC</title>"), "Grade A svg has a title")
assert(gradeA.includes(">Grade A<"), "Grade A svg shows the letter grade")
assert(gradeA.includes("Inspected Nov 2026"), "Grade A svg shows the inspection month")
assert(gradeA.includes('width="180"'), "default badge is 180 wide")

const smallDark = renderBadgeSvg({ kind: "grade-a", inspected: "Inspected Nov 2026", theme: "dark", width: 140, height: 47 })
assert(smallDark.includes('width="140"') && smallDark.includes('fill="#1B3A2D"'), "small dark badge keeps a forest field")

const listed = renderBadgeSvg({ kind: "listed", inspected: null, theme: "light", width: 180, height: 60 })
assert(listed.includes("Listed on Eat Real Food NYC"), "neutral badge has no grade claim")
assert(!listed.includes(">Grade A<"), "neutral badge does not print Grade A")

const snippet = badgeSnippet("dirt-candy", "grade-a")
assert(snippet.includes('href="https://www.eatrealfoodnyc.com/restaurants/dirt-candy?ref=badge"'), "snippet links to the listing")
assert(snippet.includes('src="https://www.eatrealfoodnyc.com/badge/dirt-candy.svg"'), "snippet loads the svg")
assert(!snippet.includes("/logos/"), "a listing without a logo embed stays the badge only")
assert(!snippet.includes("nofollow"), "snippet does not nofollow our own page")

const withLogo = badgeSnippet("soom-soom-formerly-tamam", "grade-a", {
  src: "/logos/soom-soom.jpg",
  alt: "Soom Soom logo",
})
assert(withLogo.includes('src="https://www.eatrealfoodnyc.com/logos/soom-soom.jpg"'), "logo embed uses the absolute logo url")
assert(withLogo.includes('alt="Soom Soom logo"'), "logo embed keeps the owner alt text")
assert(withLogo.includes('width="64"') && withLogo.includes('height="64"'), "logo embed sets width and height")
assert(withLogo.includes("border-radius:50%"), "logo embed is rounded")
assert(withLogo.includes('src="https://www.eatrealfoodnyc.com/badge/soom-soom-formerly-tamam.svg"'), "logo embed still loads the badge svg")
const quoted = badgeSnippet("dirt-candy", "listed", { src: "/logos/a.jpg", alt: 'Say "hi" & co' })
assert(quoted.includes("Say &quot;hi&quot; &amp; co"), "logo alt is escaped")
assert(badgeSnippet("dirt-candy", "listed", { src: "https://cdn.example.com/a.jpg", alt: "Mark" }).includes('src="https://cdn.example.com/a.jpg"'), "an absolute logo url is kept")

const listingPage = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const badgePage = readFileSync(new URL("../app/restaurants/[slug]/badge/page.tsx", import.meta.url), "utf8")
const mark = readFileSync(new URL("../components/owner-logo.tsx", import.meta.url), "utf8")
assert(!listingPage.includes("soom-soom") && !badgePage.includes("soom-soom") && !mark.includes("soom-soom"), "logo components stay generic")
assert(listingPage.includes("OwnerLogoMark"), "the listing renders an owner logo when one is on file")
assert(badgePage.includes("OwnerLogoMark"), "the badge page previews an owner logo when one is on file")
assert(badgePage.includes("badgeSnippet(restaurant.slug, kind, logo)"), "the badge embed receives the owner logo")

assert(validateClaim({ restaurantSlug: "dirt-candy", name: "Ada", role: "Owner", email: "ada@example.com", phone: "2125550100" }) === null, "a complete claim is valid")
assert(validateClaim({ restaurantSlug: "", name: "Ada", role: "Owner", email: "ada@example.com", phone: "2125550100" }) === "missing", "a claim needs a restaurant")
const content = claimContent({
  restaurantSlug: "dirt-candy",
  name: "Ada",
  role: "Owner",
  email: "ada@example.com",
  phone: "2125550100",
  fixes: ["hours", "diet tags", "not-a-fix"],
  dietTags: ["vegan", "made-up"],
  notes: "Open until 10",
})
assert(content.includes("Fixes: hours, diet tags"), "corrections are stored as text")
assert(content.includes("Diet tags: vegan"), "known diet tags are stored")
assert(!content.includes("made-up") && !content.includes("not-a-fix"), "unknown corrections are dropped")
const now = 1_700_000_000_000
const filled = inspectClaimTrap({ honeypot: "http://spam", startedAt: "", now })
assert(!filled.ok && filled.reason === "honeypot", "a filled honeypot trips before the timer")
const blank = inspectClaimTrap({ honeypot: "  ", startedAt: String(now - 10_000), now })
assert(blank.ok, "an empty honeypot does not trip")
assert(FORM_MIN_SUBMIT_MS === 0, "a claim has no minimum wait")
assert(FORM_MAX_SUBMIT_MS === 7 * 24 * 60 * 60 * 1000, "a claim stamp stays valid for 7 days")
assert(FORM_CLOCK_SKEW_MS === 60 * 60 * 1000, "a claim clock may be up to an hour ahead")
const sameMs = inspectClaimTrap({ honeypot: "", startedAt: String(now), now })
assert(sameMs.ok, "a same-millisecond claim submit is accepted")
const twoDays = inspectClaimTrap({ honeypot: "", startedAt: String(now - 2 * 24 * 60 * 60 * 1000), now })
assert(twoDays.ok, "a 2-day-old claim stamp is accepted")
const ahead = inspectClaimTrap({ honeypot: "", startedAt: String(now + 30 * 60 * 1000), now })
assert(ahead.ok, "a claim stamp 30 minutes ahead is accepted")
const skewOk = inspectClaimTrap({ honeypot: "", startedAt: String(now + FORM_CLOCK_SKEW_MS), now })
assert(skewOk.ok, "a claim stamp one hour ahead is accepted")
const future = inspectClaimTrap({ honeypot: "", startedAt: String(now + FORM_CLOCK_SKEW_MS + 1), now })
assert(!future.ok && future.reason === "invalid", "a claim stamp more than one hour ahead is rejected")
const weekOld = inspectClaimTrap({ honeypot: "", startedAt: String(now - FORM_MAX_SUBMIT_MS), now })
assert(weekOld.ok, "a claim stamp exactly 7 days old is accepted")
const stale = inspectClaimTrap({ honeypot: "", startedAt: String(now - FORM_MAX_SUBMIT_MS - 1), now })
assert(!stale.ok && stale.reason === "invalid", "a claim stamp older than 7 days is rejected")
const missingClock = inspectClaimTrap({ honeypot: "", startedAt: "", now })
assert(!missingClock.ok && missingClock.reason === "invalid", "a direct claim post without a stamp is rejected")
assert(repairFormStartedAt("", now) === String(now), "an empty claim stamp is repaired to now")
assert(repairFormStartedAt(String(now - FORM_MAX_SUBMIT_MS - 1), now) === String(now), "a stale claim stamp is repaired to now")
assert(repairFormStartedAt(String(now), now) === String(now), "a valid claim stamp is left unchanged")
assert(claimTrapError("too_fast") !== claimTrapError("invalid"), "the timer errors are distinct")
assert(honeypotFieldIsOpaque(CLAIM_HONEYPOT_FIELD), "the claim honeypot name has no autofill token")
assert(CLAIM_HONEYPOT_FIELD === "cl_hp_field", "the claim honeypot field is cl_hp_field")

const sentLog = claimOutcomeLog("sent")
assert(sentLog.event === "claim_outcome" && sentLog.outcome === "sent" && sentLog.source === "/claim", "a stored claim logs sent")
assert(!("email" in sentLog) && !JSON.stringify(sentLog).includes("@"), "a claim outcome log has no email")
assert(claimOutcomeLog("honeypot").outcome === "honeypot", "a honeypot logs honeypot")
assert(claimOutcomeLog("rate_limited").outcome === "rate_limited", "a limited claim logs rate_limited")
assert(claimOutcomeLog("error", "save_failed").reason === "save_failed", "an error log keeps a closed reason")
assert(claimOutcomeLog("error", "ada@example.com").reason === null, "a reason that looks like an email is dropped")

const form = readFileSync(new URL("../components/claim-form.tsx", import.meta.url), "utf8")
const route = readFileSync(new URL("../app/api/claim-listing/route.ts", import.meta.url), "utf8")
assert(form.includes("CLAIM_HONEYPOT_FIELD"), "the claim form renders the renamed honeypot")
assert(form.includes('style={{ display: "none" }}'), "the claim honeypot is display:none")
assert(form.includes('autoComplete="off"'), "the claim honeypot keeps autocomplete off")
assert(form.includes('name="started_at"'), "the claim form renders the time trap")
assert(!form.includes("company_website"), "the claim form does not use a company field name")
assert(form.includes('data.ignored === true'), "the claim form treats ignored as its own state")
assert(form.indexOf('data.ignored === true') < form.indexOf('data.accepted !== true'), "ignored returns before a real accept")
assert(!form.includes("track("), "the claim form has no submit analytics event to fire on a honeypot")
assert(route.includes("CLAIM_HONEYPOT_FIELD"), "the claim route reads the renamed honeypot")
assert(route.includes("started_at"), "the claim route reads the time trap")
assert(route.includes('ignored: true'), "a claim honeypot returns ignored")
assert(route.includes('accepted: true'), "a stored claim returns accepted")
assert(route.includes("claimOutcomeLog"), "the claim route logs an outcome")
assert(!route.includes("company_website"), "the claim route does not read a company field name")
assert(form.includes("repairFormStartedAt"), "the claim form repairs the stamp before posting")
assert(!route.includes("repairFormStartedAt"), "the claim route does not repair a missing stamp")

console.log("badge and claim tests passed")
