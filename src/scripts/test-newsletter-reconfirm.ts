import assert from "node:assert/strict"
import {
  NEWSLETTER_RATE_LIMIT_WAIT_MS,
  NEWSLETTER_SEND_GAP_MS,
} from "../lib/newsletter-mail"
import {
  runNewsletterReconfirm,
  selectNewsletterReconfirm,
  type NewsletterReconfirmRow,
} from "../lib/newsletter-reconfirm"
import { resetNewsletterQuotaForTests } from "../lib/newsletter-quota"

function row(email: string, createdAt: string): NewsletterReconfirmRow {
  return { email, confirmed: false, createdAt: new Date(createdAt) }
}

async function main() {
  assert.equal(NEWSLETTER_SEND_GAP_MS, 250)
  assert.equal(NEWSLETTER_RATE_LIMIT_WAIT_MS, 1000)

  const now = new Date("2026-12-06T14:00:00.000Z")
  const signedUp = "2026-12-05T13:00:00.000Z"
  const picks = [0, 1, 2].map((index) => row(`reader-${index}@example.com`, signedUp))
  const sleeps: number[] = []
  let clockMs = 1_000
  const sent: string[] = []
  const paced = await runNewsletterReconfirm({
    now,
    allowLive: true,
    load: async () => picks,
    clock: () => clockMs,
    sleep: async (ms) => {
      sleeps.push(ms)
      clockMs += ms
    },
    send: async (email) => {
      sent.push(email)
      return "sent"
    },
  })
  assert.deepEqual(sleeps, [NEWSLETTER_SEND_GAP_MS, NEWSLETTER_SEND_GAP_MS])
  assert.equal(paced.sent, 3)
  assert.equal(paced.failed, 0)
  assert.equal(paced.skipped, 0)
  assert.deepEqual(sent, picks.map((pick) => pick.email))

  const retrySleeps: number[] = []
  let attempts = 0
  const retried = await runNewsletterReconfirm({
    now,
    allowLive: true,
    load: async () => [picks[0]!],
    clock: () => 0,
    sleep: async (ms) => {
      retrySleeps.push(ms)
    },
    send: async () => {
      attempts += 1
      return attempts === 1 ? "rate_limited" : "sent"
    },
  })
  assert.equal(attempts, 2)
  assert.deepEqual(retrySleeps, [NEWSLETTER_RATE_LIMIT_WAIT_MS])
  assert.equal(retried.sent, 1)
  assert.equal(retried.failed, 0)

  let secondAttempts = 0
  const failedRetry = await runNewsletterReconfirm({
    now,
    allowLive: true,
    load: async () => [picks[0]!],
    clock: () => 0,
    sleep: async () => {},
    send: async () => {
      secondAttempts += 1
      return "rate_limited"
    },
  })
  assert.equal(secondAttempts, 2)
  assert.equal(failedRetry.sent, 0)
  assert.equal(failedRetry.failed, 1)
  assert.equal(failedRetry.skipped, 0)

  const cappedSleeps: number[] = []
  let cappedSends = 0
  const capped = await runNewsletterReconfirm({
    now,
    allowLive: true,
    budgetMs: 400,
    load: async () => picks.concat([row("reader-3@example.com", signedUp), row("reader-4@example.com", signedUp)]),
    clock: () => cappedSleeps.reduce((sum, ms) => sum + ms, 0),
    sleep: async (ms) => {
      cappedSleeps.push(ms)
    },
    send: async () => {
      cappedSends += 1
      return "sent"
    },
  })
  assert.equal(cappedSends, 2)
  assert.equal(capped.sent, 2)
  assert.equal(capped.skipped, 3)
  assert.equal(capped.selected, 5)

  resetNewsletterQuotaForTests()
  const skipped = selectNewsletterReconfirm(
    [{ ...row("gone@example.com", signedUp), unsubscribedAt: new Date(signedUp) }],
    now
  )
  assert.equal(skipped.length, 0)

  console.log("newsletter reconfirm pacing tests passed")
}

main()
