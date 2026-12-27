import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"
import { COMPLIANCE_FROM } from "@/lib/compliance-mail"
import { maskEmail } from "@/lib/data-sample"

export const CLAIM_APPROVED_SUBJECT = "Your Eat Real Food NYC listing is verified"
export const CLAIM_BADGE_URL = "https://www.eatrealfoodnyc.com/badge"
export const CLAIM_PARTNER_URL = "https://www.eatrealfoodnyc.com/partner-with-us"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Reads the Email line stored by claimContent(). Returns null when it is missing or invalid. */
export function claimantEmailFromContent(content: string): string | null {
  const match = content.match(/^Email:\s*(.+)$/m)
  const email = match?.[1]?.trim() ?? ""
  if (!email || email.length > 200 || !EMAIL.test(email)) return null
  return email
}

export function claimApprovedEmailText(input: {
  restaurantName: string
  restaurantSlug: string
}): string {
  return [
    `Your listing for ${input.restaurantName} is now verified on Eat Real Food NYC.`,
    "",
    "Claiming is free. It does not change your NYC Department of Health grade or your place in the directory.",
    "",
    `Your listing: https://www.eatrealfoodnyc.com/restaurants/${input.restaurantSlug}`,
    `Free Grade A badge: ${CLAIM_BADGE_URL}`,
    "",
    `Optional First 10 Featured placement is $49/month: ${CLAIM_PARTNER_URL}`,
    "Featured is optional. Payment never changes a grade or directory ranking.",
    "",
    `Questions: ${PARTNER_INQUIRY_EMAIL}`,
  ].join("\n")
}

export function claimApprovedMessage(to: string, text: string) {
  return {
    from: COMPLIANCE_FROM,
    to: [to],
    subject: CLAIM_APPROVED_SUBJECT,
    text,
    reply_to: PARTNER_INQUIRY_EMAIL,
  }
}

/** Send the claimant confirmation. Skip when RESEND_API_KEY is missing. */
export async function notifyClaimApproved(input: {
  to: string
  restaurantName: string
  restaurantSlug: string
}): Promise<"sent" | "skipped" | "failed"> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.warn(
      JSON.stringify({
        event: "claim_approved_email_skipped",
        reason: "missing_api_key",
        email: maskEmail(input.to),
      })
    )
    return "skipped"
  }
  const text = claimApprovedEmailText({
    restaurantName: input.restaurantName,
    restaurantSlug: input.restaurantSlug,
  })
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(claimApprovedMessage(input.to, text)),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) {
      console.warn(
        JSON.stringify({
          event: "claim_approved_email_failed",
          status: response.status,
          email: maskEmail(input.to),
        })
      )
      return "failed"
    }
    return "sent"
  } catch {
    console.warn(
      JSON.stringify({
        event: "claim_approved_email_failed",
        status: null,
        email: maskEmail(input.to),
      })
    )
    return "failed"
  }
}
