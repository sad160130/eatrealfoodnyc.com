/**
 * Minimum time between the stamp and the submit. The stamp is set in the
 * browser as the form renders, and again on the first focus, pointer, or key
 * event if that is earlier. A missing stamp is not `too_fast`: the server
 * treats it as suspicious and allows it only when Turnstile passed, or when
 * Turnstile is not configured.
 */
export const NEWSLETTER_MIN_SUBMIT_MS = 2500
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
  | { ok: true; detail: "empty" | null }
  | { ok: false; reason: "honeypot" | "too_fast" }
  | { ok: false; reason: "invalid"; detail: Exclude<NewsletterTrapDetail, "empty"> }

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
 * `startedAt` is unix milliseconds. An empty stamp is suspicious (`detail: "empty"`)
 * and is not rejected here. `too_fast` applies only to a present, well formed
 * stamp whose age is at least 0 and under the minimum wait. A clock that is
 * ahead, but inside the skew window, stays valid.
 */
export function inspectNewsletterTrap(input: {
  honeypot: string
  startedAt: string
  now?: number
}): NewsletterTrap {
  if (input.honeypot.trim().length > 0) return { ok: false, reason: "honeypot" }
  const raw = input.startedAt.trim()
  if (raw.length === 0) return { ok: true, detail: "empty" }
  if (!/^\d+$/.test(raw)) return { ok: false, reason: "invalid", detail: "malformed" }
  const started = Number(raw)
  if (!Number.isSafeInteger(started)) return { ok: false, reason: "invalid", detail: "malformed" }
  const now = input.now ?? Date.now()
  if (started > now + NEWSLETTER_CLOCK_SKEW_MS) return { ok: false, reason: "invalid", detail: "future" }
  const age = now - started
  if (age >= 0 && age < NEWSLETTER_MIN_SUBMIT_MS) return { ok: false, reason: "too_fast" }
  if (age > NEWSLETTER_MAX_SUBMIT_MS) return { ok: false, reason: "invalid", detail: "stale" }
  return { ok: true, detail: null }
}

/**
 * Keep the submitted stamp. Do not replace an empty or rejected stamp with
 * `now`: that value is younger than the minimum wait, so the server would
 * reject a real retry. `now` is accepted so callers can keep the old signature.
 */
export function repairNewsletterStartedAt(startedAt: string, now = Date.now()): string {
  const raw = startedAt.trim()
  const trap = inspectNewsletterTrap({ honeypot: "", startedAt: raw, now })
  if (trap.ok && trap.detail !== "empty") return raw
  return raw
}
