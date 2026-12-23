import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  NEWSLETTER_TURNSTILE_DEFAULT_HOSTNAME,
  NEWSLETTER_TURNSTILE_TIMEOUT_MS,
  newsletterClientIp,
  newsletterTurnstileMode,
  resetNewsletterTurnstileForTests,
  verifyNewsletterTurnstile,
} from "../lib/newsletter-turnstile"

const secret = "turnstile-test-secret"
const token = "turnstile-test-token"
const site = "turnstile-test-site"

function env(extra: Record<string, string | undefined>): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined,
    TURNSTILE_SECRET_KEY: undefined,
    TURNSTILE_EXPECTED_HOSTNAME: undefined,
    ...extra,
  }
}

const logs: string[] = []
const originalInfo = console.info
console.info = (message?: unknown) => {
  logs.push(String(message))
}

async function main() {
  assert.equal(NEWSLETTER_TURNSTILE_TIMEOUT_MS, 5_000)
  assert.equal(NEWSLETTER_TURNSTILE_DEFAULT_HOSTNAME, "www.eatrealfoodnyc.com")
  assert.equal(newsletterClientIp("203.0.113.8, 10.0.0.1"), "203.0.113.8")
  assert.equal(newsletterClientIp(null), "")
  assert.equal(newsletterTurnstileMode(env({})).mode, "disabled")
  assert.equal(newsletterTurnstileMode(env({ TURNSTILE_SECRET_KEY: secret })).mode, "misconfigured")
  const missingSite = newsletterTurnstileMode(env({ TURNSTILE_SECRET_KEY: secret }))
  assert.equal(missingSite.mode === "misconfigured" ? missingSite.missing : "", "NEXT_PUBLIC_TURNSTILE_SITE_KEY")
  const missingSecret = newsletterTurnstileMode(env({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: site }))
  assert.equal(missingSecret.mode === "misconfigured" ? missingSecret.missing : "", "TURNSTILE_SECRET_KEY")
  assert.equal(newsletterTurnstileMode(env({
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: site,
    TURNSTILE_SECRET_KEY: secret,
  })).mode, "enforced")

  resetNewsletterTurnstileForTests()
  logs.length = 0
  let calls = 0
  const disabled = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: env({}),
    fetchImpl: async () => {
      calls += 1
      throw new Error("must not fetch")
    },
  })
  assert.equal(disabled, "skipped")
  assert.equal(calls, 0)
  const disabledAgain = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: env({}),
    fetchImpl: async () => {
      calls += 1
      throw new Error("must not fetch")
    },
  })
  assert.equal(disabledAgain, "skipped")
  assert.equal(logs.filter((line) => line.includes("newsletter_turnstile_disabled")).length, 1)

  resetNewsletterTurnstileForTests()
  logs.length = 0
  const misconfigured = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: env({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: site }),
    fetchImpl: async () => {
      throw new Error("must not fetch")
    },
  })
  assert.equal(misconfigured, "skipped")
  assert.equal(logs.some((line) => {
    const parsed = JSON.parse(line) as { event?: string; missing?: string }
    return parsed.event === "newsletter_turnstile_misconfigured" && parsed.missing === "TURNSTILE_SECRET_KEY"
  }), true)
  assert.equal(logs.some((line) => line.includes(site)), false)

  const enforced = env({
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: site,
    TURNSTILE_SECRET_KEY: secret,
  })

  const missingToken = await verifyNewsletterTurnstile({
    token: "  ",
    remoteIp: "203.0.113.8",
    env: enforced,
    fetchImpl: async () => {
      calls += 1
      throw new Error("must not fetch")
    },
  })
  assert.equal(missingToken, "failed")

  const passed = await verifyNewsletterTurnstile({
    token,
    remoteIp: newsletterClientIp("203.0.113.8, 10.0.0.1"),
    env: enforced,
    fetchImpl: async (_url, init) => {
      const body = String(init?.body)
      assert.equal(body.includes(secret), true)
      assert.equal(body.includes(token), true)
      assert.equal(body.includes("203.0.113.8"), true)
      assert.equal(body.includes("10.0.0.1"), false)
      return new Response(JSON.stringify({ success: true, hostname: "www.eatrealfoodnyc.com" }), { status: 200 })
    },
  })
  assert.equal(passed, "passed")

  const failed = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: enforced,
    fetchImpl: async () => new Response(JSON.stringify({ success: false }), { status: 200 }),
  })
  assert.equal(failed, "failed")

  const badHost = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: enforced,
    fetchImpl: async () => new Response(JSON.stringify({ success: true, hostname: "evil.example" }), { status: 200 }),
  })
  assert.equal(badHost, "failed")
  const apexHost = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: enforced,
    fetchImpl: async () => new Response(JSON.stringify({ success: true, hostname: "eatrealfoodnyc.com" }), { status: 200 }),
  })
  assert.equal(apexHost, "passed")

  const httpError = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: enforced,
    fetchImpl: async () => new Response("no", { status: 500 }),
  })
  assert.equal(httpError, "failed")

  const timedOut = await verifyNewsletterTurnstile({
    token,
    remoteIp: "203.0.113.8",
    env: enforced,
    timeoutMs: 20,
    fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
      const signal = init?.signal
      const timer = setTimeout(() => reject(new Error("timed out in test")), 100)
      const fail = () => {
        clearTimeout(timer)
        reject(signal?.reason ?? new Error("aborted"))
      }
      if (!signal) {
        fail()
        return
      }
      if (signal.aborted) {
        fail()
        return
      }
      signal.addEventListener("abort", fail, { once: true })
    }),
  })
  assert.equal(timedOut, "failed")

  assert.equal(logs.some((line) => line.includes(secret) || line.includes(token)), false)

  const action = readFileSync(new URL("../app/actions/newsletter.ts", import.meta.url), "utf8")
  assert.match(action, /newsletterClientIp/)
  const widget = readFileSync(new URL("../components/newsletter-turnstile.tsx", import.meta.url), "utf8")
  assert.match(widget, /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit/)
  assert.match(widget, /cf-turnstile-response/)
  assert.match(widget, /NEXT_PUBLIC_TURNSTILE_SITE_KEY/)
  assert.equal(widget.includes("TURNSTILE_SECRET_KEY"), false)
  assert.match(widget, /return null/)

  console.log("newsletter turnstile tests passed")
}

main().catch((error: unknown) => {
  console.info = originalInfo
  console.error(error)
  process.exitCode = 1
})
