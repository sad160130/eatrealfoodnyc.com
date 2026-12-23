import { createPartnerCheckoutRedirect, readPartnerCheckoutTier } from "@/lib/partner-checkout"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const tier = await readPartnerCheckoutTier(request)
  return createPartnerCheckoutRedirect(tier, fetch, { createSession: false })
}

export async function POST(request: Request) {
  const tier = await readPartnerCheckoutTier(request)
  return createPartnerCheckoutRedirect(tier, fetch, { createSession: true })
}
