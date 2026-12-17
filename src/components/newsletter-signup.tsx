import type { ReactNode } from "react"
import NewsletterSamplePreview from "@/components/newsletter-sample-preview"
import NewsletterSignupForm from "@/components/newsletter-signup-form"
import { newsletterSignupShowsPreview } from "@/lib/newsletter-signup"
import type { WeeklyPicksPlacement } from "@/lib/weekly-grade-a-picks"

export default function NewsletterSignup({
  tone = "light",
  sourcePath,
  headline = "Grade A Eats This Week",
  subhead,
  buttonLabel = "Sign up",
  trustLine,
  compact = false,
  placement,
}: {
  tone?: "light" | "dark"
  sourcePath?: string
  headline?: string
  subhead?: ReactNode
  buttonLabel?: string
  trustLine?: string
  compact?: boolean
  placement?: WeeklyPicksPlacement
}) {
  const form = (
    <NewsletterSignupForm
      tone={tone}
      sourcePath={sourcePath}
      headline={headline}
      subhead={subhead}
      buttonLabel={buttonLabel}
      trustLine={trustLine}
      compact={compact}
      placement={placement}
    />
  )
  if (!newsletterSignupShowsPreview({ tone, sourcePath, compact, trustLine })) return form
  return (
    <div className="flex max-w-5xl flex-col gap-10 lg:flex-row lg:items-start">
      {form}
      <NewsletterSamplePreview />
    </div>
  )
}
