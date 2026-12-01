/**
 * Homepage newsletter pitch. Counts and the inspection date come from the
 * same published-listing snapshot the rest of the homepage already renders.
 * A missing date is omitted. A zero Grade A count does not claim one exists.
 *
 * The Thursday email is the seven-day slice: published restaurants whose
 * current NYC DOHMH grade is A and whose inspection date falls in the seven
 * days ending that Thursday, plus the neighborhood with the most of them.
 */
export const HOME_NEWSLETTER_HEADLINE = "This week's Grade A list"

export const HOME_NEWSLETTER_BUTTON = "Get the weekly Grade A list"

export const HOME_NEWSLETTER_TRUST =
  "Free. One email a week, after you confirm. Unsubscribe anytime."

const WEEKLY_FROM_COUNT =
  "Thursday's email lists those with an inspection date in the last seven days, and the neighborhood with the most."

const WEEKLY_FULL =
  "Thursday's email lists published restaurants with a current NYC DOHMH Grade A inspected in the last seven days, and the neighborhood with the most."

export interface HomeNewsletterCopyInput {
  gradeA: number
  /** Long date from the directory snapshot, or null when no inspection date is on file. */
  latestInspectionLabel: string | null
}

export interface HomeNewsletterCopy {
  headline: string
  subhead: string
  buttonLabel: string
  trustLine: string
}

function count(value: number): string {
  return value.toLocaleString("en-US")
}

export function homeNewsletterCopy(input: HomeNewsletterCopyInput): HomeNewsletterCopy {
  const date = input.latestInspectionLabel
    ? `The newest inspection date on a published listing is ${input.latestInspectionLabel}.`
    : ""
  const subhead =
    input.gradeA > 0
      ? [`${count(input.gradeA)} published listings hold a NYC DOHMH Grade A.`, date, WEEKLY_FROM_COUNT]
      : [date, WEEKLY_FULL]

  return {
    headline: HOME_NEWSLETTER_HEADLINE,
    subhead: subhead.filter(Boolean).join(" "),
    buttonLabel: HOME_NEWSLETTER_BUTTON,
    trustLine: HOME_NEWSLETTER_TRUST,
  }
}
