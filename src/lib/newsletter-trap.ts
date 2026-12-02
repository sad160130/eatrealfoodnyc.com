/** Reject submits that happen before a person could have read the form. */
export const NEWSLETTER_MIN_SUBMIT_MS = 2_000
/** A timestamp from a page left open past this is not a live submit. */
export const NEWSLETTER_MAX_SUBMIT_MS = 24 * 60 * 60 * 1000
const CLOCK_SKEW_MS = 60_000

/**
 * Autofill matches company, name, email, url, website, org, address, and phone.
 * This token has none of those substrings. The input also sits in display:none,
 * which Chrome and Safari password managers skip.
 */
export const NEWSLETTER_HONEYPOT_FIELD = "nl_hp_field"

export type NewsletterTrap =
  | { ok: true }
  | { ok: false; reason: "honeypot" | "too_fast" | "invalid" }

/**
 * The prerendered homepage bakes `usePathname()` as `/index`. Store the
 * public path instead. Reject anything that is not a same-site path.
 */
export function normalizeNewsletterSource(value: string): string | null {
  const path = value.trim()
  if (!path.startsWith("/") || path.length > 200) return null
  if (path.startsWith("//") || path.includes("://") || /\s/.test(path)) return null
  if (path === "/index" || path === "/index/") return "/"
  return path
}

/**
 * Honeypot wins over every other check so a filled trap is not told why it failed.
 * `startedAt` is unix milliseconds, set in the browser after the form hydrates.
 */
export function inspectNewsletterTrap(input: {
  honeypot: string
  startedAt: string
  now?: number
}): NewsletterTrap {
  if (input.honeypot.trim().length > 0) return { ok: false, reason: "honeypot" }
  const raw = input.startedAt.trim()
  if (!/^\d+$/.test(raw)) return { ok: false, reason: "invalid" }
  const started = Number(raw)
  if (!Number.isSafeInteger(started)) return { ok: false, reason: "invalid" }
  const now = input.now ?? Date.now()
  if (started > now + CLOCK_SKEW_MS) return { ok: false, reason: "invalid" }
  if (now - started < NEWSLETTER_MIN_SUBMIT_MS) return { ok: false, reason: "too_fast" }
  if (now - started > NEWSLETTER_MAX_SUBMIT_MS) return { ok: false, reason: "invalid" }
  return { ok: true }
}
