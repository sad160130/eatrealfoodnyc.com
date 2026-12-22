import { createPartnerCheckoutRedirect } from "@/lib/partner-checkout"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const tier = new URL(request.url).searchParams.get("tier")
  return createPartnerCheckoutRedirect(tier)
}
