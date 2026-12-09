/**
 * No minimum wait. The clock used to start in useEffect, after the form was
 * already on screen, so a person who filled and submitted in under two
 * seconds was rejected as `too_fast`. The newsletter trap dropped the
 * minimum for the same reason (PR #143).
 */
export const FORM_MIN_SUBMIT_MS = 0
/** A tab left open past this is not a live submit. Seven days covers a weekend tab. */
export const FORM_MAX_SUBMIT_MS = 7 * 24 * 60 * 60 * 1000
/**
 * Clocks on phones and laptops are often minutes off. An hour of skew still
 * rejects a timestamp that is clearly not "now".
 */
export const FORM_CLOCK_SKEW_MS = 60 * 60 * 1000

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
 * `startedAt` is unix milliseconds. Empty, non-numeric, more than an hour
 * ahead, or older than seven days is invalid. A direct post that skips
 * `repairFormStartedAt` still fails here.
 */
export function inspectStartedAt(startedAt: string, now = Date.now()): StartedAtCheck {
  const raw = startedAt.trim()
  if (!/^\d+$/.test(raw)) return "invalid"
  const started = Number(raw)
  if (!Number.isSafeInteger(started)) return "invalid"
  if (started > now + FORM_CLOCK_SKEW_MS) return "invalid"
  if (FORM_MIN_SUBMIT_MS > 0 && now - started < FORM_MIN_SUBMIT_MS) return "too_fast"
  if (now - started > FORM_MAX_SUBMIT_MS) return "invalid"
  return "ok"
}

/**
 * Replace a timestamp the server would reject with "now".
 * A valid timestamp is returned unchanged. Direct posts that skip this
 * function still hit `inspectStartedAt`.
 */
export function repairFormStartedAt(startedAt: string, now = Date.now()): string {
  if (inspectStartedAt(startedAt, now) === "ok") return startedAt.trim()
  return String(now)
}
