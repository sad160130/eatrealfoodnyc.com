import { cache } from "react"
import { prisma } from "@/lib/db"
import { newsletterSignupEmailOk } from "@/lib/newsletter-email"
import { deliverNewsletterIssue, type NewsletterIssueResult } from "@/lib/newsletter-mail"
import { loadMailingNewsletterEmails } from "@/lib/newsletter-subscribers"
import {
  buildNewsletterIssue,
  currentIssueDate,
  isIssueDate,
  newsletterIssueBlockers,
  newsletterIssueLinks,
  summarizeNewsletterArchive,
  type NewsletterArchiveEntry,
  type NewsletterIssue,
  type NewsletterSourceRow,
} from "@/lib/newsletter-issue"

const ROW_SELECT = {
  name: true,
  slug: true,
  borough: true,
  neighborhood: true,
  inspection_grade: true,
  inspection_date: true,
  latest_inspection_date: true,
  inspection_score: true,
  is_published: true,
  created_at: true,
} as const

export type NewsletterWeeklyResult = {
  dryRun: boolean
  noop: boolean
  issueDate: string
  confirmed: number
  sent: number
  failed: number
  skipped: number
  capped: boolean
  aborted: boolean
  gradeACount: number
  neighborhoodPick: NewsletterIssue["neighborhoodPick"]
  gradeChanges: null
  subject: string
  html: string
  text: string
  issue: NewsletterIssue
}

export async function loadNewsletterRestaurants(): Promise<NewsletterSourceRow[]> {
  return prisma.restaurant.findMany({
    where: {
      is_published: true,
    },
    select: ROW_SELECT,
  })
}

export async function loadConfirmedNewsletterEmails(): Promise<string[]> {
  return loadMailingNewsletterEmails("id")
}

type Env = Record<string, string | undefined>

/** Automated weekly sends stay off unless the owner sets the flag. Dry runs still render. */
export function newsletterWeeklyLiveEnabled(env: Env = process.env): boolean {
  return env.NEWSLETTER_WEEKLY_LIVE === "1"
}

/** Drop unconfirmed-looking junk before a weekly send. Empty means the run stays a no-op. */
export function newsletterWeeklyMailingEmails(emails: string[]): string[] {
  const seen = new Set<string>()
  const kept: string[] = []
  for (const value of emails) {
    const email = value.trim().toLowerCase()
    if (!newsletterSignupEmailOk(email) || seen.has(email)) continue
    seen.add(email)
    kept.push(email)
  }
  return kept
}

async function loadNewsletterIssueUncached(date: string, now = new Date()): Promise<NewsletterIssue | null> {
  if (!isIssueDate(date, now)) return null
  const rows = await loadNewsletterRestaurants()
  return buildNewsletterIssue(rows, date)
}

async function loadNewsletterArchiveUncached(now = new Date()): Promise<NewsletterArchiveEntry[]> {
  const rows = await loadNewsletterRestaurants()
  return summarizeNewsletterArchive(rows, now)
}

/** Metadata and the page render share one load per request. */
export const loadNewsletterIssue = cache(loadNewsletterIssueUncached)
export const loadNewsletterArchive = cache(loadNewsletterArchiveUncached)

/**
 * Build this Thursday's issue and send it to confirmed subscribers.
 * Zero confirmed subscribers is a no-op. Dry runs return the rendered issue
 * and do not send. Never throws for a single recipient failure.
 */
export async function runNewsletterWeekly(options?: {
  now?: Date
  dry?: boolean
  loadRestaurants?: () => Promise<NewsletterSourceRow[]>
  loadConfirmedEmails?: () => Promise<string[]>
  deliver?: (input: { emails: string[]; subject: string; html: string; text: string }) => Promise<NewsletterIssueResult>
  checkLink?: (url: string) => Promise<boolean>
  /** Tests pass true. Production live sends also need NEWSLETTER_WEEKLY_LIVE=1. */
  allowLive?: boolean
}): Promise<NewsletterWeeklyResult> {
  const now = options?.now ?? new Date()
  const dry = options?.dry === true
  const liveAllowed = options?.allowLive === true || newsletterWeeklyLiveEnabled()
  const issueDate = currentIssueDate(now)
  const loadRestaurants = options?.loadRestaurants ?? loadNewsletterRestaurants
  const loadConfirmedEmails = options?.loadConfirmedEmails ?? loadConfirmedNewsletterEmails
  const [rows, loaded] = await Promise.all([loadRestaurants(), loadConfirmedEmails()])
  const emails = newsletterWeeklyMailingEmails(loaded)
  const issue = buildNewsletterIssue(rows, issueDate)
  const base = {
    dryRun: dry,
    issueDate,
    gradeACount: issue.gradeA.length,
    neighborhoodPick: issue.neighborhoodPick,
    gradeChanges: null as null,
    subject: issue.subject,
    html: issue.html,
    text: issue.text,
    issue,
  }

  if (dry) {
    return {
      ...base,
      noop: false,
      confirmed: emails.length,
      sent: 0,
      failed: 0,
      skipped: 0,
      capped: false,
      aborted: false,
    }
  }

  if (emails.length === 0) {
    return {
      ...base,
      noop: true,
      confirmed: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      capped: false,
      aborted: false,
    }
  }

  if (!liveAllowed) {
    console.info(JSON.stringify({ event: "newsletter_weekly_gated", confirmed: emails.length }))
    return {
      ...base,
      noop: true,
      confirmed: emails.length,
      sent: 0,
      failed: 0,
      skipped: emails.length,
      capped: false,
      aborted: false,
    }
  }

  const blockers = newsletterIssueBlockers(issue)
  const checkLink = options?.checkLink ?? linkResponds
  if (blockers.length === 0) {
    for (const url of newsletterIssueLinks(issue)) {
      if (!(await checkLink(url))) blockers.push(`link failed: ${url}`)
    }
  }
  if (blockers.length > 0) {
    console.error(JSON.stringify({ event: "newsletter_weekly_aborted", issueDate, blockers }))
    return {
      ...base,
      noop: false,
      confirmed: emails.length,
      sent: 0,
      failed: 0,
      skipped: emails.length,
      capped: false,
      aborted: true,
    }
  }

  const deliver = options?.deliver ?? ((input: { emails: string[]; subject: string; html: string; text: string }) =>
    deliverNewsletterIssue(input))
  let delivery: NewsletterIssueResult
  try {
    delivery = await deliver({ emails, subject: issue.subject, html: issue.html, text: issue.text })
  } catch {
    console.error(JSON.stringify({ event: "newsletter_weekly_send_failed", confirmed: emails.length }))
    delivery = { sent: 0, failed: emails.length, skipped: 0, capped: false }
  }

  return {
    ...base,
    noop: false,
    confirmed: emails.length,
    sent: delivery.sent,
    failed: delivery.failed,
    skipped: delivery.skipped,
    capped: delivery.capped,
    aborted: false,
  }
}

async function linkResponds(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: "GET", redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(8000) })
    return response.ok
  } catch {
    return false
  }
}
