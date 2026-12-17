"use client"

import { useId, useState } from "react"
import { track } from "@vercel/analytics"
import { subscribeGradeAlert } from "@/app/actions/grade-alert"
import NewsletterTurnstile from "@/components/newsletter-turnstile"
import {
  GRADE_ALERT_ANALYTICS_EVENT,
  GRADE_ALERT_BUTTON,
  GRADE_ALERT_HEADLINE,
  GRADE_ALERT_HONEYPOT_FIELD,
  GRADE_ALERT_LINE,
  GRADE_ALERT_SUCCESS,
} from "@/lib/grade-alert-copy"

function browserStartedAt(): string {
  if (typeof window === "undefined") return ""
  return String(Date.now())
}

export default function GradeChangeAlertForm({
  restaurantSlug,
  restaurantCamis,
  gradeAtSignup,
  sourcePath,
}: {
  restaurantSlug: string
  restaurantCamis?: string | null
  gradeAtSignup: string
  sourcePath: string
}) {
  const headingId = useId()
  const [status, setStatus] = useState<"idle" | "submitting" | "saved" | "error">("idle")
  const [error, setError] = useState("")
  const [startedAt, setStartedAt] = useState(browserStartedAt)
  const [turnstileReset, setTurnstileReset] = useState(0)

  function stampIfEmpty() {
    setStartedAt((current) => (current.length > 0 ? current : String(Date.now())))
  }

  function fail(message: string) {
    setError(message)
    setStatus("error")
    setTurnstileReset((current) => current + 1)
  }

  async function onSubmit(formData: FormData) {
    setStatus("submitting")
    setError("")
    try {
      const result = await subscribeGradeAlert(formData)
      if (!result.ok) {
        fail(result.error)
        return
      }
      if (result.delivery) {
        track(GRADE_ALERT_ANALYTICS_EVENT, {
          source_path: sourcePath,
          restaurant_slug: restaurantSlug,
          delivery: result.delivery,
        })
      }
      setStatus("saved")
    } catch {
      fail("We couldn't save that signup. Please try again.")
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 border px-4 py-3"
      style={{ maxWidth: "62ch", borderColor: "var(--hairline)", backgroundColor: "#fff" }}
    >
      <p className="eyebrow" style={{ color: "var(--color-jade)" }}>
        Grade alert
      </p>
      <h2
        id={headingId}
        className="mt-2 text-lg font-bold"
        style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}
      >
        {GRADE_ALERT_HEADLINE}
      </h2>
      <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
        {GRADE_ALERT_LINE}
      </p>
      {status === "saved" ? (
        <p role="status" className="mt-3 text-sm font-medium" style={{ color: "var(--color-jade)" }}>
          {GRADE_ALERT_SUCCESS}
        </p>
      ) : (
        <form action={onSubmit} className="mt-3" onFocus={stampIfEmpty} onPointerDown={stampIfEmpty} onKeyDown={stampIfEmpty}>
          <input type="hidden" name="restaurant_slug" value={restaurantSlug} />
          <input type="hidden" name="restaurant_camis" value={restaurantCamis ?? ""} />
          <input type="hidden" name="grade_at_signup" value={gradeAtSignup} />
          <input type="hidden" name="source_path" value={sourcePath} />
          <input type="hidden" name="started_at" value={startedAt} suppressHydrationWarning />
          <div style={{ display: "none" }} aria-hidden="true">
            <input
              type="text"
              name={GRADE_ALERT_HONEYPOT_FIELD}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              defaultValue=""
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="grid flex-1 gap-1 text-sm" style={{ color: "var(--color-text)" }}>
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
                  borderColor: "var(--hairline-strong)",
                  backgroundColor: "#fff",
                  color: "var(--color-text)",
                }}
                disabled={status === "submitting"}
              />
            </label>
            <button
              type="submit"
              disabled={status === "submitting"}
              className="h-11 rounded-md px-5 text-sm font-semibold disabled:opacity-60"
              style={{ backgroundColor: "var(--color-forest)", color: "var(--color-cream)" }}
            >
              {status === "submitting" ? "Saving..." : GRADE_ALERT_BUTTON}
            </button>
          </div>
          <NewsletterTurnstile tone="light" compact resetSignal={turnstileReset} />
          {status === "error" && (
            <p role="alert" className="mt-2 text-sm" style={{ color: "var(--color-forest)" }}>
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
