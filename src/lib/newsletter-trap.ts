/**
 * No minimum wait. The clock used to start in useEffect, after the form was
 * already on screen, so a person who autofilled and submitted in under two
 * seconds was stored as `too_fast` and never inserted. Production logs on
 * 2026-12-08 were only `too_fast` and `invalid_trap`.
 */
export const NEWSLETTER_MIN_SUBMIT_MS = 0
/** A tab left open past this is not a live submit. Seven days covers a weekend tab. */
export const NEWSLETTER_MAX_SUBMIT_MS = 7 * 24 * 60 * 60 * 1000
/**
 * Clocks on phones and laptops are often minutes off. An hour of skew still
 * rejects a timestamp that is clearly not "now".
 */
export const NEWSLETTER_CLOCK_SKEW_MS = 60 * 60 * 1000

/**
 * Autofill matches company, name, email, url, website, org, address, and phone.
 * This token has none of those substrings. The input also sits in display:none,
 * which Chrome and Safari password managers skip.
 */
export const NEWSLETTER_HONEYPOT_FIELD = "nl_hp_field"

export const NEWSLETTER_TRAP_DETAILS = ["empty", "malformed", "future", "stale"] as const

export type NewsletterTrapDetail = (typeof NEWSLETTER_TRAP_DETAILS)[number]

export type NewsletterTrap =
  | { ok: true }
  | { ok: false; reason: "honeypot" | "too_fast" }
  | { ok: false; reason: "invalid"; detail: NewsletterTrapDetail }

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
  if (raw.length === 0) return { ok: false, reason: "invalid", detail: "empty" }
  if (!/^\d+$/.test(raw)) return { ok: false, reason: "invalid", detail: "malformed" }
  const started = Number(raw)
  if (!Number.isSafeInteger(started)) return { ok: false, reason: "invalid", detail: "malformed" }
  const now = input.now ?? Date.now()
  if (started > now + NEWSLETTER_CLOCK_SKEW_MS) return { ok: false, reason: "invalid", detail: "future" }
  if (NEWSLETTER_MIN_SUBMIT_MS > 0 && now - started < NEWSLETTER_MIN_SUBMIT_MS) {
    return { ok: false, reason: "too_fast" }
  }
  if (now - started > NEWSLETTER_MAX_SUBMIT_MS) return { ok: false, reason: "invalid", detail: "stale" }
  return { ok: true }
}

/**
 * Replace a timestamp the server would reject with "now".
 * A valid timestamp is returned unchanged. Direct posts that skip this
 * function still hit `inspectNewsletterTrap`.
 */
export function repairNewsletterStartedAt(startedAt: string, now = Date.now()): string {
  const trap = inspectNewsletterTrap({ honeypot: "", startedAt, now })
  if (trap.ok) return startedAt.trim()
  return String(now)
}
