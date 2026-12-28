import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { Prisma } from "@prisma/client"
import {
  NEWSLETTER_CONFIRM_TTL_SECONDS,
  signNewsletterToken,
} from "../lib/newsletter-token"
import {
  confirmNewsletterFromToken,
  isNewsletterColumnMissing,
  loadNewsletterConfirmView,
  newsletterConfirmWrite,
  newsletterUnsubscribeWrite,
  type NewsletterSubscriberRead,
} from "../lib/newsletter-subscribers"

const secret = "confirm-test-secret"
const nowMs = Date.now()
const email = "reader@example.com"

function sign(purpose: "confirm" | "unsubscribe", at = nowMs) {
  const token = signNewsletterToken({ email, purpose, issuedAt: at, secret })
  if (!token) throw new Error("expected a token")
  return token
}

async function main() {
  const previous = process.env.CRON_SECRET
  process.env.CRON_SECRET = secret
  try {
    const page = readFileSync(new URL("../app/newsletter/confirm/page.tsx", import.meta.url), "utf8")
    const action = readFileSync(new URL("../app/newsletter/confirm/actions.ts", import.meta.url), "utf8")
    const subscribers = readFileSync(new URL("../lib/newsletter-subscribers.ts", import.meta.url), "utf8")
    assert.equal(page.includes("confirmNewsletterSubscriber"), false)
    assert.equal(page.includes("updateMany"), false)
    assert.match(page, /loadNewsletterConfirmView/)
    assert.match(page, /Confirm my email/)
    assert.match(page, /Confirm your subscription/)
    assert.match(page, /OpenGmailButton/)
    assert.match(page, /index: false/)
    assert.match(action, /confirmNewsletterFromToken/)
    assert.match(subscribers, /unsubscribed_at/)
    assert.match(subscribers, /confirmed: false/)
    assert.match(subscribers, /newsletter_columns_missing/)
    assert.equal(subscribers.includes("deleteMany({ where: { email } })") || subscribers.includes("deleteMany({ where: { email } })"), true)

    const token = sign("confirm")
    let writes = 0
    const pending = await loadNewsletterConfirmView(token, async () => {
      const row: NewsletterSubscriberRead = { status: "row", confirmed: false, unsubscribedAt: null }
      return row
    })
    assert.equal(pending.kind, "pending")
    assert.equal(writes, 0)

    const already = await loadNewsletterConfirmView(token, async () => ({
      status: "row",
      confirmed: true,
      unsubscribedAt: null,
    }))
    assert.equal(already.kind, "confirmed")

    const resubscribe = await loadNewsletterConfirmView(token, async () => ({
      status: "row",
      confirmed: true,
      unsubscribedAt: new Date(nowMs),
    }))
    assert.equal(resubscribe.kind, "pending")

    const missing = await loadNewsletterConfirmView(token, async () => ({ status: "missing" }))
    assert.equal(missing.kind, "missing")

    const invalid = await loadNewsletterConfirmView("not-a-token", async () => {
      writes += 1
      return { status: "row", confirmed: false, unsubscribedAt: null }
    })
    assert.equal(invalid.kind, "invalid")
    assert.equal(writes, 0)

    const expiredToken = sign("confirm", nowMs - (NEWSLETTER_CONFIRM_TTL_SECONDS + 60) * 1000)
    const expired = await loadNewsletterConfirmView(expiredToken, async () => {
      writes += 1
      return { status: "row", confirmed: false, unsubscribedAt: null }
    })
    assert.equal(expired.kind, "expired")
    assert.equal(writes, 0)

    let confirmedEmail = ""
    const posted = await confirmNewsletterFromToken(token, async (address) => {
      confirmedEmail = address
      writes += 1
      return "confirmed"
    })
    assert.equal(posted, "confirmed")
    assert.equal(confirmedEmail, email)
    assert.equal(writes, 1)

    const postedInvalid = await confirmNewsletterFromToken("nope", async () => {
      writes += 1
      return "confirmed"
    })
    assert.equal(postedInvalid, "invalid")
    const postedExpired = await confirmNewsletterFromToken(expiredToken, async () => {
      writes += 1
      return "confirmed"
    })
    assert.equal(postedExpired, "expired")
    assert.equal(writes, 1)

    const now = new Date("2026-12-13T17:00:00.000Z")
    const firstConfirm = newsletterConfirmWrite({ confirmedAt: null, unsubscribedAt: null }, now)
    assert.equal(firstConfirm.confirmed, true)
    assert.equal(firstConfirm.confirmed_at?.toISOString(), now.toISOString())
    assert.equal("unsubscribed_at" in firstConfirm, false)

    const again = newsletterConfirmWrite({ confirmedAt: now, unsubscribedAt: now }, now)
    assert.equal(again.confirmed, true)
    assert.equal("confirmed_at" in again, false)
    assert.equal(again.unsubscribed_at, null)

    const unsubscribe = newsletterUnsubscribeWrite(now)
    assert.deepEqual(Object.keys(unsubscribe), ["unsubscribed_at"])
    assert.equal("confirmed" in unsubscribe, false)

    const missingColumn = new Prisma.PrismaClientKnownRequestError("column missing", {
      code: "P2022",
      clientVersion: "test",
    })
    assert.equal(isNewsletterColumnMissing(missingColumn), true)
    assert.equal(isNewsletterColumnMissing(new Error("other")), false)

    console.log("newsletter confirm tests passed")
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = previous
  }
}

main()
