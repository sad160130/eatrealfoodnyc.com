"use client"

import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { track } from "@vercel/analytics"
import { subscribeNewsletter } from "@/app/actions/newsletter"
import NewsletterTurnstile from "@/components/newsletter-turnstile"
import OpenGmailButton from "@/components/open-gmail-button"
import { NEWSLETTER_PROMPT_SIGNED_UP_KEY } from "@/lib/newsletter-prompt"
import { NEWSLETTER_SIGNUP_SUCCESS } from "@/lib/newsletter-signup"
import { NEWSLETTER_HONEYPOT_FIELD, normalizeNewsletterSource } from "@/lib/newsletter-trap"
import type { WeeklyPicksPlacement } from "@/lib/weekly-grade-a-picks"

function browserStartedAt(): string {
  if (typeof window === "undefined") return ""
  return String(Date.now())
}

export default function NewsletterSignupForm({
  tone = "light",
  sourcePath,
  headline = "Grade A Eats This Week",
  subhead,
  buttonLabel = "Sign up",
  trustLine,
  compact = false,
  placement,
  onSuccess,
}: {
  tone?: "light" | "dark"
  sourcePath?: string
  headline?: string
  subhead?: ReactNode
  buttonLabel?: string
  trustLine?: string
  compact?: boolean
  placement?: WeeklyPicksPlacement
  onSuccess?: () => void
}) {
  const pathname = usePathname()
  const source = normalizeNewsletterSource(sourcePath ?? pathname ?? "/") ?? "/"
  const headingId = useId()
  const [status, setStatus] = useState<"idle" | "submitting" | "confirm" | "already" | "error">("idle")
  const [error, setError] = useState("")
  const [startedAt, setStartedAt] = useState(browserStartedAt)
  const startedAtRef = useRef(startedAt)
  const [turnstileReset, setTurnstileReset] = useState(0)

  useEffect(() => {
    if (startedAtRef.current.length > 0) return
    const stamp = String(Date.now())
    startedAtRef.current = stamp
    setStartedAt(stamp)
  }, [])
  const dark = tone === "dark"
  const text = dark ? "rgba(248, 246, 241, 0.82)" : "var(--color-text)"
  const muted = dark ? "rgba(248, 246, 241, 0.62)" : "var(--color-muted)"

  function stampIfEmpty() {
    if (startedAtRef.current.length > 0) return
    const stamp = String(Date.now())
    startedAtRef.current = stamp
    setStartedAt(stamp)
  }

  function fail(message: string) {
    setError(message)
    setStatus("error")
    setTurnstileReset((current) => current + 1)
  }

  async function onSubmit(formData: FormData) {
    setStatus("submitting")
    setError("")
    stampIfEmpty()
    const stamp = startedAtRef.current || String(Date.now())
    formData.set("started_at", stamp)
    try {
      const result = await subscribeNewsletter(formData)
      if (!result.ok) {
        fail(result.error)
        return
      }
      // `delivery` is set only when a confirmation was sent or the address is already on the list.
      if (result.delivery) track("newsletter_signup", { source_path: source, delivery: result.delivery })
      if (result.delivery && placement) track("newsletter_signup_submit", { placement })
      if (result.ok) {
        try {
          window.localStorage.setItem(NEWSLETTER_PROMPT_SIGNED_UP_KEY, "1")
        } catch {
          // Storage can be blocked. The prompt still hides for this page view.
        }
      }
      onSuccess?.()
      setStatus(result.status)
    } catch {
      fail("We couldn't save that signup. Please try again.")
    }
  }

  return (
    <section aria-labelledby={headingId} className="max-w-xl">
      <p className="eyebrow" style={{ color: dark ? "var(--color-sage)" : "var(--color-jade)" }}>
        Weekly email
      </p>
      <h2
        id={headingId}
        className={compact ? "mt-2 text-xl font-bold" : "mt-2 text-2xl font-bold"}
        style={{ fontFamily: "var(--font-display)", color: dark ? "var(--color-cream)" : "var(--color-forest)" }}
      >
        {headline}
      </h2>
      <p className="mt-2 text-sm leading-relaxed" style={{ color: muted }}>
        {subhead ?? (
          <>
            New Grade A listings and the neighborhood with the most of them. One email a week. Unsubscribe anytime.{" "}
            <Link href="/newsletter" className="underline underline-offset-4" style={{ color: dark ? "var(--color-sage)" : "var(--color-jade)" }}>
              What you get
            </Link>
          </>
        )}
      </p>
      {trustLine ? (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: muted }}>
          {trustLine}
        </p>
      ) : null}
      {status === "confirm" || status === "already" ? (
        <div className="mt-4">
          <p role="status" className="text-sm font-medium" style={{ color: dark ? "var(--color-sage)" : "var(--color-jade)" }}>
            {NEWSLETTER_SIGNUP_SUCCESS}
          </p>
          <OpenGmailButton tone={tone} />
        </div>
      ) : (
        <form action={onSubmit} className="mt-4" onFocus={stampIfEmpty} onPointerDown={stampIfEmpty} onKeyDown={stampIfEmpty}>
          <input type="hidden" name="source_path" value={source} />
          <input type="hidden" name="started_at" value={startedAt} suppressHydrationWarning />
          {/* Opaque name plus display:none. Autofill treats "company" fields as an organization and fills them. */}
          <div style={{ display: "none" }} aria-hidden="true">
            <input
              type="text"
              name={NEWSLETTER_HONEYPOT_FIELD}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              defaultValue=""
            />
          </div>
          <label className="grid gap-1 text-sm" style={{ color: text }}>
            Email
            <input
              type="email"
              name="email"
              required
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
              className="h-11 rounded-md border px-3 text-base outline-none"
              style={{
                borderColor: dark ? "rgba(248, 246, 241, 0.28)" : "var(--hairline-strong)",
                backgroundColor: dark ? "rgba(248, 246, 241, 0.08)" : "#fff",
                color: dark ? "var(--color-cream)" : "var(--color-text)",
              }}
              disabled={status === "submitting"}
            />
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm leading-relaxed" style={{ color: muted }}>
            <input type="checkbox" name="consent" value="yes" required className="mt-1" disabled={status === "submitting"} />
            <span>I agree to receive the weekly Grade A Eats This Week email.</span>
          </label>
          <NewsletterTurnstile tone={tone} compact={compact} resetSignal={turnstileReset} />
          {status === "error" && (
            <p role="alert" className="mt-2 text-sm" style={{ color: dark ? "var(--color-cream)" : "var(--color-forest)" }}>
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={status === "submitting"}
            className="mt-4 h-11 rounded-md px-5 text-sm font-semibold disabled:opacity-60"
            style={{
              backgroundColor: dark ? "var(--color-cream)" : "var(--color-forest)",
              color: dark ? "var(--color-forest)" : "var(--color-cream)",
            }}
          >
            {status === "submitting" ? "Signing up…" : buttonLabel}
          </button>
        </form>
      )}
    </section>
  )
}
