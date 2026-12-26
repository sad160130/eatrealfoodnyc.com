import { NextRequest, NextResponse } from "next/server"
import { claimQrRedirectPath, isClaimQrSlug } from "@/lib/claim-qr"

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: raw } = await context.params
  const slug = decodeURIComponent(raw).trim().toLowerCase()
  if (!isClaimQrSlug(slug)) {
    return new NextResponse("Not found", { status: 404 })
  }
  return NextResponse.redirect(new URL(claimQrRedirectPath(slug), request.url), 302)
}
