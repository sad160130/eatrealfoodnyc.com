import { isCtrTestPath } from "@/lib/page-freshness"

export const NEWSLETTER_PROMPT_VIEWS_KEY = "erfn_nl_page_views"
export const NEWSLETTER_PROMPT_DISMISSED_KEY = "erfn_nl_prompt_dismissed"
export const NEWSLETTER_PROMPT_SIGNED_UP_KEY = "erfn_nl_captured"
export const NEWSLETTER_PROMPT_MIN_VIEWS = 2

export const NEWSLETTER_PROMPT_HEADLINE = "Weekly Newly Graded A in NYC"
export const NEWSLETTER_PROMPT_SUBHEAD =
  "Official NYC DOHMH inspection updates by neighborhood. One email a week. Unsubscribe anytime."
export const NEWSLETTER_PROMPT_BUTTON = "Get the weekly update"
export const NEWSLETTER_PROMPT_DISMISS = "Not now"

export type NewsletterPromptViews = {
  count: number
  lastPath: string
}

const RESTAURANT_PATH = /^\/restaurants\/[^/]+$/
const GUIDE_PATH = /^\/guides\/[^/]+$/

/** Restaurant listings and guide articles. The guides index is not a guide page. */
export function isNewsletterContentPath(path: string): boolean {
  return RESTAURANT_PATH.test(path) || GUIDE_PATH.test(path)
}

/**
 * The prompt may render on a content path that is not in the CTR freeze.
 * Frozen pages still count as views. They never receive the prompt.
 */
export function newsletterPromptAllowedOnPath(path: string): boolean {
  if (!isNewsletterContentPath(path)) return false
  if (isCtrTestPath(path)) return false
  return true
}

export function parseNewsletterPromptViews(raw: string | null): NewsletterPromptViews {
  if (!raw) return { count: 0, lastPath: "" }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return { count: 0, lastPath: "" }
    const record = parsed as { count?: unknown; lastPath?: unknown }
    const count = typeof record.count === "number" && Number.isInteger(record.count) && record.count >= 0 ? record.count : 0
    const lastPath = typeof record.lastPath === "string" ? record.lastPath : ""
    return { count, lastPath }
  } catch {
    return { count: 0, lastPath: "" }
  }
}

/**
 * Count a restaurant or guide page once per consecutive path. A remount of
 * the same path does not add a second view.
 */
export function recordNewsletterContentView(
  previous: NewsletterPromptViews,
  path: string
): NewsletterPromptViews {
  if (!isNewsletterContentPath(path)) return previous
  if (previous.lastPath === path) return previous
  return { count: previous.count + 1, lastPath: path }
}

export function shouldShowNewsletterPrompt(input: {
  path: string
  views: number
  dismissed: boolean
  signedUp: boolean
}): boolean {
  if (input.dismissed || input.signedUp) return false
  if (input.views < NEWSLETTER_PROMPT_MIN_VIEWS) return false
  return newsletterPromptAllowedOnPath(input.path)
}

export function newsletterPromptCopyHasDash(value: string): boolean {
  return value.includes("\u2014") || value.includes("\u2013")
}
