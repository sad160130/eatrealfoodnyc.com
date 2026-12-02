import { prisma } from "@/lib/db"
import { sendNewsletterConfirmation, type ConfirmSendResult } from "@/lib/newsletter-mail"
import { newsletterQuotaRemaining } from "@/lib/newsletter-quota"
import { isNewsletterEmail } from "@/lib/newsletter-token"

/**
 * Unconfirmed rows created before the honeypot deploy (PR #105, merged
 * 2026-11-30 ~15:03 UTC). Confirmation was fire-and-forget then, so these
 * addresses were stored and likely never mailed. Strictly before this instant.
 */
export const NEWSLETTER_RECONFIRM_BACKFILL_BEFORE = "2026-11-30T15:10:00.000Z"

/**
 * Last UTC calendar date (inclusive) that still mails the backfill cohort.
 * The daily cron is 14:00 UTC, so 2026-12-03 and 2026-12-04 both qualify.
 * A later run sends only the 24–48h reminder. No schema change records the
 * send: once the date passes, the cohort ages out of this branch.
 */
export const NEWSLETTER_RECONFIRM_BACKFILL_UNTIL = "2026-12-04"

const HOUR_MS = 60 * 60 * 1000
/** Inclusive lower bound: a signup exactly 24h old is due. */
export const NEWSLETTER_RECONFIRM_REMINDER_MIN_MS = 24 * HOUR_MS
/** Exclusive upper bound: a signup exactly 48h old was due on the previous run. */
export const NEWSLETTER_RECONFIRM_REMINDER_MAX_MS = 48 * HOUR_MS

const BACKFILL_BEFORE_MS = Date.parse(NEWSLETTER_RECONFIRM_BACKFILL_BEFORE)

export type NewsletterReconfirmRow = {
  email: string
  confirmed: boolean
  createdAt: Date
}

export type NewsletterReconfirmCohort = "backfill" | "reminder"

export type NewsletterReconfirmPick = {
  email: string
  cohort: NewsletterReconfirmCohort
  createdAt: Date
}

export type NewsletterReconfirmResult = {
  dryRun: boolean
  backfill: number
  reminder: number
  selected: number
  sent: number
  failed: number
  skipped: number
}

/** True while the run's UTC date is on or before the backfill cutoff. */
export function newsletterReconfirmBackfillOpen(now: Date): boolean {
  return now.toISOString().slice(0, 10) <= NEWSLETTER_RECONFIRM_BACKFILL_UNTIL
}

/**
 * Who should receive a confirmation email on this run.
 * Backfill wins when a row matches both windows, and each email is kept once.
 * The reminder window is age [24h, 48h), so a daily 14:00 UTC run mails each
 * later signup on exactly one day.
 */
export function selectNewsletterReconfirm(rows: NewsletterReconfirmRow[], now: Date): NewsletterReconfirmPick[] {
  const backfillOpen = newsletterReconfirmBackfillOpen(now)
  const nowMs = now.getTime()
  const picks: NewsletterReconfirmPick[] = []
  const seen = new Set<string>()

  for (const row of rows) {
    if (row.confirmed) continue
    const email = row.email.trim().toLowerCase()
    if (!isNewsletterEmail(email) || seen.has(email)) continue
    const createdMs = row.createdAt.getTime()
    if (!Number.isFinite(createdMs)) continue
    const age = nowMs - createdMs
    const backfill = backfillOpen && createdMs < BACKFILL_BEFORE_MS
    const reminder = age >= NEWSLETTER_RECONFIRM_REMINDER_MIN_MS && age < NEWSLETTER_RECONFIRM_REMINDER_MAX_MS
    if (!backfill && !reminder) continue
    seen.add(email)
    picks.push({
      email,
      cohort: backfill ? "backfill" : "reminder",
      createdAt: row.createdAt,
    })
  }

  picks.sort((left, right) => {
    if (left.cohort !== right.cohort) return left.cohort === "backfill" ? -1 : 1
    return left.createdAt.getTime() - right.createdAt.getTime()
  })
  return picks
}

export async function loadUnconfirmedNewsletterSubscribers(): Promise<NewsletterReconfirmRow[]> {
  const rows = await prisma.newsletterSubscriber.findMany({
    where: { confirmed: false },
    select: { email: true, confirmed: true, created_at: true },
    orderBy: { created_at: "asc" },
  })
  return rows.map((row) => ({
    email: row.email,
    confirmed: row.confirmed,
    createdAt: row.created_at,
  }))
}

function counts(picks: NewsletterReconfirmPick[]): { backfill: number; reminder: number } {
  let backfill = 0
  let reminder = 0
  for (const pick of picks) {
    if (pick.cohort === "backfill") backfill += 1
    else reminder += 1
  }
  return { backfill, reminder }
}

/**
 * Mail a fresh 7-day confirmation to the backfill cohort and the one-day reminder window.
 * Dry runs return counts and do not send. Live sends go through `sendNewsletterConfirmation`,
 * which applies the shared Resend daily quota. Never throws for one recipient.
 */
export async function runNewsletterReconfirm(options?: {
  now?: Date
  dry?: boolean
  load?: () => Promise<NewsletterReconfirmRow[]>
  send?: (email: string) => Promise<ConfirmSendResult>
}): Promise<NewsletterReconfirmResult> {
  const now = options?.now ?? new Date()
  const dry = options?.dry === true
  const load = options?.load ?? loadUnconfirmedNewsletterSubscribers
  const send = options?.send ?? sendNewsletterConfirmation
  const picks = selectNewsletterReconfirm(await load(), now)
  const { backfill, reminder } = counts(picks)
  const base = {
    dryRun: dry,
    backfill,
    reminder,
    selected: picks.length,
  }

  if (dry) {
    return { ...base, sent: 0, failed: 0, skipped: 0 }
  }

  let sent = 0
  let failed = 0
  let skipped = 0
  for (const pick of picks) {
    if (newsletterQuotaRemaining(now) < 1) {
      skipped += 1
      continue
    }
    try {
      const result = await send(pick.email)
      if (result === "sent") sent += 1
      else if (result === "failed") failed += 1
      else skipped += 1
    } catch {
      failed += 1
    }
  }

  return { ...base, sent, failed, skipped }
}
