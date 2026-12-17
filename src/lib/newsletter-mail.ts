import { GENERAL_CONTACT_EMAIL } from "@/config/contact"
import { getCanonicalUrl } from "@/config/seo"
import { loadMailingNewsletterEmails } from "@/lib/newsletter-subscribers"
import {
  NEWSLETTER_BATCH_LIMIT,
  NEWSLETTER_DAILY_LIMIT,
  noteNewsletterQuotaUsed,
  releaseNewsletterSendQuota,
  takeNewsletterSendQuota,
} from "@/lib/newsletter-quota"
import { currentIssueDate } from "@/lib/newsletter-issue"
import {
  isNewsletterEmail,
  signNewsletterToken,
  type NewsletterPurpose,
} from "@/lib/newsletter-token"

const FROM = `Eat Real Food NYC <${GENERAL_CONTACT_EMAIL}>`
const CONFIRM_SUBJECT = "Confirm your Grade A Eats This Week email"
const WELCOME_SUBJECT = "You're subscribed to Weekly NYC Grade A Picks"
const CONFIRM_TIMEOUT_MS = 8_000
const ISSUE_TIMEOUT_MS = 15_000
/** At most 4 Resend calls per second. */
export const NEWSLETTER_SEND_GAP_MS = 250
/** One retry after a 429 that is not the daily quota. */
export const NEWSLETTER_RATE_LIMIT_WAIT_MS = 1_000

export type ConfirmSendResult = "sent" | "skipped" | "failed" | "rate_limited"

export type ResendPost = {
  status: number | null
  dailyUsed: number | null
  dailyExceeded: boolean
  errorName?: string | null
  errorMessage?: string | null
}

/** Pull the Resend error name and message. Never returns the request or the API key. */
export function readResendError(payload: unknown): { errorName: string | null; errorMessage: string | null } {
  if (!payload || typeof payload !== "object") return { errorName: null, errorMessage: null }
  const record = payload as { name?: unknown; message?: unknown }
  const errorName = typeof record.name === "string" ? record.name.trim().slice(0, 80) : null
  const message = typeof record.message === "string" ? record.message.replace(/\s+/g, " ").trim().slice(0, 300) : null
  return {
    errorName: errorName || null,
    errorMessage: message || null,
  }
}

export type NewsletterIssueResult = {
  sent: number
  skipped: number
  failed: number
  capped: boolean
}

export type NewsletterBatchPoster = (
  path: "/emails" | "/emails/batch",
  body: unknown
) => Promise<ResendPost>

export function newsletterLink(
  path: "/newsletter/confirm" | "/newsletter/unsubscribe" | "/api/newsletter/unsubscribe",
  token: string
): string {
  const url = new URL(getCanonicalUrl(path))
  url.searchParams.set("token", token)
  return url.toString()
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
}

function listUnsubscribeHeader(url: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  }
}

export function confirmationContent(confirmUrl: string, unsubscribeUrl: string): { html: string; text: string } {
  const confirmHref = escapeAttr(confirmUrl)
  const unsubscribeHref = escapeAttr(unsubscribeUrl)
  const text = [
    "Confirm your email for Grade A Eats This Week, the weekly note from Eat Real Food NYC.",
    "",
    "This link expires in 7 days:",
    confirmUrl,
    "",
    "You will receive the weekly email after you confirm. If you did not sign up, you can ignore this message.",
    "",
    "Unsubscribe:",
    unsubscribeUrl,
    "",
    "Eat Real Food NYC",
    getCanonicalUrl("/"),
  ].join("\n")
  const html = [
    `<div style="margin:0;padding:24px;background:#F8F6F1;color:#1B3A2D;font-family:Georgia,serif;">`,
    `<p style="margin:0 0 12px;font-size:22px;font-weight:bold;">Confirm your email</p>`,
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Grade A Eats This Week is one email a week from Eat Real Food NYC. This link expires in 7 days.</p>`,
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;"><a href="${confirmHref}" style="color:#2D6A4F;">Confirm your email</a></p>`,
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;">You will receive the weekly email after you confirm. If you did not sign up, you can ignore this message.</p>`,
    `<p style="margin:24px 0 0;font-size:14px;line-height:1.5;"><a href="${unsubscribeHref}" style="color:#2D6A4F;">Unsubscribe</a></p>`,
    `</div>`,
  ].join("")
  return { html, text }
}

export function welcomeContent(issueUrl: string, unsubscribeUrl: string): { html: string; text: string } {
  const issueHref = escapeAttr(issueUrl)
  const unsubscribeHref = escapeAttr(unsubscribeUrl)
  const text = [
    "You're subscribed to Weekly NYC Grade A Picks from Eat Real Food NYC.",
    "",
    "This week's issue:",
    issueUrl,
    "",
    "Unsubscribe:",
    unsubscribeUrl,
    "",
    "Eat Real Food NYC",
    getCanonicalUrl("/"),
  ].join("\n")
  const html = [
    `<div style="margin:0;padding:24px;background:#F8F6F1;color:#1B3A2D;font-family:Georgia,serif;">`,
    `<p style="margin:0 0 12px;font-size:22px;font-weight:bold;">You're subscribed</p>`,
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;">Weekly NYC Grade A Picks is one email a week from Eat Real Food NYC.</p>`,
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;"><a href="${issueHref}" style="color:#2D6A4F;">This week's issue</a></p>`,
    `<p style="margin:24px 0 0;font-size:14px;line-height:1.5;"><a href="${unsubscribeHref}" style="color:#2D6A4F;">Unsubscribe</a></p>`,
    `</div>`,
  ].join("")
  return { html, text }
}

export function latestNewsletterIssuePath(now = new Date()): string {
  return `/newsletter/issues/${currentIssueDate(now)}`
}

function appendUnsubscribe(html: string, text: string, unsubscribeUrl: string): { html: string; text: string } {
  const href = escapeAttr(unsubscribeUrl)
  return {
    html: `${html}<p style="margin:24px 0 0;font-family:Georgia,serif;font-size:14px;line-height:1.5;"><a href="${href}" style="color:#2D6A4F;">Unsubscribe</a> from Grade A Eats This Week.</p>`,
    text: `${text}\n\nUnsubscribe from Grade A Eats This Week:\n${unsubscribeUrl}\n`,
  }
}

function applyResendQuota(result: ResendPost): void {
  if (result.dailyExceeded) noteNewsletterQuotaUsed(NEWSLETTER_DAILY_LIMIT)
  else if (result.dailyUsed !== null) noteNewsletterQuotaUsed(result.dailyUsed)
}

async function readResponseJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

async function postResend(path: "/emails" | "/emails/batch", body: unknown, timeoutMs: number): Promise<ResendPost> {
  const key = process.env.RESEND_API_KEY
  if (!key) return { status: null, dailyUsed: null, dailyExceeded: false, errorName: "missing_api_key", errorMessage: null }
  try {
    const response = await fetch(`https://api.resend.com${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    })
    const dailyHeader = Number(response.headers.get("x-resend-daily-quota"))
    const payload = response.ok ? null : await readResponseJson(response)
    const error = response.ok ? { errorName: null, errorMessage: null } : readResendError(payload)
    return {
      status: response.status,
      dailyUsed: Number.isFinite(dailyHeader) ? dailyHeader : null,
      dailyExceeded: response.status === 429 && error.errorName === "daily_quota_exceeded",
      errorName: error.errorName,
      errorMessage: error.errorMessage,
    }
  } catch (error) {
    return {
      status: null,
      dailyUsed: null,
      dailyExceeded: false,
      errorName: error instanceof Error ? error.name.slice(0, 80) : "Error",
      errorMessage: null,
    }
  }
}

function tokenFor(email: string, purpose: NewsletterPurpose): string | null {
  return signNewsletterToken({ email, purpose })
}

/**
 * Send the confirmation message. Never throws.
 * Skips the network call when the token, the API key, or the daily quota is unavailable.
 */
export async function sendNewsletterConfirmation(email: string): Promise<ConfirmSendResult> {
  const confirm = tokenFor(email, "confirm")
  const unsubscribe = tokenFor(email, "unsubscribe")
  if (!confirm || !unsubscribe) {
    console.error("newsletter confirm email skipped: token unavailable")
    return "skipped"
  }
  if (!process.env.RESEND_API_KEY) {
    console.error("newsletter confirm email skipped: sender unavailable")
    return "skipped"
  }
  const granted = takeNewsletterSendQuota(1)
  if (granted < 1) {
    console.error("newsletter confirm email skipped: daily limit")
    return "skipped"
  }
  const confirmUrl = newsletterLink("/newsletter/confirm", confirm)
  const unsubscribeUrl = newsletterLink("/newsletter/unsubscribe", unsubscribe)
  const oneClickUrl = newsletterLink("/api/newsletter/unsubscribe", unsubscribe)
  const content = confirmationContent(confirmUrl, unsubscribeUrl)
  const posted = await postResend(
    "/emails",
    {
      from: FROM,
      to: [email],
      subject: CONFIRM_SUBJECT,
      html: content.html,
      text: content.text,
      reply_to: GENERAL_CONTACT_EMAIL,
      headers: listUnsubscribeHeader(oneClickUrl),
    },
    CONFIRM_TIMEOUT_MS
  )
  if (posted.status !== null && posted.status >= 200 && posted.status < 300) {
    applyResendQuota(posted)
    return "sent"
  }
  releaseNewsletterSendQuota(1)
  applyResendQuota(posted)
  console.error(JSON.stringify({
    event: "newsletter_confirm_email_failed",
    status: posted.status,
    errorName: posted.errorName ?? null,
    errorMessage: posted.errorMessage ?? null,
  }))
  if (posted.status === 429 && !posted.dailyExceeded) return "rate_limited"
  return "failed"
}

/**
 * Welcome mail for a new confirmed signup. Does not ask the reader to confirm.
 * Never throws.
 */
export async function sendNewsletterWelcome(email: string, now = new Date()): Promise<ConfirmSendResult> {
  const unsubscribe = tokenFor(email, "unsubscribe")
  if (!unsubscribe) {
    console.error("newsletter welcome email skipped: token unavailable")
    return "skipped"
  }
  if (!process.env.RESEND_API_KEY) {
    console.error("newsletter welcome email skipped: sender unavailable")
    return "skipped"
  }
  const granted = takeNewsletterSendQuota(1)
  if (granted < 1) {
    console.error("newsletter welcome email skipped: daily limit")
    return "skipped"
  }
  const issueUrl = getCanonicalUrl(latestNewsletterIssuePath(now))
  const unsubscribeUrl = newsletterLink("/newsletter/unsubscribe", unsubscribe)
  const oneClickUrl = newsletterLink("/api/newsletter/unsubscribe", unsubscribe)
  const content = welcomeContent(issueUrl, unsubscribeUrl)
  const posted = await postResend(
    "/emails",
    {
      from: FROM,
      to: [email],
      subject: WELCOME_SUBJECT,
      html: content.html,
      text: content.text,
      reply_to: GENERAL_CONTACT_EMAIL,
      headers: listUnsubscribeHeader(oneClickUrl),
    },
    CONFIRM_TIMEOUT_MS
  )
  if (posted.status !== null && posted.status >= 200 && posted.status < 300) {
    applyResendQuota(posted)
    return "sent"
  }
  releaseNewsletterSendQuota(1)
  applyResendQuota(posted)
  console.error(JSON.stringify({
    event: "newsletter_welcome_email_failed",
    status: posted.status,
    errorName: posted.errorName ?? null,
    errorMessage: posted.errorMessage ?? null,
  }))
  if (posted.status === 429 && !posted.dailyExceeded) return "rate_limited"
  return "failed"
}

function issueMessage(email: string, subject: string, html: string, text: string): Record<string, unknown> | null {
  const token = tokenFor(email, "unsubscribe")
  if (!token) return null
  const pageUrl = newsletterLink("/newsletter/unsubscribe", token)
  const oneClickUrl = newsletterLink("/api/newsletter/unsubscribe", token)
  const wrapped = appendUnsubscribe(html, text, pageUrl)
  return {
    from: FROM,
    to: [email],
    subject,
    html: wrapped.html,
    text: wrapped.text,
    reply_to: GENERAL_CONTACT_EMAIL,
    headers: listUnsubscribeHeader(oneClickUrl),
  }
}

function accepted(status: number | null): boolean {
  return status !== null && status >= 200 && status < 300
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function postIssueOnce(
  batch: Array<Record<string, unknown>>,
  post: NewsletterBatchPoster
): Promise<ResendPost> {
  try {
    const posted = await post("/emails/batch", batch)
    applyResendQuota(posted)
    return posted
  } catch {
    return { status: null, dailyUsed: null, dailyExceeded: false }
  }
}

async function postIssueBatch(
  batch: Array<Record<string, unknown>>,
  post: NewsletterBatchPoster
): Promise<{ sent: number; failed: number }> {
  let posted = await postIssueOnce(batch, post)
  if (accepted(posted.status)) return { sent: batch.length, failed: 0 }

  // One recipient at a time can hit Resend's 10 requests per second cap.
  if (posted.status === 429 && !posted.dailyExceeded && batch.length === 1) {
    await pause(NEWSLETTER_RATE_LIMIT_WAIT_MS)
    posted = await postIssueOnce(batch, post)
    if (accepted(posted.status)) return { sent: 1, failed: 0 }
  }

  const splittable = (posted.status === 400 || posted.status === 422) && batch.length > 1
  if (!splittable) {
    releaseNewsletterSendQuota(batch.length)
    console.error(JSON.stringify({
      event: "newsletter_weekly_batch_failed",
      attempted: batch.length,
      status: posted.status,
      errorName: posted.errorName ?? null,
      errorMessage: posted.errorMessage ?? null,
    }))
    return { sent: 0, failed: batch.length }
  }

  let sent = 0
  let failed = 0
  let paced = false
  for (const one of batch) {
    if (paced) await pause(NEWSLETTER_SEND_GAP_MS)
    paced = true
    const single = await postIssueBatch([one], post)
    sent += single.sent
    failed += single.failed
  }
  return { sent, failed }
}

/**
 * Send one issue to the given addresses.
 * Uses Resend's batch endpoint, at most 100 emails per request and per UTC day
 * on this server instance, shared with confirmation sends.
 * A rejected batch is retried one address at a time so one bad recipient does
 * not drop the rest. Network and 5xx failures are not retried. Never throws.
 * Each message gets its own unsubscribe link and one-click List-Unsubscribe header.
 */
export async function deliverNewsletterIssue(input: {
  emails: string[]
  subject: string
  html: string
  text: string
  post?: NewsletterBatchPoster
}): Promise<NewsletterIssueResult> {
  const subject = input.subject.trim()
  const html = input.html.trim()
  const text = input.text.trim()
  const empty = { sent: 0, skipped: 0, failed: 0, capped: false }
  if (!subject || (!html && !text)) return empty

  const seen = new Set<string>()
  const eligible: string[] = []
  let skipped = 0
  for (const raw of input.emails) {
    const email = raw.trim().toLowerCase()
    if (!isNewsletterEmail(email) || seen.has(email)) {
      skipped += 1
      continue
    }
    seen.add(email)
    eligible.push(email)
  }
  if (eligible.length === 0) return { ...empty, skipped }

  const post = input.post
  if (!post && !process.env.RESEND_API_KEY) {
    console.error(JSON.stringify({ event: "newsletter_weekly", message: "sender unavailable", skipped: input.emails.length }))
    return { sent: 0, skipped: input.emails.length, failed: 0, capped: false }
  }

  const granted = takeNewsletterSendQuota(eligible.length)
  const capped = granted < eligible.length
  if (granted === 0) {
    console.error(JSON.stringify({ event: "newsletter_weekly", message: "daily limit", skipped: input.emails.length }))
    return { sent: 0, skipped: input.emails.length, failed: 0, capped: true }
  }

  const batch: Array<Record<string, unknown>> = []
  for (const email of eligible.slice(0, granted)) {
    const message = issueMessage(email, subject, html, text)
    if (!message) {
      skipped += 1
      continue
    }
    batch.push(message)
  }
  if (batch.length < granted) releaseNewsletterSendQuota(granted - batch.length)
  if (batch.length === 0) {
    console.error(JSON.stringify({ event: "newsletter_weekly", message: "token unavailable" }))
    return { sent: 0, skipped: skipped + (eligible.length - granted), failed: 0, capped }
  }

  const poster: NewsletterBatchPoster = post ?? ((path, body) => postResend(path, body, ISSUE_TIMEOUT_MS))
  let sent = 0
  let failed = 0
  try {
    for (let index = 0; index < batch.length; index += NEWSLETTER_BATCH_LIMIT) {
      const chunk = batch.slice(index, index + NEWSLETTER_BATCH_LIMIT)
      const outcome = await postIssueBatch(chunk, poster)
      sent += outcome.sent
      failed += outcome.failed
    }
  } catch {
    console.error(JSON.stringify({ event: "newsletter_weekly_batch_failed", attempted: batch.length, status: null }))
    const remaining = batch.length - sent - failed
    if (remaining > 0) {
      releaseNewsletterSendQuota(remaining)
      failed += remaining
    }
  }

  skipped += eligible.length - granted
  return { sent, skipped, failed, capped }
}

/** Send the issue to every confirmed subscriber. Never throws. */
export async function sendNewsletterIssue(subject: string, html: string, text: string): Promise<NewsletterIssueResult> {
  try {
    const emails = await loadMailingNewsletterEmails("created_at")
    return deliverNewsletterIssue({
      emails,
      subject,
      html,
      text,
    })
  } catch {
    console.error(JSON.stringify({ event: "newsletter_weekly", message: "subscriber lookup failed" }))
    return { sent: 0, skipped: 0, failed: 0, capped: false }
  }
}
