import { partnerPlanFromCheckoutTier } from "@/config/partner-tiers"

export const PARTNER_CHECKOUT_SITE = "https://www.eatrealfoodnyc.com"
export const PARTNER_CHECKOUT_PATH = "/partner-with-us"

const FIRST_TEN_SUBMIT =
  "First 10 accounts: your first month is refundable on request and your price is locked for 12 months."

export type PaidCheckoutTierId =
  | "featured"
  | "neighborhood_sponsor"
  | "group_pack_6"
  | "group_pack_12"
  | "agency"

export interface PaidCheckoutTier {
  id: PaidCheckoutTierId
  priceId: string
  fallbackPaymentLink: string
  customFieldKey: "restaurant" | "locations" | "clients"
  customFieldLabel: string
  allowPromotionCodes: boolean
  submitMessage: string | null
  firstTenOffer: boolean
  adjustableQuantity: boolean
}

const PAID_CHECKOUT_TIERS: Record<PaidCheckoutTierId, PaidCheckoutTier> = {
  featured: {
    id: "featured",
    priceId: "price_1UcAmoHcL01LkckaM7SYdixy",
    fallbackPaymentLink: "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200",
    customFieldKey: "restaurant",
    customFieldLabel: "Restaurant name and listing URL",
    allowPromotionCodes: false,
    submitMessage: FIRST_TEN_SUBMIT,
    firstTenOffer: true,
    adjustableQuantity: false,
  },
  neighborhood_sponsor: {
    id: "neighborhood_sponsor",
    priceId: "price_1UcAmsHcL01LkckaeCZXuoRo",
    fallbackPaymentLink: "https://buy.stripe.com/dRmdR9gNtfaUcMKfpXcV202",
    customFieldKey: "restaurant",
    customFieldLabel: "Restaurant name and listing URL",
    allowPromotionCodes: false,
    submitMessage: FIRST_TEN_SUBMIT,
    firstTenOffer: true,
    adjustableQuantity: false,
  },
  group_pack_6: {
    id: "group_pack_6",
    priceId: "price_1UmJmaHcL01LkckamlDlV6OK",
    fallbackPaymentLink: "https://buy.stripe.com/5kQ9AT54Ld2MfYW91zcV208",
    customFieldKey: "locations",
    customFieldLabel: "Location names and listing URLs",
    allowPromotionCodes: false,
    submitMessage: FIRST_TEN_SUBMIT,
    firstTenOffer: true,
    adjustableQuantity: false,
  },
  group_pack_12: {
    id: "group_pack_12",
    priceId: "price_1UmJmcHcL01LkckaGNqAlX1B",
    fallbackPaymentLink: "https://buy.stripe.com/cNidR9ap5geYcMK2DbcV209",
    customFieldKey: "locations",
    customFieldLabel: "Location names and listing URLs",
    allowPromotionCodes: false,
    submitMessage: FIRST_TEN_SUBMIT,
    firstTenOffer: true,
    adjustableQuantity: false,
  },
  agency: {
    id: "agency",
    priceId: "price_1UmJmmHcL01LkckaEE9kMAU6",
    fallbackPaymentLink: "https://buy.stripe.com/fZu9AT68Pd2MdQO91zcV20a",
    customFieldKey: "clients",
    customFieldLabel: "Client restaurant names and listing URLs",
    allowPromotionCodes: false,
    submitMessage: FIRST_TEN_SUBMIT,
    firstTenOffer: true,
    adjustableQuantity: true,
  },
}

export function resolvePaidCheckoutTier(
  tier: string | null | undefined,
): PaidCheckoutTier | null {
  if (!tier) return null
  const key = tier.trim().toLowerCase().replace(/-/g, "_")
  if (!(key in PAID_CHECKOUT_TIERS)) return null
  const resolved = PAID_CHECKOUT_TIERS[key as PaidCheckoutTierId]
  const plan = partnerPlanFromCheckoutTier(resolved.id)
  if (!plan?.stripePaymentLink) return null
  return { ...resolved, fallbackPaymentLink: plan.stripePaymentLink }
}

export function partnerCheckoutSuccessUrl(tier: PaidCheckoutTierId): string {
  return `${PARTNER_CHECKOUT_SITE}${PARTNER_CHECKOUT_PATH}?status=success&tier=${tier}`
}

export function partnerCheckoutCancelUrl(tier: PaidCheckoutTierId): string {
  return `${PARTNER_CHECKOUT_SITE}${PARTNER_CHECKOUT_PATH}?status=canceled&tier=${tier}`
}

export function partnerCheckoutHomeUrl(): string {
  return `${PARTNER_CHECKOUT_SITE}${PARTNER_CHECKOUT_PATH}`
}

export function buildCheckoutSessionBody(tier: PaidCheckoutTier): URLSearchParams {
  const body = new URLSearchParams()
  body.set("mode", "subscription")
  body.set("success_url", partnerCheckoutSuccessUrl(tier.id))
  body.set("cancel_url", partnerCheckoutCancelUrl(tier.id))
  body.set("line_items[0][price]", tier.priceId)
  body.set("line_items[0][quantity]", "1")
  body.set("metadata[tier]", tier.id)
  body.set("subscription_data[metadata][tier]", tier.id)
  body.set("custom_fields[0][key]", tier.customFieldKey)
  body.set("custom_fields[0][label][type]", "custom")
  body.set("custom_fields[0][label][custom]", tier.customFieldLabel)
  body.set("custom_fields[0][type]", "text")
  body.set("allow_promotion_codes", tier.allowPromotionCodes ? "true" : "false")
  if (tier.submitMessage) body.set("custom_text[submit][message]", tier.submitMessage)
  if (tier.firstTenOffer) body.set("subscription_data[metadata][offer]", "first10")
  if (tier.adjustableQuantity) {
    body.set("line_items[0][adjustable_quantity][enabled]", "true")
    body.set("line_items[0][adjustable_quantity][minimum]", "1")
  }
  return body
}

export function checkoutSecretKey(): string {
  return process.env.STRIPE_CHECKOUT_SECRET_KEY?.trim() ?? ""
}

function noStoreRedirect(location: string): Response {
  return new Response(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
    },
  })
}

function warnFallback(reason: string, tier: string | null, status?: number) {
  const payload: Record<string, string | number | null> = {
    event: "partner_checkout_fallback",
    reason,
    tier,
  }
  if (typeof status === "number") payload.status = status
  console.warn(JSON.stringify(payload))
}

export async function readPartnerCheckoutTier(request: Request): Promise<string | null> {
  const fromQuery = new URL(request.url).searchParams.get("tier")
  if (request.method === "GET" || request.method === "HEAD") return fromQuery
  const contentType = request.headers.get("content-type") ?? ""
  if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
    try {
      const form = await request.formData()
      const fromForm = form.get("tier")
      if (typeof fromForm === "string" && fromForm.trim()) return fromForm
    } catch {
      // Fall through to the query string when the body cannot be read.
    }
  }
  return fromQuery
}

export async function createPartnerCheckoutRedirect(
  tierParam: string | null | undefined,
  fetchImpl: typeof fetch = fetch,
  options: { createSession?: boolean } = {},
): Promise<Response> {
  const tier = resolvePaidCheckoutTier(tierParam)
  if (!tier) return noStoreRedirect(partnerCheckoutHomeUrl())

  const secret = checkoutSecretKey()
  const createSession = options.createSession !== false
  if (!secret || !createSession) {
    warnFallback(secret ? "get_skips_session" : "missing_checkout_key", tier.id)
    return noStoreRedirect(tier.fallbackPaymentLink)
  }

  try {
    const response = await fetchImpl("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: buildCheckoutSessionBody(tier).toString(),
    })
    if (!response.ok) {
      warnFallback("stripe_error", tier.id, response.status)
      return noStoreRedirect(tier.fallbackPaymentLink)
    }
    const payload = (await response.json()) as { url?: unknown }
    if (typeof payload.url !== "string" || !payload.url.startsWith("https://")) {
      warnFallback("stripe_missing_url", tier.id, response.status)
      return noStoreRedirect(tier.fallbackPaymentLink)
    }
    return noStoreRedirect(payload.url)
  } catch {
    warnFallback("stripe_request_failed", tier.id)
    return noStoreRedirect(tier.fallbackPaymentLink)
  }
}
