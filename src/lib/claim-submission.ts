import { normalizeClaimRef } from "@/lib/claim-ref"
import { inspectStartedAt } from "@/lib/form-trap"

export const CLAIM_FIXES = ["hours", "photos", "address", "diet tags", "other"] as const
export type ClaimFix = (typeof CLAIM_FIXES)[number]

export const CLAIM_DIET_TAGS = [
  "vegan",
  "vegetarian",
  "gluten-free",
  "keto",
  "paleo",
  "halal",
  "kosher",
  "dairy-free",
  "nut-free",
  "raw-food",
  "whole-foods",
  "low-calorie",
] as const

export interface ClaimFields {
  restaurantSlug: string
  name: string
  role: string
  email: string
  phone: string
  fixes?: string[]
  dietTags?: string[]
  notes?: string
  ref?: string | null
}

export type ClaimError = "missing" | "too_long" | "email" | "phone"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateClaim(input: ClaimFields): ClaimError | null {
  const name = input.name.trim()
  const role = input.role.trim()
  const email = input.email.trim()
  const phone = input.phone.trim()
  const slug = input.restaurantSlug.trim()
  if (!slug || !name || !role || !email || !phone) return "missing"
  if (slug.length > 200 || name.length > 120 || role.length > 80 || email.length > 200 || phone.length > 40) {
    return "too_long"
  }
  if (!EMAIL.test(email)) return "email"
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 7 || digits.length > 15) return "phone"
  return null
}

export const CLAIM_OUTCOMES = ["sent", "honeypot", "rate_limited", "error"] as const
export type ClaimOutcome = (typeof CLAIM_OUTCOMES)[number]

export type ClaimTrap =
  | { ok: true }
  | { ok: false; reason: "honeypot" | "too_fast" | "invalid" }

/**
 * Honeypot wins over the timer so a filled trap is not told why it failed.
 * `startedAt` is unix milliseconds, set in the browser after the form hydrates.
 */
export function inspectClaimTrap(input: { honeypot: string; startedAt: string; now?: number }): ClaimTrap {
  if (input.honeypot.trim().length > 0) return { ok: false, reason: "honeypot" }
  const clock = inspectStartedAt(input.startedAt, input.now)
  if (clock === "ok") return { ok: true }
  return { ok: false, reason: clock === "too_fast" ? "too_fast" : "invalid" }
}

export function claimTrapError(reason: "too_fast" | "invalid"): string {
  if (reason === "too_fast") return "Please wait a moment and try the form again."
  return "That claim could not be saved. Refresh the page and try again."
}

/**
 * One line per submission. `reason` is a closed code, never an email address.
 * A reason that contains `@` is dropped.
 */
export function claimOutcomeLog(outcome: ClaimOutcome, reason: string | null = null): {
  event: "claim_outcome"
  outcome: ClaimOutcome
  source: "/claim"
  reason: string | null
} {
  const safe = reason && !reason.includes("@") ? reason : null
  return { event: "claim_outcome", outcome, source: "/claim", reason: safe }
}

export function claimContent(input: ClaimFields): string {
  const fixes = (input.fixes ?? []).filter((fix) => (CLAIM_FIXES as readonly string[]).includes(fix))
  const diets = (input.dietTags ?? []).filter((tag) => (CLAIM_DIET_TAGS as readonly string[]).includes(tag))
  const notes = (input.notes ?? "").trim().slice(0, 2000)
  const ref = normalizeClaimRef(input.ref)
  const lines = [
    "Claim",
    `Name: ${input.name.trim()}`,
    `Role: ${input.role.trim()}`,
    `Email: ${input.email.trim()}`,
    `Phone: ${input.phone.trim()}`,
    `Fixes: ${fixes.join(", ") || "none"}`,
    `Diet tags: ${diets.join(", ") || "none"}`,
    `Notes: ${notes || "none"}`,
  ]
  if (ref) lines.push(`Referral: ${ref}`)
  return lines.join("\n")
}
