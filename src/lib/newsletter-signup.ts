export const NEWSLETTER_SIGNUP_EVENT = "newsletter_signup_outcome" as const

export const NEWSLETTER_SIGNUP_OUTCOMES = [
  "created_sent",
  "created_held",
  "created_send_failed",
  "duplicate_resent",
  "duplicate_resend_limited",
  "duplicate_unchanged",
  "already_confirmed",
  "honeypot",
  "too_fast",
  "invalid_trap",
  "invalid_email",
  "no_consent",
  "rate_limited",
  "turnstile_failed",
  "insert_failed",
  "action_failed",
] as const

export type NewsletterSignupOutcome = (typeof NEWSLETTER_SIGNUP_OUTCOMES)[number]

export type NewsletterDelivery = "sent" | "skipped"

/**
 * `delivery` is present only when the address was stored or was already on the list.
 * A honeypot hit stays `{ ok: true, status: "confirm" }` with no `delivery`, so the
 * browser UI still looks successful and analytics does not count it.
 */
export type NewsletterResult =
  | { ok: true; status: "confirm"; delivery?: NewsletterDelivery }
  | { ok: true; status: "already"; delivery: "skipped" }
  | { ok: false; error: string }

const WELCOME_SEND_ERROR = "We couldn't send the welcome email. Please try again."
const SAVE_ERROR = "We couldn't save that signup. Please try again."

export const NEWSLETTER_SIGNUP_SUCCESS = "You're subscribed. Check your inbox for this week's picks."

export function newsletterSignupResult(outcome: NewsletterSignupOutcome): NewsletterResult {
  switch (outcome) {
    case "honeypot":
    case "created_held":
      return { ok: true, status: "confirm" }
    case "created_sent":
    case "duplicate_resent":
      return { ok: true, status: "confirm", delivery: "sent" }
    case "duplicate_resend_limited":
      return { ok: true, status: "confirm", delivery: "skipped" }
    case "already_confirmed":
    case "duplicate_unchanged":
      return { ok: true, status: "already", delivery: "skipped" }
    case "too_fast":
      return { ok: false, error: "Please wait a moment and try the form again." }
    case "invalid_trap":
      return { ok: false, error: "That signup could not be saved. Refresh the page and try again." }
    case "invalid_email":
      return { ok: false, error: "Enter a valid email address." }
    case "no_consent":
      return { ok: false, error: "Please confirm you want the weekly email." }
    case "rate_limited":
      return { ok: false, error: "Too many signups from this network. Try again in a few minutes." }
    case "turnstile_failed":
      return { ok: false, error: "Please complete the verification and try again." }
    case "created_send_failed":
      return { ok: false, error: WELCOME_SEND_ERROR }
    case "insert_failed":
    case "action_failed":
      return { ok: false, error: SAVE_ERROR }
  }
}

/** Analytics counts a signup only when mail went out or the address is already on the list. */
export function newsletterSignupDelivery(outcome: NewsletterSignupOutcome): NewsletterDelivery | null {
  const result = newsletterSignupResult(outcome)
  if (!result.ok || !result.delivery) return null
  return result.delivery
}

const TRAP_DETAILS = new Set(["empty", "malformed", "future", "stale"])

/**
 * Sample issue next to the form on the homepage, /newsletter, the archive,
 * and issue pages. The footer passes tone dark. Guide forms pass compact.
 * Diet and hub pages pass a source path. A trust line with no source path
 * still shows the sample, which is how the homepage used to opt in.
 * Reading the request path with headers() would make every page that renders
 * the form dynamic, so callers pass sourcePath instead.
 */
export function newsletterSignupShowsPreview(input: {
  tone?: "light" | "dark"
  sourcePath?: string
  compact?: boolean
  trustLine?: string
}): boolean {
  if (input.tone === "dark" || input.compact) return false
  const source = input.sourcePath?.trim() ?? ""
  if (source === "/newsletter" || source === "/newsletter/issues" || source.startsWith("/newsletter/issues/")) {
    return true
  }
  if (source.length > 0) return false
  return typeof input.trustLine === "string" && input.trustLine.trim().length > 0
}

/** Display text for the sample issue. Issue fields sometimes contain an em dash. */
export function newsletterPreviewText(value: string): string {
  return value.replaceAll(" \u2014 ", ": ").replaceAll("\u2014", ": ").replaceAll(" -- ", ": ")
}

/**
 * One line per submission. `source` is the public path, never an email address.
 * A path that contains `@` is dropped so a tampered source cannot smuggle an address into logs.
 * `detail` is a trap reason word, or null. Anything else is dropped.
 */
export function newsletterSignupLog(
  outcome: NewsletterSignupOutcome,
  source: string | null,
  detail: string | null = null,
  country: string | null = null,
  region: string | null = null
): {
  event: typeof NEWSLETTER_SIGNUP_EVENT
  outcome: NewsletterSignupOutcome
  source: string | null
  detail: string | null
  country: string | null
  region: string | null
} {
  const safe = source && !source.includes("@") ? source : null
  const safeDetail = detail && TRAP_DETAILS.has(detail) ? detail : null
  const safeCountry = country && /^[A-Z]{2}$/.test(country) ? country : null
  const safeRegion = region && /^[A-Z0-9-]{1,8}$/.test(region) ? region : null
  return {
    event: NEWSLETTER_SIGNUP_EVENT,
    outcome,
    source: safe,
    detail: safeDetail,
    country: safeCountry,
    region: safeRegion,
  }
}
