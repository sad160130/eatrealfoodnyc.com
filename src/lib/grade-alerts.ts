import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { newsletterDomainHasMx, newsletterGmailDotBomb, newsletterRoleLocal } from "@/lib/newsletter-mx"
import { allowNewsletterSignup } from "@/lib/newsletter-rate-limit"
import { inspectNewsletterTrap, normalizeNewsletterSource, type NewsletterTrapDetail } from "@/lib/newsletter-trap"
import { isNewsletterEmail } from "@/lib/newsletter-token"
import {
  newsletterTurnstileMode,
  verifyNewsletterTurnstile,
  type NewsletterTurnstileMode,
  type NewsletterTurnstileResult,
} from "@/lib/newsletter-turnstile"
import { WEEKLY_PICKS_EXCLUDED_SLUGS, weeklyPicksExcluded } from "@/lib/weekly-grade-a-picks"
import {
  GRADE_ALERT_UNAVAILABLE,
  GRADE_ALERT_HONEYPOT_FIELD,
} from "@/lib/grade-alert-copy"

export const GRADE_ALERT_EVENT = "grade_change_alert_outcome" as const

export {
  GRADE_ALERT_ANALYTICS_EVENT,
  GRADE_ALERT_BUTTON,
  GRADE_ALERT_HEADLINE,
  GRADE_ALERT_HONEYPOT_FIELD,
  GRADE_ALERT_LINE,
  GRADE_ALERT_SUCCESS,
  GRADE_ALERT_UNAVAILABLE,
  gradeAlertGradeCode,
} from "@/lib/grade-alert-copy"

const SAVE_ERROR = "We couldn't save that signup. Please try again."
const EMAIL_ERROR = "Enter a valid email address."
const WAIT_ERROR = "Please wait a moment and try the form again."
const REFRESH_ERROR = "That signup could not be saved. Refresh the page and try again."
const RATE_ERROR = "Too many signups from this network. Try again in a few minutes."
const TURNSTILE_ERROR = "Please complete the verification and try again."

/**
 * The nine CTR restaurant listings. The two guide slugs in
 * WEEKLY_PICKS_EXCLUDED_SLUGS are not restaurant pages.
 */
const GRADE_ALERT_GUIDE_SLUGS = new Set(["nyc-health-grades-explained", "healthy-breakfast-nyc"])

export const GRADE_ALERT_CTR_RESTAURANT_SLUGS = WEEKLY_PICKS_EXCLUDED_SLUGS.filter(
  (slug) => !GRADE_ALERT_GUIDE_SLUGS.has(slug)
)

const GRADE_CODES = new Set(["A", "B", "C", "P", "Z", "N", "pending"])
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const TRAP_DETAILS = new Set<string>(["empty", "malformed", "future", "stale"])

export const GRADE_ALERT_OUTCOMES = [
  "created",
  "duplicate",
  "honeypot",
  "too_fast",
  "invalid_trap",
  "invalid_email",
  "invalid_restaurant",
  "rate_limited",
  "turnstile_failed",
  "unavailable",
  "insert_failed",
  "action_failed",
] as const

export type GradeAlertOutcome = (typeof GRADE_ALERT_OUTCOMES)[number]

export type GradeAlertDelivery = "created" | "duplicate"

/**
 * `delivery` is present only when a row was stored or was already stored.
 * A honeypot hit stays successful with no `delivery`, so the browser still
 * looks successful and analytics does not count it.
 */
export type GradeAlertResult =
  | { ok: true; status: "saved"; delivery?: GradeAlertDelivery }
  | { ok: false; error: string }

export type GradeAlertFields = {
  email: string
  restaurantSlug: string
  restaurantCamis: string
  gradeAtSignup: string
  sourcePath: string
  honeypot: string
  startedAt: string
  turnstileToken: string
}

export type GradeAlertRow = {
  email: string
  restaurantSlug: string
  restaurantCamis: string | null
  sourcePath: string
  gradeAtSignup: string | null
}

export type GradeAlertWrite = (row: GradeAlertRow) => Promise<"created" | "duplicate">

export type GradeAlertPublic = {
  result: GradeAlertResult
  outcome: GradeAlertOutcome
  source: string | null
  restaurantSlug: string | null
  detail: NewsletterTrapDetail | null
}

type GradeAlertDeps = {
  now?: number
  turnstileMode?: NewsletterTurnstileMode
  verifyTurnstile?: (input: { token: string; remoteIp: string }) => Promise<NewsletterTurnstileResult>
  domainHasMx?: (domain: string) => Promise<boolean>
  allowSignup?: (key: string) => boolean
  write?: GradeAlertWrite
}

export function gradeAlertFormVisible(slug: string | null | undefined): boolean {
  return !weeklyPicksExcluded(slug)
}

export function isGradeAlertSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= 160 && SLUG_PATTERN.test(slug)
}

export function cleanGradeAlertCamis(value: string): string | null {
  const camis = value.trim()
  if (!/^\d{5,12}$/.test(camis)) return null
  return camis
}

export function cleanGradeAtSignup(value: string): string | null {
  const grade = value.trim()
  if (!GRADE_CODES.has(grade)) return null
  return grade
}

export function gradeAlertResult(outcome: GradeAlertOutcome): GradeAlertResult {
  switch (outcome) {
    case "honeypot":
      return { ok: true, status: "saved" }
    case "created":
      return { ok: true, status: "saved", delivery: "created" }
    case "duplicate":
      return { ok: true, status: "saved", delivery: "duplicate" }
    case "too_fast":
      return { ok: false, error: WAIT_ERROR }
    case "invalid_trap":
    case "invalid_restaurant":
      return { ok: false, error: REFRESH_ERROR }
    case "invalid_email":
      return { ok: false, error: EMAIL_ERROR }
    case "rate_limited":
      return { ok: false, error: RATE_ERROR }
    case "turnstile_failed":
      return { ok: false, error: TURNSTILE_ERROR }
    case "unavailable":
      return { ok: false, error: GRADE_ALERT_UNAVAILABLE }
    case "insert_failed":
    case "action_failed":
      return { ok: false, error: SAVE_ERROR }
  }
}

export function gradeAlertLog(decision: GradeAlertPublic): {
  event: typeof GRADE_ALERT_EVENT
  outcome: GradeAlertOutcome
  source: string | null
  restaurant_slug: string | null
  detail: NewsletterTrapDetail | null
} {
  const source = decision.source && !decision.source.includes("@") ? decision.source : null
  const slug = decision.restaurantSlug && isGradeAlertSlug(decision.restaurantSlug) ? decision.restaurantSlug : null
  const detail = decision.detail && TRAP_DETAILS.has(decision.detail) ? decision.detail : null
  return {
    event: GRADE_ALERT_EVENT,
    outcome: decision.outcome,
    source,
    restaurant_slug: slug,
    detail,
  }
}

/**
 * Missing grade_change_alerts table. Matches the user_submissions check:
 * Postgres 42P01, a "does not exist" message naming this table, or Prisma P2021.
 */
export function isMissingGradeAlertsTable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  if (message.includes("42P01") || (/grade_change_alerts/i.test(message) && /does not exist/i.test(message))) {
    return true
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
    return true
  }
  return false
}

function decision(
  outcome: GradeAlertOutcome,
  source: string | null,
  restaurantSlug: string | null,
  detail: NewsletterTrapDetail | null = null
): GradeAlertPublic {
  return { result: gradeAlertResult(outcome), outcome, source, restaurantSlug, detail }
}

export async function runGradeAlert(
  fields: GradeAlertFields,
  remoteIp: string,
  deps: GradeAlertDeps = {}
): Promise<GradeAlertPublic> {
  const email = fields.email.trim().toLowerCase()
  const slug = fields.restaurantSlug.trim().toLowerCase()
  const source = normalizeNewsletterSource(fields.sourcePath)
  const expectedSource = isGradeAlertSlug(slug) ? `/restaurants/${slug}` : null
  const loggedSlug = isGradeAlertSlug(slug) ? slug : null
  const loggedSource = source && expectedSource && source === expectedSource ? source : null
  const trap = inspectNewsletterTrap({
    honeypot: fields.honeypot,
    startedAt: fields.startedAt,
    now: deps.now,
  })

  if (!trap.ok && trap.reason === "honeypot") return decision("honeypot", loggedSource, loggedSlug)
  if (!isNewsletterEmail(email)) return decision("invalid_email", loggedSource, loggedSlug)
  if (newsletterRoleLocal(email) || newsletterGmailDotBomb(email)) return decision("invalid_email", loggedSource, loggedSlug)
  if (!trap.ok) {
    return decision(
      trap.reason === "too_fast" ? "too_fast" : "invalid_trap",
      loggedSource,
      loggedSlug,
      trap.reason === "invalid" ? trap.detail : null
    )
  }
  if (!expectedSource || source !== expectedSource) return decision("invalid_restaurant", loggedSource, loggedSlug)

  const mode = deps.turnstileMode ?? newsletterTurnstileMode()
  const verify = deps.verifyTurnstile ?? verifyNewsletterTurnstile
  const turnstile = await verify({ token: fields.turnstileToken, remoteIp })
  if (mode.mode === "enforced" && turnstile !== "passed") return decision("turnstile_failed", loggedSource, loggedSlug)
  if (mode.mode !== "enforced" && trap.detail === "empty") return decision("invalid_trap", loggedSource, loggedSlug, "empty")

  const domain = email.split("@")[1] ?? ""
  const domainHasMx = deps.domainHasMx ?? newsletterDomainHasMx
  if (!(await domainHasMx(domain))) return decision("invalid_email", loggedSource, loggedSlug)

  const allow = deps.allowSignup ?? allowNewsletterSignup
  const ip = remoteIp.trim() || "unknown"
  if (!allow(`grade-alert:${ip}`)) return decision("rate_limited", loggedSource, loggedSlug, trap.detail)

  const row: GradeAlertRow = {
    email,
    restaurantSlug: slug,
    restaurantCamis: cleanGradeAlertCamis(fields.restaurantCamis),
    sourcePath: expectedSource,
    gradeAtSignup: cleanGradeAtSignup(fields.gradeAtSignup),
  }
  const inserted = await insertGradeChangeAlert(row, deps.write)
  if (inserted === "unavailable") return decision("unavailable", loggedSource, loggedSlug, trap.detail)
  if (inserted === "failed") return decision("insert_failed", loggedSource, loggedSlug, trap.detail)
  return decision(inserted, loggedSource, loggedSlug, trap.detail)
}

export async function insertGradeChangeAlert(
  row: GradeAlertRow,
  write: GradeAlertWrite = writeGradeChangeAlert
): Promise<"created" | "duplicate" | "unavailable" | "failed"> {
  try {
    return await write(row)
  } catch (error) {
    if (isMissingGradeAlertsTable(error)) {
      console.error(JSON.stringify({ event: "grade_change_alert_unavailable" }))
      return "unavailable"
    }
    console.error(JSON.stringify({
      event: "grade_change_alert_failed",
      errorName: error instanceof Error ? error.name : "Error",
      code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null,
    }))
    return "failed"
  }
}

async function writeGradeChangeAlert(row: GradeAlertRow): Promise<"created" | "duplicate"> {
  const inserted = await prisma.$queryRaw<Array<{ id: number }>>`
    INSERT INTO "grade_change_alerts" (
      "email",
      "restaurant_slug",
      "restaurant_camis",
      "source_path",
      "grade_at_signup"
    )
    VALUES (
      ${row.email},
      ${row.restaurantSlug},
      NULLIF(${row.restaurantCamis ?? ""}, ''),
      ${row.sourcePath},
      NULLIF(${row.gradeAtSignup ?? ""}, '')
    )
    ON CONFLICT ("email", "restaurant_slug") DO NOTHING
    RETURNING "id"
  `
  return inserted.length > 0 ? "created" : "duplicate"
}

export function readGradeAlertFields(formData: FormData): GradeAlertFields {
  return {
    email: text(formData, "email"),
    restaurantSlug: text(formData, "restaurant_slug"),
    restaurantCamis: text(formData, "restaurant_camis"),
    gradeAtSignup: text(formData, "grade_at_signup"),
    sourcePath: text(formData, "source_path"),
    honeypot: text(formData, GRADE_ALERT_HONEYPOT_FIELD),
    startedAt: text(formData, "started_at"),
    turnstileToken: text(formData, "cf-turnstile-response"),
  }
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}
