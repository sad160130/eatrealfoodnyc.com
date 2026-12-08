"use server"

import { headers } from "next/headers"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { sendNewsletterConfirmation } from "@/lib/newsletter-mail"
import { allowNewsletterConfirmResend, allowNewsletterSignup, releaseNewsletterConfirmResend } from "@/lib/newsletter-rate-limit"
import {
  newsletterSignupLog,
  newsletterSignupResult,
  type NewsletterResult,
  type NewsletterSignupOutcome,
} from "@/lib/newsletter-signup"
import { NEWSLETTER_HONEYPOT_FIELD, inspectNewsletterTrap, normalizeNewsletterSource, type NewsletterTrapDetail } from "@/lib/newsletter-trap"
import { isNewsletterEmail } from "@/lib/newsletter-token"

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

/**
 * Send before telling the visitor to check their email.
 * A saved row stays unconfirmed when Resend rejects the message, and a retry can send again.
 */
async function deliverConfirmation(email: string, releaseSlotOnSkip: boolean): Promise<"sent" | "failed"> {
  try {
    const result = await sendNewsletterConfirmation(email)
    if (result === "sent") return "sent"
    if (releaseSlotOnSkip) releaseNewsletterConfirmResend(email)
    return "failed"
  } catch (error) {
    console.error(JSON.stringify({
      event: "newsletter_confirm_email_failed",
      status: null,
      errorName: error instanceof Error ? error.name : "Error",
      errorMessage: null,
    }))
    if (releaseSlotOnSkip) releaseNewsletterConfirmResend(email)
    return "failed"
  }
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
  // The form replaces an empty or stale stamp before posting. A direct post that
  // skips that step still lands here, with a visible error and a detail on the log line.
  if (!trap.ok) return finish(trap.reason === "too_fast" ? "too_fast" : "invalid_trap", trap.reason === "invalid" ? trap.detail : null)
  if (!source) return finish("invalid_trap")

  const headerList = await headers()
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  if (!allowNewsletterSignup(ip)) return finish("rate_limited")

  try {
    await prisma.newsletterSubscriber.create({
      data: {
        email,
        source_path: source,
        confirmed: false,
      },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      try {
        const existing = await prisma.newsletterSubscriber.findUnique({
          where: { email },
          select: { confirmed: true },
        })
        if (existing?.confirmed) return finish("already_confirmed")
        if (!allowNewsletterConfirmResend(email)) return finish("duplicate_resend_limited")
        const sent = await deliverConfirmation(email, true)
        return finish(sent === "sent" ? "duplicate_resent" : "created_send_failed")
      } catch (lookupError) {
        console.error(JSON.stringify({
          event: "newsletter_duplicate_lookup_failed",
          errorName: lookupError instanceof Error ? lookupError.name : "Error",
        }))
        return finish("insert_failed")
      }
    }
    // Vercel runs `prisma generate && next build` and does not apply migrations.
    // A missing newsletter_subscribers table, or any other write failure, returns
    // this message instead of throwing out of the server action.
    console.error(JSON.stringify({
      event: "newsletter_signup_failed",
      errorName: error instanceof Error ? error.name : "Error",
      code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null,
    }))
    return finish("insert_failed")
  }

  const sent = await deliverConfirmation(email, false)
  return finish(sent === "sent" ? "created_sent" : "created_send_failed")
}
