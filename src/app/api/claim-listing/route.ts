import { NextRequest, NextResponse } from "next/server"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { claimContent, claimOutcomeLog, claimTrapError, inspectClaimTrap, validateClaim, type ClaimOutcome } from "@/lib/claim-submission"
import { normalizeClaimRef } from "@/lib/claim-ref"
import { CLAIM_HONEYPOT_FIELD } from "@/lib/form-trap"
import { allowNewsletterSignup } from "@/lib/newsletter-rate-limit"
import { notifyClaim } from "@/lib/claim-notify"

function isMissingSubmissionsTable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  if (message.includes("42P01") || (/user_submissions/i.test(message) && /does not exist/i.test(message))) {
    return true
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
    return true
  }
  return false
}

function text(record: Record<string, unknown>, key: string): string {
  return typeof record[key] === "string" ? record[key].trim() : ""
}

function list(record: Record<string, unknown>, key: string): string[] {
  const value = record[key]
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === "string")
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || "unknown"
}

function logClaim(outcome: ClaimOutcome, reason: string | null = null) {
  console.info(JSON.stringify(claimOutcomeLog(outcome, reason)))
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    logClaim("error", "invalid_json")
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {}
  const trap = inspectClaimTrap({
    honeypot: text(record, CLAIM_HONEYPOT_FIELD),
    startedAt: text(record, "started_at"),
  })
  if (!trap.ok) {
    // A filled honeypot looks received and is not stored. `ignored` tells the client
    // not to count it. The timer and validation stay visible errors.
    if (trap.reason === "honeypot") {
      logClaim("honeypot")
      return NextResponse.json({ success: true, ignored: true })
    }
    logClaim("error", trap.reason === "too_fast" ? "too_fast" : "invalid_trap")
    return NextResponse.json({ error: claimTrapError(trap.reason) }, { status: 400 })
  }
  if (!allowNewsletterSignup(`claim:${clientIp(request)}`)) {
    logClaim("rate_limited")
    return NextResponse.json({ error: "Too many claims from this network. Please try again later." }, { status: 429 })
  }
  const fields = {
    restaurantSlug: text(record, "restaurantSlug"),
    name: text(record, "name"),
    role: text(record, "role"),
    email: text(record, "email"),
    phone: text(record, "phone"),
    fixes: list(record, "fixes"),
    dietTags: list(record, "dietTags"),
    notes: text(record, "notes"),
    ref: normalizeClaimRef(text(record, "ref")),
  }
  const problem = validateClaim(fields)
  if (problem === "email") {
    logClaim("error", "email")
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })
  }
  if (problem === "phone") {
    logClaim("error", "phone")
    return NextResponse.json({ error: "Enter a phone number we can call." }, { status: 400 })
  }
  if (problem) {
    logClaim("error", problem)
    return NextResponse.json({ error: "Name, role, email, and phone are required." }, { status: 400 })
  }

  try {
    const restaurant = await prisma.restaurant.findFirst({
      where: { slug: fields.restaurantSlug, is_published: true },
      select: { slug: true, name: true },
    })
    if (!restaurant) {
      logClaim("error", "not_found")
      return NextResponse.json({ error: "This listing cannot be claimed." }, { status: 404 })
    }
    const content = claimContent(fields)
    await prisma.userSubmission.create({
      data: {
        restaurant_slug: restaurant.slug,
        restaurant_name: restaurant.name,
        submission_type: "claim",
        content,
        status: "pending",
      },
    })
    try {
      await notifyClaim({
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        content,
        ref: fields.ref,
      })
    } catch {
      console.error("claim notification failed")
    }
    logClaim("sent")
    return NextResponse.json({ success: true, accepted: true })
  } catch (error) {
    if (isMissingSubmissionsTable(error)) {
      logClaim("error", "missing_table")
      return NextResponse.json(
        { error: "Claims are temporarily unavailable. Please try again later." },
        { status: 503 }
      )
    }
    console.error("Claim submission failed")
    logClaim("error", "save_failed")
    return NextResponse.json({ error: "Failed to save the claim. Please try again." }, { status: 500 })
  }
}
