/** Reject submits that happen before a person could have read the form. */
export const FORM_MIN_SUBMIT_MS = 2_000
/** A timestamp from a page left open past this is not a live submit. */
export const FORM_MAX_SUBMIT_MS = 24 * 60 * 60 * 1000
const CLOCK_SKEW_MS = 60_000

/**
 * Autofill matches company, name, email, url, website, org, address, and phone.
 * These tokens have none of those substrings. The inputs also sit in display:none,
 * which Chrome and Safari password managers skip.
 */
export const CLAIM_HONEYPOT_FIELD = "cl_hp_field"
export const DATA_SAMPLE_HONEYPOT_FIELD = "ds_hp_field"

const AUTOFILL_TOKENS = ["company", "name", "email", "url", "website", "org", "address", "phone"]

export function honeypotFieldIsOpaque(field: string): boolean {
  const token = field.toLowerCase()
  return token.length > 0 && AUTOFILL_TOKENS.every((hint) => !token.includes(hint))
}

export type StartedAtCheck = "ok" | "too_fast" | "invalid"

/**
 * `startedAt` is unix milliseconds, set in the browser after the form hydrates.
 * Empty, non-numeric, future, or older than a day is invalid.
 * The same window as the newsletter trap.
 */
export function inspectStartedAt(startedAt: string, now = Date.now()): StartedAtCheck {
  const raw = startedAt.trim()
  if (!/^\d+$/.test(raw)) return "invalid"
  const started = Number(raw)
  if (!Number.isSafeInteger(started)) return "invalid"
  if (started > now + CLOCK_SKEW_MS) return "invalid"
  if (now - started < FORM_MIN_SUBMIT_MS) return "too_fast"
  if (now - started > FORM_MAX_SUBMIT_MS) return "invalid"
  return "ok"
}
