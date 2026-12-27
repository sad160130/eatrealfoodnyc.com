import { revalidatePath } from "next/cache"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { cronAuthorized } from "@/lib/compliance-weekly"
import {
  approveClaim,
  claimProblem,
  findClaim,
  type ClaimQuery,
} from "@/lib/claim-approval"
import { claimantEmailFromContent, notifyClaimApproved } from "@/lib/claim-approval-mail"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const query: ClaimQuery = async (text, values) => {
  const rows = await prisma.$queryRawUnsafe(text, ...values)
  return { rows: Array.isArray(rows) ? rows : [] }
}

function claimIdFromBody(body: unknown): number | null {
  if (!body || typeof body !== "object") return null
  const record = body as Record<string, unknown>
  const raw = record.id ?? record.claimId
  const id = typeof raw === "number" ? raw : typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : 0
  return id > 0 && id <= 2_147_483_647 ? id : null
}

export async function POST(request: NextRequest) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  const id = claimIdFromBody(body)
  if (id === null) {
    return NextResponse.json({ error: "A claim id is required." }, { status: 400 })
  }

  try {
    const claim = await findClaim(query, id)
    const problem = claimProblem(claim)
    if (problem || !claim) {
      return NextResponse.json({ error: problem ?? "No claim has that id." }, { status: 409 })
    }

    const slug = await approveClaim(query, id)
    if (!slug) {
      return NextResponse.json(
        { error: "Nothing was changed. The claim or listing changed while this ran." },
        { status: 409 }
      )
    }

    const to = claimantEmailFromContent(claim.content)
    let email: "sent" | "skipped" | "failed" | "missing" = "missing"
    if (to) {
      try {
        email = await notifyClaimApproved({
          to,
          restaurantName: claim.restaurant_name,
          restaurantSlug: slug,
        })
      } catch {
        email = "failed"
        console.error("claim approval email failed")
      }
    }

    revalidatePath(`/restaurants/${slug}`)
    console.info(JSON.stringify({ event: "claim_approved", id, slug, email }))
    return NextResponse.json({ ok: true, id, slug, email })
  } catch {
    console.error("claim approval failed")
    return NextResponse.json({ error: "Failed to approve the claim." }, { status: 500 })
  }
}
