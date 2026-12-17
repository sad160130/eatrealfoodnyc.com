"use server"

import { headers } from "next/headers"
import { Prisma } from "@prisma/client"
import { sendNewsletterWelcome } from "@/lib/newsletter-mail"
import { newsletterDomainHasMx, newsletterGmailDotBomb, newsletterRoleLocal } from "@/lib/newsletter-mx"
import { allowNewsletterConfirmResend, allowNewsletterSignup, releaseNewsletterConfirmResend } from "@/lib/newsletter-rate-limit"
import {
  newsletterSignupLog,
  newsletterSignupResult,
  type NewsletterResult,
  type NewsletterSignupOutcome,
} from "@/lib/newsletter-signup"
import { insertNewsletterSubscriber, readNewsletterSubscriber } from "@/lib/newsletter-subscribers"
import { NEWSLETTER_HONEYPOT_FIELD, inspectNewsletterTrap, normalizeNewsletterSource, type NewsletterTrapDetail } from "@/lib/newsletter-trap"
import { isNewsletterEmail } from "@/lib/newsletter-token"
import { newsletterClientIp, newsletterTurnstileMode, verifyNewsletterTurnstile } from "@/lib/newsletter-turnstile"

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

/** Welcome mail only. A failed send does not change the saved row. */
async function deliverWelcome(email: string, releaseSlotOnSkip: boolean): Promise<"sent" | "failed"> {
  try {
    const result = await sendNewsletterWelcome(email)
    if (result === "sent") return "sent"
    if (releaseSlotOnSkip) releaseNewsletterConfirmResend(email)
    return "failed"
  } catch (error) {
    console.error(JSON.stringify({
      event: "newsletter_welcome_email_failed",
      status: null,
      errorName: error instanceof Error ? error.name : "Error",
      errorMessage: null,
    }))
    if (releaseSlotOnSkip) releaseNewsletterConfirmResend(email)
    return "failed"
  }
}

/** US and CA are subscribed. Any other country, including a missing header, is held. */
export function newsletterCountryConfirmed(country: string | null): boolean {
  const code = country?.trim().toUpperCase() ?? ""
  return code === "US" || code === "CA"
}

export async function subscribeNewsletter(formData: FormData): Promise<NewsletterResult> {
  try {
    return await subscribeNewsletterInner(formData)
  } catch (error) {
    console.error(JSON.stringify({
      event: "newsletter_signup_failed",
      errorName: error instanceof Error ? error.name : "Error",
      code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null,
    }))
    console.info(JSON.stringify(newsletterSignupLog("action_failed", null)))
    return newsletterSignupResult("action_failed")
  }
}

async function subscribeNewsletterInner(formData: FormData): Promise<NewsletterResult> {
  const email = text(formData, "email").trim().toLowerCase()
  const consent = formData.get("consent") === "yes"
  const source = normalizeNewsletterSource(text(formData, "source_path"))
  const trap = inspectNewsletterTrap({
    honeypot: text(formData, NEWSLETTER_HONEYPOT_FIELD),
    startedAt: text(formData, "started_at"),
  })

  const finish = (outcome: NewsletterSignupOutcome, detail: NewsletterTrapDetail | null = null): NewsletterResult => {
    console.info(JSON.stringify(newsletterSignupLog(outcome, source, detail)))
    return newsletterSignupResult(outcome)
  }

  // A filled honeypot looks like success and is not stored or mailed.
  // The result omits `delivery`, so the client does not count it as a signup.
  if (!trap.ok && trap.reason === "honeypot") return finish("honeypot")
  if (!consent) return finish("no_consent")
  if (!isNewsletterEmail(email)) return finish("invalid_email")
  if (newsletterRoleLocal(email) || newsletterGmailDotBomb(email)) return finish("invalid_email")
  // too_fast only for a present, well formed stamp younger than the minimum.
  // Malformed, future, and stale still stop here.
  if (!trap.ok) return finish(trap.reason === "too_fast" ? "too_fast" : "invalid_trap", trap.reason === "invalid" ? trap.detail : null)
  if (!source) return finish("invalid_trap")

  const headerList = await headers()
  const forwarded = headerList.get("x-forwarded-for")
  const turnstileMode = newsletterTurnstileMode()
  const turnstile = await verifyNewsletterTurnstile({
    token: text(formData, "cf-turnstile-response"),
    remoteIp: newsletterClientIp(forwarded),
  })
  if (turnstile === "failed") return finish("turnstile_failed")
  // With Turnstile off, an empty stamp is rejected. A passed Turnstile still allows it.
  if (turnstileMode.mode !== "enforced" && trap.detail === "empty") return finish("invalid_trap", "empty")

  const domain = email.split("@")[1] ?? ""
  if (!(await newsletterDomainHasMx(domain))) return finish("invalid_email")

  const emptyDetail: NewsletterTrapDetail | null = trap.detail === "empty" ? "empty" : null
  const ip = newsletterClientIp(forwarded) || "unknown"
  if (!allowNewsletterSignup(ip)) return finish("rate_limited", emptyDetail)

  const country = headerList.get("x-vercel-ip-country")
  const confirmed = newsletterCountryConfirmed(country)
  if (!confirmed) {
    console.info(JSON.stringify({ event: "newsletter_signup_held", country: country?.trim().toUpperCase() || null }))
  }

  const inserted = await insertNewsletterSubscriber({ email, sourcePath: source, confirmed })
  if (inserted === "failed") return finish("insert_failed", emptyDetail)
  if (inserted === "duplicate") {
    const existing = await readNewsletterSubscriber(email)
    // Never update a duplicate. An unconfirmed row may be an unsubscribe,
    // because the unsubscribed_at migration has not run.
    if (existing.status !== "row" || !existing.confirmed || existing.unsubscribedAt != null) {
      return finish("duplicate_unchanged", emptyDetail)
    }
    if (!allowNewsletterConfirmResend(email)) return finish("duplicate_resend_limited", emptyDetail)
    const sent = await deliverWelcome(email, true)
    return finish(sent === "sent" ? "duplicate_resent" : "created_send_failed", emptyDetail)
  }

  if (!confirmed) return finish("created_held", emptyDetail)
  const sent = await deliverWelcome(email, false)
  return finish(sent === "sent" ? "created_sent" : "created_send_failed", emptyDetail)
}
