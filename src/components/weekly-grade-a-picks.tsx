import NewsletterSignup from "@/components/newsletter-signup"
import {
  WEEKLY_PICKS_BUTTON,
  WEEKLY_PICKS_HEADLINE,
  WEEKLY_PICKS_LINE,
  weeklyPicksExcluded,
  withWeeklyPicksSource,
  type WeeklyPicksPlacement,
} from "@/lib/weekly-grade-a-picks"

export default function WeeklyGradeAPicks({
  placement,
  sourcePath,
  slug,
  framed = true,
}: {
  placement: WeeklyPicksPlacement
  sourcePath: string
  slug?: string
  framed?: boolean
}) {
  if (weeklyPicksExcluded(slug)) return null
  const form = (
    <NewsletterSignup
      sourcePath={withWeeklyPicksSource(sourcePath, placement)}
      headline={WEEKLY_PICKS_HEADLINE}
      subhead={WEEKLY_PICKS_LINE}
      buttonLabel={WEEKLY_PICKS_BUTTON}
      placement={placement}
    />
  )
  if (!framed) return form
  return (
    <section className="border-t px-6 py-16" style={{ borderTopColor: "var(--hairline)", backgroundColor: "var(--color-cream)" }}>
      <div className="mx-auto max-w-7xl">{form}</div>
    </section>
  )
}
