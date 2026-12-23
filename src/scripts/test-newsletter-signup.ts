import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  NEWSLETTER_CLOCK_SKEW_MS,
  NEWSLETTER_HONEYPOT_FIELD,
  NEWSLETTER_MAX_SUBMIT_MS,
  NEWSLETTER_MIN_SUBMIT_MS,
  inspectNewsletterTrap,
  repairNewsletterStartedAt,
} from "../lib/newsletter-trap"
import {
  NEWSLETTER_SIGNUP_OUTCOMES,
  newsletterSignupDelivery,
  newsletterPreviewText,
  newsletterSignupLog,
  newsletterSignupResult,
  newsletterSignupShowsPreview,
  type NewsletterSignupOutcome,
} from "../lib/newsletter-signup"
import {
  NEWSLETTER_RECONFIRM_BACKFILL_BEFORE,
  NEWSLETTER_RECONFIRM_BACKFILL_UNTIL,
  selectNewsletterReconfirm,
  runNewsletterReconfirm,
  type NewsletterReconfirmRow,
} from "../lib/newsletter-reconfirm"
import { handleNewsletterReconfirm, newsletterReconfirmPublic } from "../app/api/cron/newsletter-reconfirm/route"
import {
  resetNewsletterQuotaForTests,
  takeNewsletterSendQuota,
} from "../lib/newsletter-quota"

const AUTOFILL_TOKENS = ["company", "name", "email", "url", "website", "org", "address", "phone"]
for (const token of AUTOFILL_TOKENS) {
  assert.equal(NEWSLETTER_HONEYPOT_FIELD.includes(token), false, `honeypot field avoids "${token}"`)
}
assert.equal(NEWSLETTER_HONEYPOT_FIELD, "nl_hp_field")

const signup = readFileSync(new URL("../components/newsletter-signup-form.tsx", import.meta.url), "utf8")
const wrapper = readFileSync(new URL("../components/newsletter-signup.tsx", import.meta.url), "utf8")
const action = readFileSync(new URL("../app/actions/newsletter.ts", import.meta.url), "utf8")
assert.match(signup, /NEWSLETTER_HONEYPOT_FIELD/)
assert.match(signup, /display:\s*"none"/)
assert.match(signup, /tabIndex=\{-1\}/)
assert.match(signup, /autoComplete="off"/)
assert.match(signup, /aria-hidden="true"/)
assert.match(signup, /name="started_at"/)
assert.equal(signup.includes("company_website"), false)
assert.equal(signup.includes("repairNewsletterStartedAt"), false)
assert.match(signup, /browserStartedAt/)
assert.match(signup, /onFocus=\{stampIfEmpty\}/)
assert.match(signup, /onPointerDown=\{stampIfEmpty\}/)
assert.match(signup, /onKeyDown=\{stampIfEmpty\}/)
assert.match(signup, /cf-turnstile-response|NewsletterTurnstile/)
assert.match(wrapper, /newsletterSignupShowsPreview/)
assert.match(wrapper, /tone=\{tone\}/)
assert.match(wrapper, /sourcePath=\{sourcePath\}/)
assert.match(wrapper, /trustLine=\{trustLine\}/)
assert.match(wrapper, /compact=\{compact\}/)
assert.match(signup, /catch \{/)
assert.match(signup, /role="alert"/)
assert.match(signup, /if \(!result\.ok\)/)
assert.match(signup, /if \(result\.delivery\) track\("newsletter_signup", \{ source_path: source, delivery: result\.delivery \}\)/)
assert.equal(signup.includes('result.status === "confirm") track'), false)

assert.match(action, /NEWSLETTER_HONEYPOT_FIELD/)
assert.equal(action.includes("company_website"), false)
assert.match(action, /console\.info\(JSON\.stringify\(newsletterSignupLog\(outcome, source, detail, country, region\)\)\)/)
assert.match(action, /trap\.reason === "too_fast" \? "too_fast" : "invalid_trap"/)
assert.match(action, /action_failed/)
assert.match(action, /started_at/)
assert.match(action, /verifyNewsletterTurnstile/)
assert.match(action, /turnstile_failed/)
assert.match(action, /unsubscribedAt/)

const now = 1_700_000_000_000
assert.equal(NEWSLETTER_MIN_SUBMIT_MS, 2500)
const immediate = inspectNewsletterTrap({ honeypot: "", startedAt: String(now), now })
assert.equal(immediate.ok, false)
assert.equal(immediate.ok ? "" : immediate.reason, "too_fast")
const atMinimum = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - NEWSLETTER_MIN_SUBMIT_MS), now })
assert.equal(atMinimum.ok, true)
const dayOld = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - 24 * 60 * 60 * 1000), now })
assert.equal(dayOld.ok, true)
const skewOk = inspectNewsletterTrap({ honeypot: "", startedAt: String(now + NEWSLETTER_CLOCK_SKEW_MS), now })
assert.equal(skewOk.ok, true)
const missingClock = inspectNewsletterTrap({ honeypot: "", startedAt: "", now })
assert.equal(missingClock.ok, true)
assert.equal(missingClock.ok ? missingClock.detail : "", "empty")
assert.equal(!missingClock.ok && missingClock.reason === "too_fast", false)
const malformed = inspectNewsletterTrap({ honeypot: "", startedAt: "12.5", now })
assert.equal(malformed.ok, false)
assert.equal(malformed.ok ? "" : malformed.detail, "malformed")
const future = inspectNewsletterTrap({ honeypot: "", startedAt: String(now + NEWSLETTER_CLOCK_SKEW_MS + 1), now })
assert.equal(future.ok, false)
assert.equal(future.ok ? "" : future.detail, "future")
const stale = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - NEWSLETTER_MAX_SUBMIT_MS - 1), now })
assert.equal(stale.ok, false)
assert.equal(stale.ok ? "" : stale.detail, "stale")
assert.equal(repairNewsletterStartedAt("", now), "")
assert.equal(repairNewsletterStartedAt("12.5", now), "12.5")
assert.equal(repairNewsletterStartedAt(String(now - NEWSLETTER_MAX_SUBMIT_MS - 1), now), String(now - NEWSLETTER_MAX_SUBMIT_MS - 1))
assert.equal(repairNewsletterStartedAt(String(now - 10_000), now), String(now - 10_000))
assert.notEqual(repairNewsletterStartedAt("", now), String(now))
const filled = inspectNewsletterTrap({ honeypot: "filled", startedAt: String(now - 10_000), now })
assert.equal(filled.ok, false)
assert.equal(filled.ok ? "" : filled.reason, "honeypot")

const tracked = new Map<NewsletterSignupOutcome, "sent" | "skipped" | null>([
  ["created_sent", "sent"],
  ["created_held", null],
  ["duplicate_resent", "sent"],
  ["duplicate_resend_limited", "skipped"],
  ["duplicate_unchanged", "skipped"],
  ["already_confirmed", "skipped"],
  ["created_send_failed", null],
  ["honeypot", null],
  ["too_fast", null],
  ["invalid_trap", null],
  ["invalid_email", null],
  ["no_consent", null],
  ["rate_limited", null],
  ["turnstile_failed", null],
  ["insert_failed", null],
  ["action_failed", null],
])
assert.equal(tracked.size, NEWSLETTER_SIGNUP_OUTCOMES.length)
for (const outcome of NEWSLETTER_SIGNUP_OUTCOMES) {
  assert.equal(newsletterSignupDelivery(outcome), tracked.get(outcome), outcome)
  const result = newsletterSignupResult(outcome)
  const logged = newsletterSignupLog(outcome, "/newsletter")
  assert.equal(logged.event, "newsletter_signup_outcome")
  assert.equal(logged.outcome, outcome)
  assert.equal(logged.source, "/newsletter")
  assert.equal(logged.detail, null)
  assert.equal(logged.country, null)
  assert.equal(logged.region, null)
  assert.equal("email" in logged, false)
  assert.deepEqual(Object.keys(logged), ["event", "outcome", "source", "detail", "country", "region"])
  if (outcome === "honeypot" || outcome === "created_held") {
    assert.equal(result.ok, true)
    assert.equal(result.ok && result.status, "confirm")
    assert.equal("delivery" in result, false)
    assert.equal(JSON.stringify(result).includes("honeypot"), false)
  } else if (tracked.get(outcome)) {
    assert.equal(result.ok, true)
    assert.equal(result.ok && result.delivery, tracked.get(outcome))
  } else {
    assert.equal(result.ok, false)
  }
}
assert.equal(newsletterSignupLog("honeypot", "/ada@example.com").source, null)
assert.equal(newsletterSignupLog("invalid_trap", null).source, null)
assert.equal(newsletterSignupLog("invalid_trap", "/newsletter", "stale").detail, "stale")
assert.equal(newsletterSignupLog("invalid_trap", "/newsletter", "ada@example.com").detail, null)
assert.equal(newsletterSignupLog("invalid_trap", "/", "empty").detail, "empty")
const invalid = newsletterSignupResult("invalid_trap")
const tooFast = newsletterSignupResult("too_fast")
assert.equal(invalid.ok, false)
assert.equal(tooFast.ok, false)
assert.notEqual(invalid.ok ? "" : invalid.error, tooFast.ok ? "" : tooFast.error)
const turnstile = newsletterSignupResult("turnstile_failed")
assert.equal(turnstile.ok, false)
assert.equal(turnstile.ok ? "" : turnstile.error, "Please complete the verification and try again.")
assert.equal(newsletterSignupShowsPreview({ sourcePath: "/newsletter" }), true)
assert.equal(newsletterSignupShowsPreview({ sourcePath: "/newsletter/issues" }), true)
assert.equal(newsletterSignupShowsPreview({ sourcePath: "/newsletter/issues/2026-12-10" }), true)
assert.equal(newsletterSignupShowsPreview({ sourcePath: "/guides/vegan", compact: true }), false)
assert.equal(newsletterSignupShowsPreview({ tone: "dark" }), false)
assert.equal(newsletterSignupShowsPreview({ sourcePath: "/restaurants/example" }), false)
assert.equal(newsletterSignupShowsPreview({}), false)
assert.equal(newsletterSignupShowsPreview({ trustLine: "Free. One email a week. Unsubscribe anytime." }), true)
assert.equal(newsletterPreviewText("Grade A Eats This Week \u2014 December 10, 2026"), "Grade A Eats This Week: December 10, 2026")
assert.equal(newsletterPreviewText("Cafe -- East").includes(" -- "), false)

function row(email: string, createdAt: string, confirmed = false): NewsletterReconfirmRow {
  return { email, confirmed, createdAt: new Date(createdAt) }
}

const newestStored = "2026-11-30T13:49:00.000Z"
const firstRun = new Date("2026-12-03T14:00:00.000Z")
const backfillRows = Array.from({ length: 7 }, (_, index) => row(`reader-${index}@example.com`, newestStored))
const firstPicks = selectNewsletterReconfirm(backfillRows, firstRun)
assert.equal(firstPicks.length, 7)
assert.equal(firstPicks.every((pick) => pick.cohort === "backfill"), true)
assert.equal(selectNewsletterReconfirm(backfillRows, new Date("2026-12-04T14:00:00.000Z")).length, 7)
assert.equal(selectNewsletterReconfirm(backfillRows, new Date("2026-12-04T23:59:59.000Z")).length, 7)
assert.equal(selectNewsletterReconfirm(backfillRows, new Date("2026-12-05T00:00:00.000Z")).length, 0)
assert.equal(selectNewsletterReconfirm(backfillRows, new Date("2026-12-05T14:00:00.000Z")).length, 0)
assert.equal(
  selectNewsletterReconfirm([row("edge@example.com", NEWSLETTER_RECONFIRM_BACKFILL_BEFORE)], firstRun).length,
  0
)
assert.equal(
  selectNewsletterReconfirm([row("just-before@example.com", "2026-11-30T15:09:59.999Z")], firstRun).length,
  1
)
assert.equal(
  selectNewsletterReconfirm([row("done@example.com", newestStored, true)], firstRun).length,
  0
)
assert.equal(
  selectNewsletterReconfirm([{ ...row("left@example.com", newestStored), unsubscribedAt: new Date(newestStored) }], firstRun).length,
  0
)

const reminderAt = "2026-12-02T14:00:00.000Z"
const reminded = selectNewsletterReconfirm([row("later@example.com", reminderAt)], firstRun)
assert.equal(reminded.length, 1)
assert.equal(reminded[0]?.cohort, "reminder")
assert.equal(selectNewsletterReconfirm([row("later@example.com", reminderAt)], new Date("2026-12-04T14:00:00.000Z")).length, 0)
assert.equal(selectNewsletterReconfirm([row("later@example.com", "2026-12-02T14:00:00.001Z")], firstRun).length, 0)

const dayLater = new Date("2026-12-06T14:00:00.000Z")
const signedUp = "2026-12-05T13:00:00.000Z"
assert.equal(selectNewsletterReconfirm([row("once@example.com", signedUp)], new Date("2026-12-06T12:00:00.000Z")).length, 0)
assert.equal(selectNewsletterReconfirm([row("once@example.com", signedUp)], dayLater)[0]?.cohort, "reminder")
assert.equal(selectNewsletterReconfirm([row("once@example.com", signedUp)], new Date("2026-12-07T14:00:00.000Z")).length, 0)

const overlapRun = new Date("2026-12-01T14:00:00.000Z")
const overlap = selectNewsletterReconfirm(
  [
    row("Ada@Example.com", newestStored),
    row("ada@example.com", newestStored),
    row("not-an-email", newestStored),
    row("confirmed@example.com", newestStored, true),
  ],
  overlapRun
)
assert.equal(overlap.length, 1)
assert.equal(overlap[0]?.email, "ada@example.com")
assert.equal(overlap[0]?.cohort, "backfill")
const ordered = selectNewsletterReconfirm(
  [row("later@example.com", reminderAt), row("older@example.com", newestStored)],
  firstRun
)
assert.deepEqual(ordered.map((pick) => [pick.cohort, pick.email]), [
  ["backfill", "older@example.com"],
  ["reminder", "later@example.com"],
])
assert.equal(NEWSLETTER_RECONFIRM_BACKFILL_UNTIL, "2026-12-04")

async function main() {
  const drySends: string[] = []
  const dry = await runNewsletterReconfirm({
    now: firstRun,
    dry: true,
    allowLive: true,
    load: async () => backfillRows,
    send: async (email) => {
      drySends.push(email)
      return "sent"
    },
  })
  assert.equal(dry.dryRun, true)
  assert.equal(dry.backfill, 7)
  assert.equal(dry.reminder, 0)
  assert.equal(dry.selected, 7)
  assert.equal(dry.sent, 0)
  assert.equal(dry.failed, 0)
  assert.equal(dry.skipped, 0)
  assert.equal(drySends.length, 0)

  const mixed = [
    ...backfillRows.slice(0, 2),
    row("later@example.com", reminderAt),
  ]
  const outcomes = ["sent", "failed", "skipped"] as const
  let liveCalls = 0
  const live = await runNewsletterReconfirm({
    now: firstRun,
    dry: false,
    allowLive: true,
    load: async () => mixed,
    send: async () => outcomes[liveCalls++] ?? "sent",
  })
  assert.equal(live.dryRun, false)
  assert.equal(live.backfill, 2)
  assert.equal(live.reminder, 1)
  assert.equal(live.sent, 1)
  assert.equal(live.failed, 1)
  assert.equal(live.skipped, 1)

  const thrown = await runNewsletterReconfirm({
    now: firstRun,
    allowLive: true,
    load: async () => [backfillRows[0]!],
    send: async () => {
      throw new Error("resend down")
    },
  })
  assert.equal(thrown.failed, 1)
  assert.equal(thrown.sent, 0)

  resetNewsletterQuotaForTests()
  assert.equal(takeNewsletterSendQuota(100, firstRun), 100)
  let quotaCalls = 0
  const capped = await runNewsletterReconfirm({
    now: firstRun,
    allowLive: true,
    load: async () => backfillRows,
    send: async () => {
      quotaCalls += 1
      return "sent"
    },
  })
  assert.equal(quotaCalls, 0)
  assert.equal(capped.skipped, 7)
  assert.equal(capped.sent, 0)
  resetNewsletterQuotaForTests()

  const reconfirmSource = readFileSync(new URL("../lib/newsletter-reconfirm.ts", import.meta.url), "utf8")
  assert.match(reconfirmSource, /sendNewsletterConfirmation/)
  assert.match(reconfirmSource, /newsletterQuotaRemaining/)
  assert.equal(reconfirmSource.includes("api.resend.com"), false)

  const secret = "reconfirm-test-secret"
  const previousSecret = process.env.CRON_SECRET
  process.env.CRON_SECRET = secret
  const logs: string[] = []
  const originalInfo = console.info
  const originalError = console.error
  console.info = (message?: unknown) => {
    logs.push(String(message))
}
console.error = (message?: unknown) => {
  logs.push(String(message))
}
try {
  let ran = false
  const denied = await handleNewsletterReconfirm(new Request("https://www.eatrealfoodnyc.com/api/cron/newsletter-reconfirm?dryRun=1"), async () => {
    ran = true
    throw new Error("unauthorized calls must not run")
  })
  assert.equal(denied.status, 401)
  assert.equal(ran, false)
  const wrong = await handleNewsletterReconfirm(new Request("https://www.eatrealfoodnyc.com/api/cron/newsletter-reconfirm?dryRun=1", {
    headers: { authorization: "Bearer no" },
  }), async () => {
    ran = true
    throw new Error("wrong bearer must not run")
  })
  assert.equal(wrong.status, 401)
  assert.equal(ran, false)

  const dryResponse = await handleNewsletterReconfirm(new Request("https://www.eatrealfoodnyc.com/api/cron/newsletter-reconfirm?dryRun=1", {
    headers: { authorization: `Bearer ${secret}` },
  }), async (options) => {
    assert.equal(options?.dry, true)
    return {
      dryRun: true,
      gated: false,
      backfill: 7,
      reminder: 0,
      selected: 7,
      sent: 0,
      failed: 0,
      skipped: 0,
    }
  })
  assert.equal(dryResponse.status, 200)
  const dryBody = await dryResponse.json() as Record<string, unknown>
  assert.equal(dryBody.ok, true)
  assert.equal(dryBody.dryRun, true)
  assert.equal(dryBody.backfill, 7)
  assert.equal(dryBody.reminder, 0)
  assert.equal(dryBody.sent, 0)
  assert.equal("email" in dryBody, false)
  assert.equal(JSON.stringify(dryBody).includes("@"), false)

  const liveProbe = await handleNewsletterReconfirm(new Request("https://www.eatrealfoodnyc.com/api/cron/newsletter-reconfirm?dry=1", {
    headers: { authorization: `Bearer ${secret}` },
  }), async (options) => {
    assert.equal(options?.dry, false)
    return {
      dryRun: false,
      gated: true,
      backfill: 0,
      reminder: 0,
      selected: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
    }
  })
  assert.equal(liveProbe.status, 200)

  const failed = await handleNewsletterReconfirm(new Request("https://www.eatrealfoodnyc.com/api/cron/newsletter-reconfirm", {
    headers: { authorization: `Bearer ${secret}` },
  }), async () => {
    throw new Error("reader-0@example.com")
  })
  assert.equal(failed.status, 500)
  const failedBody = await failed.json() as { error: string }
  assert.equal(failedBody.error, "send failed")
  assert.equal(JSON.stringify(failedBody).includes("@"), false)
} finally {
  console.info = originalInfo
  console.error = originalError
  if (previousSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = previousSecret
}

assert.equal(logs.some((line) => {
  const parsed = JSON.parse(line) as { event?: string; backfill?: number; email?: string }
  return parsed.event === "newsletter_reconfirm" && parsed.backfill === 7 && parsed.email === undefined
}), true)
assert.equal(logs.some((line) => line.includes("newsletter_reconfirm_failed")), true)
assert.equal(logs.some((line) => line.includes(secret) || line.includes("@")), false)

const summary = newsletterReconfirmPublic({
  dryRun: true,
  gated: false,
  backfill: 7,
  reminder: 0,
  selected: 7,
  sent: 0,
  failed: 0,
  skipped: 0,
})
assert.deepEqual(Object.keys(summary), ["dryRun", "gated", "backfill", "reminder", "selected", "sent", "failed", "skipped"])

const layout = readFileSync(new URL("../components/guide-layout.tsx", import.meta.url), "utf8")
assert.match(layout, /NewsletterSignup/)
assert.match(layout, /compact/)
assert.match(layout, /sourcePath=\{`\/guides\/\$\{guide\.slug\}`\}/)
assert.match(layout, /Grade A Eats This Week/)
const guidesIndex = readFileSync(new URL("../app/guides/page.tsx", import.meta.url), "utf8")
assert.match(guidesIndex, /NewsletterSignup/)
assert.match(guidesIndex, /sourcePath="\/guides"/)
assert.match(guidesIndex, /Grade A Eats This Week/)
assert.match(readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8"), /<NewsletterSignup/)
for (const file of [
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
  "../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx",
]) {
  assert.match(readFileSync(new URL(file, import.meta.url), "utf8"), /<WeeklyGradeAPicks/)
}

const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as {
  crons: Array<{ path: string; schedule: string }>
}
assert.equal(vercel.crons.find((cron) => cron.path === "/api/cron/newsletter-reconfirm"), undefined)
assert.equal(vercel.crons.find((cron) => cron.path === "/api/cron/newsletter-weekly"), undefined)

console.log("newsletter signup and reconfirm tests passed")
}

main()
