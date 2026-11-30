"use server"

import { headers } from "next/headers"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { sendNewsletterConfirmation } from "@/lib/newsletter-mail"
import { allowNewsletterConfirmResend, allowNewsletterSignup, releaseNewsletterConfirmResend } from "@/lib/newsletter-rate-limit"
import { inspectNewsletterTrap, normalizeNewsletterSource } from "@/lib/newsletter-trap"
import { isNewsletterEmail } from "@/lib/newsletter-token"

export type NewsletterResult =
  | { ok: true; status: "confirm" | "already" }
  | { ok: false; error: string }

const SEND_ERROR = "We couldn't send the confirmation email. Please try again."

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

function trapError(reason: "too_fast" | "invalid" | "honeypot"): string {
  if (reason === "too_fast") return "Please wait a moment and try the form again."
  return "That signup could not be saved. Refresh the page and try again."
}

/**
 * Send before telling the visitor to check their email.
 * A saved row stays unconfirmed when Resend rejects the message, and a retry can send again.
 */
async function deliverConfirmation(email: string, releaseSlotOnSkip: boolean): Promise<NewsletterResult> {
  try {
    const result = await sendNewsletterConfirmation(email)
    if (result === "sent") return { ok: true, status: "confirm" }
    if (releaseSlotOnSkip) releaseNewsletterConfirmResend(email)
    return { ok: false, error: SEND_ERROR }
  } catch (error) {
    console.error(JSON.stringify({
      event: "newsletter_confirm_email_failed",
      status: null,
      errorName: error instanceof Error ? error.name : "Error",
      errorMessage: null,
    }))
    if (releaseSlotOnSkip) releaseNewsletterConfirmResend(email)
    return { ok: false, error: SEND_ERROR }
  }
}

export async function subscribeNewsletter(formData: FormData): Promise<NewsletterResult> {
  const email = text(formData, "email").trim().toLowerCase()
  const consent = formData.get("consent") === "yes"
  const source = normalizeNewsletterSource(text(formData, "source_path"))
  const trap = inspectNewsletterTrap({
    companyWebsite: text(formData, "company_website"),
    startedAt: text(formData, "started_at"),
  })

  // A filled honeypot looks like success and is not stored or mailed.
  if (!trap.ok && trap.reason === "honeypot") return { ok: true, status: "confirm" }
  if (!consent) return { ok: false, error: "Please confirm you want the weekly email." }
  if (!isNewsletterEmail(email)) return { ok: false, error: "Enter a valid email address." }
  if (!trap.ok) return { ok: false, error: trapError(trap.reason) }
  if (!source) return { ok: false, error: "That signup could not be saved." }

  const headerList = await headers()
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  if (!allowNewsletterSignup(ip)) {
    return { ok: false, error: "Too many signups from this network. Try again in a few minutes." }
  }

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
        if (existing?.confirmed) return { ok: true, status: "already" }
        if (!allowNewsletterConfirmResend(email)) return { ok: true, status: "confirm" }
        return deliverConfirmation(email, true)
      } catch (lookupError) {
        console.error(JSON.stringify({
          event: "newsletter_duplicate_lookup_failed",
          errorName: lookupError instanceof Error ? lookupError.name : "Error",
        }))
        return { ok: false, error: "We couldn't save that signup. Please try again." }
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
    return { ok: false, error: "We couldn't save that signup. Please try again." }
  }

  return deliverConfirmation(email, false)
}
