import { createHmac } from "node:crypto"
import { readFileSync } from "node:fs"
import {
  NEWSLETTER_CONFIRM_TTL_SECONDS,
  NEWSLETTER_TOKEN_SKEW_SECONDS,
  isNewsletterEmail,
  signNewsletterToken,
  verifyNewsletterToken,
} from "../lib/newsletter-token"
import { NEWSLETTER_RATE_WINDOW_MS, allowNewsletterConfirmResend, releaseNewsletterConfirmResend } from "../lib/newsletter-rate-limit"
import {
  NEWSLETTER_BATCH_LIMIT,
  NEWSLETTER_DAILY_LIMIT,
  noteNewsletterQuotaUsed,
  releaseNewsletterSendQuota,
  resetNewsletterQuotaForTests,
  takeNewsletterSendQuota,
} from "../lib/newsletter-quota"
import {
  NEWSLETTER_HONEYPOT_FIELD,
  NEWSLETTER_MAX_SUBMIT_MS,
  NEWSLETTER_MIN_SUBMIT_MS,
  inspectNewsletterTrap,
  normalizeNewsletterSource,
} from "../lib/newsletter-trap"

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
  console.log("ok: " + message)
}

const secret = "test-cron-secret"
const nowMs = 1_700_000_000_000
const email = "Ada@Example.com"

function sign(purpose: "confirm" | "unsubscribe", at = nowMs, address = email) {
  const token = signNewsletterToken({ email: address, purpose, issuedAt: at, secret })
  if (!token) throw new Error("expected a token")
  return token
}

const confirm = sign("confirm")
const [body, sig] = confirm.split(".")
const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
  email: string
  purpose: string
  iat: number
}
assert(payload.email === "ada@example.com", "payload email is normalized")
assert(payload.purpose === "confirm", "payload purpose is confirm")
assert(payload.iat === Math.floor(nowMs / 1000), "payload issued-at is unix seconds")
assert(
  sig === createHmac("sha256", secret).update(body).digest("base64url"),
  "signature is HMAC-SHA256 of the payload"
)
assert(!confirm.includes(secret), "the token does not contain the secret")

const verified = verifyNewsletterToken(confirm, { secret, now: nowMs, purpose: "confirm" })
assert(verified.ok && verified.email === "ada@example.com" && verified.purpose === "confirm", "a fresh confirm token verifies")

const unsubscribe = sign("unsubscribe")
const unsub = verifyNewsletterToken(unsubscribe, { secret, now: nowMs, purpose: "unsubscribe" })
assert(unsub.ok && unsub.purpose === "unsubscribe", "an unsubscribe token verifies")
assert(!verifyNewsletterToken(confirm, { secret, now: nowMs, purpose: "unsubscribe" }).ok, "a confirm token is not an unsubscribe token")
assert(!verifyNewsletterToken(unsubscribe, { secret, now: nowMs, purpose: "confirm" }).ok, "an unsubscribe token is not a confirm token")

const flipped = `${body}.${sig.slice(0, -1)}${sig.endsWith("a") ? "b" : "a"}`
assert(verifyNewsletterToken(flipped, { secret, now: nowMs }).reason === "invalid", "a tampered signature is rejected")

const tamperedBody = Buffer.from(JSON.stringify({ ...payload, email: "other@example.com" }), "utf8").toString("base64url")
assert(
  verifyNewsletterToken(`${tamperedBody}.${sig}`, { secret, now: nowMs }).reason === "invalid",
  "a tampered email is rejected"
)
assert(verifyNewsletterToken(confirm, { secret: "other-secret", now: nowMs }).reason === "invalid", "the wrong secret is rejected")
assert(verifyNewsletterToken("", { secret, now: nowMs }).reason === "invalid", "an empty token is rejected")
assert(verifyNewsletterToken("not-a-token", { secret, now: nowMs }).reason === "invalid", "a token without a signature is rejected")
assert(verifyNewsletterToken("a.b.c", { secret, now: nowMs }).reason === "invalid", "a token with an extra dot is rejected")
assert(signNewsletterToken({ email: "not-an-email", purpose: "confirm", secret }) === null, "an unusable address is not signed")
assert(signNewsletterToken({ email, purpose: "confirm", secret: "" }) === null, "an empty secret does not sign")

const atSevenDays = sign("confirm", nowMs - NEWSLETTER_CONFIRM_TTL_SECONDS * 1000)
assert(
  verifyNewsletterToken(atSevenDays, { secret, now: nowMs, purpose: "confirm" }).ok,
  "a confirm link is valid at 7 days"
)
const afterSevenDays = sign("confirm", nowMs - (NEWSLETTER_CONFIRM_TTL_SECONDS + 1) * 1000)
assert(
  verifyNewsletterToken(afterSevenDays, { secret, now: nowMs, purpose: "confirm" }).reason === "expired",
  "a confirm link expires after 7 days"
)
const oldUnsubscribe = sign("unsubscribe", nowMs - 30 * 24 * 60 * 60 * 1000)
assert(
  verifyNewsletterToken(oldUnsubscribe, { secret, now: nowMs, purpose: "unsubscribe" }).ok,
  "an unsubscribe link still works after 7 days"
)

const aheadOk = sign("confirm", nowMs + 4 * 60 * 1000)
assert(verifyNewsletterToken(aheadOk, { secret, now: nowMs }).ok, "a few minutes of clock skew is accepted")
const aheadBad = sign("confirm", nowMs + (NEWSLETTER_TOKEN_SKEW_SECONDS + 60) * 1000)
assert(verifyNewsletterToken(aheadBad, { secret, now: nowMs }).reason === "invalid", "a future token beyond skew is rejected")

const previousSecret = process.env.CRON_SECRET
process.env.CRON_SECRET = secret
try {
  const fromEnv = signNewsletterToken({ email, purpose: "confirm", issuedAt: nowMs })
  assert(fromEnv !== null && verifyNewsletterToken(fromEnv, { now: nowMs }).ok, "CRON_SECRET signs and verifies when no secret is passed")
} finally {
  if (previousSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = previousSecret
}

const resendEmail = "resend-window@example.com"
assert(allowNewsletterConfirmResend(resendEmail, 1_000), "the first duplicate resend is allowed")
assert(!allowNewsletterConfirmResend(resendEmail, 1_000 + 60_000), "a second resend inside the window is blocked")
assert(
  allowNewsletterConfirmResend(resendEmail, 1_000 + NEWSLETTER_RATE_WINDOW_MS),
  "a resend is allowed after the window"
)
const released = "release-window@example.com"
assert(allowNewsletterConfirmResend(released, 5_000), "a resend slot can be taken")
releaseNewsletterConfirmResend(released)
assert(allowNewsletterConfirmResend(released, 5_100), "a skipped send releases the resend slot")

const day = new Date("2026-11-16T23:00:00.000Z")
const nextDay = new Date("2026-11-17T00:00:00.000Z")
resetNewsletterQuotaForTests()
assert(takeNewsletterSendQuota(40, day) === 40, "quota grants a request inside the daily cap")
assert(takeNewsletterSendQuota(70, day) === 60, "quota stops at 100 for the UTC day")
assert(takeNewsletterSendQuota(1, day) === 0, "the daily cap blocks another send the same day")
assert(takeNewsletterSendQuota(100, nextDay) === 100, "the cap resets the next UTC day")
resetNewsletterQuotaForTests()
assert(takeNewsletterSendQuota(250, day) === NEWSLETTER_BATCH_LIMIT, "one call cannot exceed the batch size")
assert(NEWSLETTER_DAILY_LIMIT === 100, "the daily guard is the free-tier cap of 100")
resetNewsletterQuotaForTests()
assert(takeNewsletterSendQuota(100, day) === 100, "a full day can be reserved")
releaseNewsletterSendQuota(100, day)
assert(takeNewsletterSendQuota(10, day) === 10, "a failed send returns its quota")
assert(takeNewsletterSendQuota(0, day) === 0, "a zero request reserves nothing")
assert(takeNewsletterSendQuota(-5, day) === 0, "a negative request reserves nothing")
resetNewsletterQuotaForTests()
assert(takeNewsletterSendQuota(10, day) === 10, "a small send is reserved")
noteNewsletterQuotaUsed(40, day)
assert(takeNewsletterSendQuota(70, day) === 60, "Resend's reported usage counts toward the daily cap")

const now = 1_700_000_000_000
assert(normalizeNewsletterSource("/index") === "/", "the prerendered homepage path is stored as /")
assert(normalizeNewsletterSource("/index/") === "/", "a slash after /index is stored as /")
assert(normalizeNewsletterSource("/newsletter") === "/newsletter", "a real path is kept")
assert(normalizeNewsletterSource("//evil.example") === null, "a protocol-relative path is rejected")
assert(normalizeNewsletterSource("https://evil.example") === null, "an absolute URL is rejected")
const honeypot = inspectNewsletterTrap({ honeypot: "https://spam.example", startedAt: String(now - 10_000), now })
assert(!honeypot.ok && honeypot.reason === "honeypot", "a filled honeypot is rejected before the timer")
const blankTrap = inspectNewsletterTrap({ honeypot: "   ", startedAt: String(now - 10_000), now })
assert(blankTrap.ok, "a blank honeypot does not trip")
assert(NEWSLETTER_MIN_SUBMIT_MS === 2500, "the submit guard is 2.5 seconds")
const immediate = inspectNewsletterTrap({ honeypot: "", startedAt: String(now), now })
assert(!immediate.ok && immediate.reason === "too_fast", "a submit at the same millisecond is too fast")
const justUnder = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - 2499), now })
assert(!justUnder.ok && justUnder.reason === "too_fast", "2499 ms is too fast")
const onTime = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - 2500), now })
assert(onTime.ok && onTime.detail === null, "a submit at 2500 ms is accepted")
const dayOld = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - 24 * 60 * 60 * 1000), now })
assert(dayOld.ok, "a day-old timestamp is accepted")
const stale = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - NEWSLETTER_MAX_SUBMIT_MS - 1), now })
assert(!stale.ok && stale.reason === "invalid" && stale.detail === "stale", "a timestamp older than 7 days is rejected")
const slightFuture = inspectNewsletterTrap({ honeypot: "", startedAt: String(now + 120_000), now })
assert(slightFuture.ok, "a clock a few minutes ahead is accepted")
const future = inspectNewsletterTrap({ honeypot: "", startedAt: String(now + 2 * 60 * 60 * 1000), now })
assert(!future.ok && future.reason === "invalid" && future.detail === "future", "a timestamp two hours ahead is rejected")
const missingClock = inspectNewsletterTrap({ honeypot: "", startedAt: "", now })
assert(missingClock.ok && missingClock.detail === "empty", "an empty stamp is suspicious and is not too_fast")
assert(missingClock.ok || missingClock.reason !== "too_fast", "an empty stamp is not too_fast")
const fraction = inspectNewsletterTrap({ honeypot: "", startedAt: "12.5", now })
assert(!fraction.ok && fraction.reason === "invalid" && fraction.detail === "malformed", "a fractional timestamp is rejected")
assert(NEWSLETTER_HONEYPOT_FIELD === "nl_hp_field", "the honeypot field token is nl_hp_field")

for (const address of ["ada@example.com", "user+tag@example.com", "a@b.co", "reader@eatrealfoodnyc.com"]) {
  assert(isNewsletterEmail(address), `signup accepts ${address}`)
}
for (const address of [
  "a..b@example.com",
  ".a@example.com",
  "a.@example.com",
  "a@.example.com",
  "a@example..com",
  "a@example.c",
  "a@-example.com",
  "a@example-.com",
]) {
  assert(!isNewsletterEmail(address), `signup rejects ${address}`)
}
const legacyDots = sign("unsubscribe", nowMs, "a..b@example.com")
const legacy = verifyNewsletterToken(legacyDots, { secret, now: nowMs, purpose: "unsubscribe" })
assert(legacy.ok && legacy.email === "a..b@example.com", "an older token with consecutive dots still verifies")
assert(!isNewsletterEmail(" A@example.com "), "whitespace still fails the signup check")

const signup = readFileSync(new URL("../components/newsletter-signup-form.tsx", import.meta.url), "utf8")
assert(signup.includes("NEWSLETTER_HONEYPOT_FIELD"), "the signup form renders the renamed honeypot")
assert(!signup.includes("company_website"), "the signup form does not use a company field name")
assert(signup.includes('name="started_at"'), "the signup form renders the time trap")
assert(signup.includes("normalizeNewsletterSource"), "the signup form stores the public path")
