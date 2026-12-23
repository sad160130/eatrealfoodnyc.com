export const NEWSLETTER_TURNSTILE_TIMEOUT_MS = 5_000
export const NEWSLETTER_TURNSTILE_SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
export const NEWSLETTER_TURNSTILE_DEFAULT_HOSTNAME = "www.eatrealfoodnyc.com"

const SITE_KEY_NAME = "NEXT_PUBLIC_TURNSTILE_SITE_KEY"
const SECRET_NAME = "TURNSTILE_SECRET_KEY"

export type NewsletterTurnstileMode =
  | { mode: "disabled" }
  | { mode: "misconfigured"; missing: typeof SITE_KEY_NAME | typeof SECRET_NAME }
  | { mode: "enforced" }

export type NewsletterTurnstileResult = "passed" | "failed" | "skipped"

type Env = Record<string, string | undefined>

let loggedDisabled = false
let loggedMisconfigured = false

export function resetNewsletterTurnstileForTests(): void {
  loggedDisabled = false
  loggedMisconfigured = false
}

function present(value: string | undefined): string {
  return value?.trim() ?? ""
}

/** Both keys enforce Turnstile. Neither key leaves it off. One key is a misconfiguration and stays off. */
export function newsletterTurnstileMode(env: Env = process.env): NewsletterTurnstileMode {
  const site = present(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
  const secret = present(env.TURNSTILE_SECRET_KEY)
  if (!site && !secret) return { mode: "disabled" }
  if (!site) return { mode: "misconfigured", missing: SITE_KEY_NAME }
  if (!secret) return { mode: "misconfigured", missing: SECRET_NAME }
  return { mode: "enforced" }
}

function logModeOnce(mode: NewsletterTurnstileMode): void {
  if (mode.mode === "disabled") {
    if (loggedDisabled) return
    loggedDisabled = true
    console.info(JSON.stringify({ event: "newsletter_turnstile_disabled" }))
    return
  }
  if (mode.mode === "misconfigured") {
    if (loggedMisconfigured) return
    loggedMisconfigured = true
    console.info(JSON.stringify({ event: "newsletter_turnstile_misconfigured", missing: mode.missing }))
  }
}

/** First hop of x-forwarded-for. Empty when the header is missing. */
export function newsletterClientIp(forwardedFor: string | null | undefined): string {
  const hop = forwardedFor?.split(",")[0]?.trim() ?? ""
  return hop
}

const NEWSLETTER_TURNSTILE_HOSTNAMES = new Set([
  NEWSLETTER_TURNSTILE_DEFAULT_HOSTNAME,
  "eatrealfoodnyc.com",
])

function hostnameAllowed(hostname: unknown, env: Env): boolean {
  if (typeof hostname !== "string" || hostname.trim().length === 0) return false
  const expected = present(env.TURNSTILE_EXPECTED_HOSTNAME)
  if (expected) return hostname === expected
  return NEWSLETTER_TURNSTILE_HOSTNAMES.has(hostname)
}

/**
 * Verify a Turnstile token. Never logs the token or the secret.
 * Skips the network call when Turnstile is off or misconfigured.
 * A missing token, `success: false`, a non-200, a timeout, or a hostname
 * mismatch fails closed while Turnstile is enforced.
 */
export async function verifyNewsletterTurnstile(input: {
  token: string
  remoteIp: string
  env?: Env
  fetchImpl?: typeof fetch
  timeoutMs?: number
}): Promise<NewsletterTurnstileResult> {
  const env = input.env ?? process.env
  const mode = newsletterTurnstileMode(env)
  logModeOnce(mode)
  if (mode.mode !== "enforced") return "skipped"

  const token = input.token.trim()
  const secret = present(env.TURNSTILE_SECRET_KEY)
  if (!token || !secret) return "failed"

  const body = new URLSearchParams({ secret, response: token })
  const remoteIp = input.remoteIp.trim()
  if (remoteIp) body.set("remoteip", remoteIp)

  const timeoutMs = input.timeoutMs ?? NEWSLETTER_TURNSTILE_TIMEOUT_MS
  const fetchImpl = input.fetchImpl ?? fetch
  try {
    const response = await fetchImpl(NEWSLETTER_TURNSTILE_SITEVERIFY, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return "failed"
    const payload = (await response.json()) as { success?: unknown; hostname?: unknown }
    if (payload.success !== true) return "failed"
    if (!hostnameAllowed(payload.hostname, env)) return "failed"
    return "passed"
  } catch {
    return "failed"
  }
}
