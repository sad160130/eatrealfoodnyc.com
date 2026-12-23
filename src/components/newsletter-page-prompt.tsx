"use client"

import { useEffect, useId, useState } from "react"
import { usePathname } from "next/navigation"
import NewsletterSignupForm from "@/components/newsletter-signup-form"
import {
  NEWSLETTER_PROMPT_BUTTON,
  NEWSLETTER_PROMPT_DISMISS,
  NEWSLETTER_PROMPT_DISMISSED_KEY,
  NEWSLETTER_PROMPT_HEADLINE,
  NEWSLETTER_PROMPT_SIGNED_UP_KEY,
  NEWSLETTER_PROMPT_SUBHEAD,
  NEWSLETTER_PROMPT_VIEWS_KEY,
  parseNewsletterPromptViews,
  recordNewsletterContentView,
  shouldShowNewsletterPrompt,
} from "@/lib/newsletter-prompt"

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1"
  } catch {
    return false
  }
}

function writeFlag(key: string): void {
  try {
    window.localStorage.setItem(key, "1")
  } catch {
    // Ignore blocked storage. The in-memory dismiss still hides the prompt.
  }
}

export default function NewsletterPagePrompt() {
  const pathname = usePathname() ?? "/"
  const headingId = useId()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let views = parseNewsletterPromptViews(null)
    try {
      views = parseNewsletterPromptViews(window.sessionStorage.getItem(NEWSLETTER_PROMPT_VIEWS_KEY))
    } catch {
      views = parseNewsletterPromptViews(null)
    }
    const next = recordNewsletterContentView(views, pathname)
    try {
      window.sessionStorage.setItem(NEWSLETTER_PROMPT_VIEWS_KEY, JSON.stringify(next))
    } catch {
      // A blocked session store keeps the prompt hidden.
    }
    setVisible(
      shouldShowNewsletterPrompt({
        path: pathname,
        views: next.count,
        dismissed: readFlag(NEWSLETTER_PROMPT_DISMISSED_KEY),
        signedUp: readFlag(NEWSLETTER_PROMPT_SIGNED_UP_KEY),
      })
    )
  }, [pathname])

  function dismiss() {
    writeFlag(NEWSLETTER_PROMPT_DISMISSED_KEY)
    setVisible(false)
  }

  if (!visible) return null

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={headingId}
      className="fixed bottom-4 right-4 z-40 w-[min(24rem,calc(100vw-2rem))] border p-4 shadow-lg"
      style={{
        backgroundColor: "var(--color-cream)",
        borderColor: "var(--hairline-strong)",
        color: "var(--color-forest)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow" style={{ color: "var(--color-jade)" }}>
          NYC DOHMH
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="text-sm underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          {NEWSLETTER_PROMPT_DISMISS}
        </button>
      </div>
      <div className="mt-3">
        <NewsletterSignupForm
          sourcePath={pathname}
          headline={NEWSLETTER_PROMPT_HEADLINE}
          subhead={NEWSLETTER_PROMPT_SUBHEAD}
          buttonLabel={NEWSLETTER_PROMPT_BUTTON}
          compact
          onSuccess={() => setVisible(false)}
        />
      </div>
      <p id={headingId} className="sr-only">
        {NEWSLETTER_PROMPT_HEADLINE}
      </p>
    </aside>
  )
}
