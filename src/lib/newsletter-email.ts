import { newsletterGmailDotBomb, newsletterRoleLocal } from "@/lib/newsletter-mx"
import { isNewsletterEmail } from "@/lib/newsletter-token"

/**
 * Disposable and placeholder domains. A match is junk even when the format
 * check passed. The list stays short so a real inbox is not dropped.
 */
export const NEWSLETTER_JUNK_DOMAINS = [
  "test.com",
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "sharklasers.com",
  "yopmail.com",
  "trashmail.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "throwaway.email",
  "fakeinbox.com",
  "getnada.com",
  "maildrop.cc",
  "discard.email",
] as const

const JUNK_DOMAINS = new Set<string>(NEWSLETTER_JUNK_DOMAINS)

const JUNK_LOCALS = new Set([
  "test",
  "asdf",
  "qwerty",
  "fake",
  "spam",
  "junk",
  "abc",
  "xyz",
  "aaa",
  "none",
  "null",
])

const RESERVED_TLDS = new Set(["invalid", "test", "localhost", "local", "example"])

function localPart(email: string): string {
  return email.split("@")[0]?.split("+")[0]?.trim().toLowerCase() ?? ""
}

function domainPart(email: string): string {
  return email.split("@")[1]?.trim().toLowerCase() ?? ""
}

/** Obvious junk that still looks like an email. Format failures are not junk here. */
export function newsletterJunkEmail(email: string): boolean {
  const local = localPart(email)
  const domain = domainPart(email)
  if (!local || !domain) return false
  if (JUNK_DOMAINS.has(domain)) return true
  const labels = domain.split(".")
  const tld = labels[labels.length - 1] ?? ""
  if (RESERVED_TLDS.has(tld)) return true
  if (JUNK_LOCALS.has(local)) return true
  if (/^\d+$/.test(local)) return true
  if (/^(.)\1+$/.test(local) && local.length >= 3) return true
  return false
}

const GMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com"])

/**
 * Newsletter signups reject Gmail locals with 3 or more dots.
 * Grade-alert checks still use the older 4-dot rule in newsletterGmailDotBomb.
 */
export function newsletterGmailManyDots(email: string): boolean {
  if (!GMAIL_DOMAINS.has(domainPart(email))) return false
  return localPart(email).split(".").length - 1 >= 3
}

/**
 * Signup and reconfirm both use this. Tokens still accept older stored
 * addresses through `isNewsletterTokenEmail`.
 */
export function newsletterSignupEmailOk(email: string): boolean {
  if (!isNewsletterEmail(email)) return false
  if (email.includes("..")) return false
  if (newsletterRoleLocal(email) || newsletterGmailDotBomb(email) || newsletterGmailManyDots(email)) return false
  if (newsletterJunkEmail(email)) return false
  return true
}

/** ISO 3166-1 alpha-2 from `x-vercel-ip-country`. Anything else is dropped. */
export function newsletterCountryCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? ""
  if (!/^[A-Z]{2}$/.test(code)) return null
  return code
}

/** Coarse region from `x-vercel-ip-country-region`. Letters, digits, and hyphen only. */
export function newsletterRegionCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? ""
  if (!/^[A-Z0-9-]{1,8}$/.test(code)) return null
  return code
}
