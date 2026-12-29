import { GET, POST } from "../app/api/partner-checkout/route"
import {
  FIRST_TEN_BODY,
  GROUP_AND_AGENCY_PLANS,
  PARTNER_TIERS,
} from "../config/partner-tiers"
import {
  buildCheckoutSessionBody,
  partnerCheckoutCancelUrl,
  partnerCheckoutSuccessUrl,
  resolvePaidCheckoutTier,
} from "../lib/partner-checkout"

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error("FAIL: " + message)
    process.exitCode = 1
    throw new Error(message)
  }
  console.log("ok: " + message)
}

const featured = resolvePaidCheckoutTier("featured")
const neighborhood = resolvePaidCheckoutTier("neighborhood-sponsor")
const pack6 = resolvePaidCheckoutTier("group_pack_6")
const pack12 = resolvePaidCheckoutTier("group-pack-12")
const agency = resolvePaidCheckoutTier("agency")

assert(featured?.id === "featured", "featured resolves")
assert(neighborhood?.id === "neighborhood_sponsor", "hyphen neighborhood sponsor resolves")
assert(pack6?.id === "group_pack_6", "group pack 6 resolves")
assert(pack12?.id === "group_pack_12", "hyphen group pack 12 resolves")
assert(agency?.id === "agency", "agency resolves")
assert(resolvePaidCheckoutTier("spotlight") === null, "spotlight is not a checkout tier")
assert(resolvePaidCheckoutTier(null) === null, "missing tier does not resolve")
assert(resolvePaidCheckoutTier("not-a-plan") === null, "unknown tier does not resolve")

assert(featured?.allowPromotionCodes === false, "featured promotion codes stay off")
assert(neighborhood?.allowPromotionCodes === false, "neighborhood sponsor promotion codes stay off")
assert(pack6?.allowPromotionCodes === false, "group pack 6 promotion codes stay off")
assert(pack12?.allowPromotionCodes === false, "group pack 12 promotion codes stay off")
assert(agency?.allowPromotionCodes === false, "agency promotion codes stay off")
assert(featured?.priceId === "price_1UcAmoHcL01LkckaM7SYdixy", "featured price id")
assert(neighborhood?.priceId === "price_1UcAmsHcL01LkckaeCZXuoRo", "neighborhood sponsor price id")
assert(pack6?.priceId === "price_1UmJmaHcL01LkckamlDlV6OK", "group pack 6 price id")
assert(pack12?.priceId === "price_1UmJmcHcL01LkckaGNqAlX1B", "group pack 12 price id")
assert(agency?.priceId === "price_1UmJmmHcL01LkckaEE9kMAU6", "agency price id")

assert(
  featured?.fallbackPaymentLink === PARTNER_TIERS[0].stripePaymentLink,
  "featured fallback is the live Payment Link",
)
assert(
  neighborhood?.fallbackPaymentLink === PARTNER_TIERS[2].stripePaymentLink,
  "neighborhood sponsor fallback is the live Payment Link",
)
assert(
  pack6?.fallbackPaymentLink === GROUP_AND_AGENCY_PLANS[0].stripePaymentLink,
  "group pack 6 fallback is the live Payment Link",
)
assert(
  pack12?.fallbackPaymentLink === GROUP_AND_AGENCY_PLANS[1].stripePaymentLink,
  "group pack 12 fallback is the live Payment Link",
)
assert(
  agency?.fallbackPaymentLink === GROUP_AND_AGENCY_PLANS[2].stripePaymentLink,
  "agency fallback is the live Payment Link",
)

if (!featured || !neighborhood || !pack6 || !pack12 || !agency) {
  throw new Error("paid checkout tiers missing")
}

const featuredBody = buildCheckoutSessionBody(featured)
assert(featuredBody.get("mode") === "subscription", "featured mode is subscription")
assert(
  featuredBody.get("success_url") ===
    "https://www.eatrealfoodnyc.com/partner-with-us?status=success&tier=featured",
  "featured success_url",
)
assert(
  featuredBody.get("cancel_url") ===
    "https://www.eatrealfoodnyc.com/partner-with-us?status=canceled&tier=featured",
  "featured cancel_url",
)
assert(featuredBody.get("line_items[0][price]") === featured.priceId, "featured line item price")
assert(featuredBody.get("line_items[0][quantity]") === "1", "featured quantity is 1")
assert(featuredBody.get("allow_promotion_codes") === "false", "featured does not allow promotion codes")
assert(featuredBody.get("custom_fields[0][key]") === "restaurant", "featured custom field key")
assert(
  featuredBody.get("custom_fields[0][label][custom]") === "Restaurant name and listing URL",
  "featured custom field label",
)
assert(featuredBody.get("metadata[tier]") === "featured", "featured session metadata")
assert(featuredBody.get("subscription_data[metadata][tier]") === "featured", "featured subscription metadata")

const neighborhoodBody = buildCheckoutSessionBody(neighborhood)
assert(
  neighborhoodBody.get("cancel_url") ===
    "https://www.eatrealfoodnyc.com/partner-with-us?status=canceled&tier=neighborhood_sponsor",
  "neighborhood sponsor cancel_url uses the canonical underscore tier",
)
assert(neighborhoodBody.get("allow_promotion_codes") === "false", "neighborhood sponsor does not allow promotion codes")

const pack6Body = buildCheckoutSessionBody(pack6)
assert(pack6Body.get("custom_fields[0][key]") === "locations", "group pack 6 custom field key")
assert(pack6Body.get("allow_promotion_codes") === "false", "group pack 6 does not allow promotion codes")

const agencyBody = buildCheckoutSessionBody(agency)
assert(agencyBody.get("custom_fields[0][key]") === "clients", "agency custom field key")
assert(agencyBody.get("allow_promotion_codes") === "false", "agency does not allow promotion codes")
assert(buildCheckoutSessionBody(pack12).get("allow_promotion_codes") === "false", "group pack 12 does not allow promotion codes")
assert(agencyBody.get("line_items[0][adjustable_quantity][enabled]") === "true", "agency adjustable quantity")
assert(agencyBody.get("line_items[0][adjustable_quantity][minimum]") === "1", "agency minimum quantity")
assert(
  partnerCheckoutSuccessUrl("agency") ===
    "https://www.eatrealfoodnyc.com/partner-with-us?status=success&tier=agency",
  "agency success helper",
)
assert(
  partnerCheckoutCancelUrl("group_pack_12") ===
    "https://www.eatrealfoodnyc.com/partner-with-us?status=canceled&tier=group_pack_12",
  "group pack 12 cancel helper",
)

// The site promises the first-10 offer on every paid plan, so every checkout has to carry it.
for (const [tier, planName] of [
  [featured, "Featured"],
  [neighborhood, "Neighborhood Sponsor"],
  [pack6, "Group Pack"],
  [pack12, "Group Pack"],
  [agency, "Agency plan"],
] as const) {
  const body = buildCheckoutSessionBody(tier)
  assert(FIRST_TEN_BODY.includes(planName), `${tier.id} is named in the first-10 offer`)
  assert(
    body.get("custom_text[submit][message]") ===
      "First 10 accounts: your first month is refundable on request and your price is locked for 12 months.",
    `${tier.id} shows the first-10 line at checkout`,
  )
  assert(body.get("subscription_data[metadata][offer]") === "first10", `${tier.id} tags the subscription first10`)
  assert(body.get("subscription_data[metadata][tier]") === tier.id, `${tier.id} keeps its tier tag`)
}

for (const body of [featuredBody, neighborhoodBody, pack6Body, buildCheckoutSessionBody(pack12), agencyBody]) {
  const text = body.toString()
  assert(!text.includes("\u2014") && !text.includes("\u2013"), "checkout body has no dash")
}

async function locationOf(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; location: string | null; cache: string | null }> {
  const request = new Request("https://www.eatrealfoodnyc.com" + path, init)
  const response = init?.method === "POST" ? await POST(request) : await GET(request)
  return {
    status: response.status,
    location: response.headers.get("Location"),
    cache: response.headers.get("Cache-Control"),
  }
}

function postTier(tier: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ tier }).toString(),
  }
}

async function runRouteTests() {
  const previous = process.env.STRIPE_CHECKOUT_SECRET_KEY
  const originalFetch = globalThis.fetch
  const captured: Array<{ url: string; body: string; auth: string | null }> = []

  try {
    delete process.env.STRIPE_CHECKOUT_SECRET_KEY
    const missing = await locationOf("/api/partner-checkout?tier=featured")
    assert(missing.status === 303, "missing key still redirects")
    assert(
      missing.location === "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200",
      "missing key falls back to the featured Payment Link",
    )
    assert(missing.cache === "no-store", "fallback is not cached")
    const rscPrefetch = await GET(
      new Request("https://www.eatrealfoodnyc.com/api/partner-checkout?tier=featured&_rsc=prefetch"),
    )
    assert(rscPrefetch.status === 303, "a checkout GET with extra query params still redirects")
    assert(
      rscPrefetch.headers.get("Location") === "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200",
      "extra query params still fall back to the featured Payment Link",
    )

    const missingHyphen = await locationOf("/api/partner-checkout?tier=neighborhood-sponsor")
    assert(
      missingHyphen.location === "https://buy.stripe.com/dRmdR9gNtfaUcMKfpXcV202",
      "hyphen tier falls back to the neighborhood Payment Link",
    )

    const missingPost = await locationOf("/api/partner-checkout", postTier("featured"))
    assert(missingPost.status === 303, "POST without a key still redirects")
    assert(
      missingPost.location === "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200",
      "POST without a key falls back to the featured Payment Link",
    )

    const invalid = await locationOf("/api/partner-checkout?tier=not-a-plan")
    assert(invalid.status === 303, "invalid tier redirects")
    assert(
      invalid.location === "https://www.eatrealfoodnyc.com/partner-with-us",
      "invalid tier returns to partner-with-us",
    )

    const absent = await locationOf("/api/partner-checkout")
    assert(
      absent.location === "https://www.eatrealfoodnyc.com/partner-with-us",
      "missing tier returns to partner-with-us",
    )

    process.env.STRIPE_CHECKOUT_SECRET_KEY = "sk_test_checkout_placeholder"
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const headers = new Headers(init?.headers)
      captured.push({
        url,
        body: typeof init?.body === "string" ? init.body : String(init?.body ?? ""),
        auth: headers.get("Authorization"),
      })
      return new Response(JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_partner" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    }) as typeof fetch

    const getWithKey = await locationOf("/api/partner-checkout?tier=featured")
    assert(getWithKey.status === 303, "GET with a key still redirects")
    assert(
      getWithKey.location === "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200",
      "GET with a key does not create a Checkout Session",
    )
    assert(captured.length === 0, "GET with a key does not call Stripe")

    const created = await locationOf("/api/partner-checkout", postTier("featured"))
    assert(created.status === 303, "created session redirects")
    assert(
      created.location === "https://checkout.stripe.com/c/pay/cs_test_partner",
      "created session redirects to session.url",
    )
    assert(created.cache === "no-store", "session redirect is not cached")
    assert(captured.length === 1, "POST with a checkout key posts one Stripe session")
    assert(captured[0].url === "https://api.stripe.com/v1/checkout/sessions", "posts to Checkout Sessions")
    assert(captured[0].auth === "Bearer sk_test_checkout_placeholder", "uses the checkout secret")
    const posted = new URLSearchParams(captured[0].body)
    assert(
      posted.get("cancel_url") ===
        "https://www.eatrealfoodnyc.com/partner-with-us?status=canceled&tier=featured",
      "route builds the exact featured cancel_url",
    )
    assert(
      posted.get("success_url") ===
        "https://www.eatrealfoodnyc.com/partner-with-us?status=success&tier=featured",
      "route builds the exact featured success_url",
    )

    assert(
      posted.get("subscription_data[metadata][offer]") === "first10" &&
        posted.get("custom_text[submit][message]")?.startsWith("First 10 accounts:") === true,
      "route sends the first-10 offer for featured",
    )
    assert(posted.get("allow_promotion_codes") === "false", "route does not allow promotion codes for featured")

    captured.length = 0
    await locationOf("/api/partner-checkout", postTier("neighborhood-sponsor"))
    const sponsorPosted = new URLSearchParams(captured[0].body)
    assert(
      sponsorPosted.get("subscription_data[metadata][offer]") === "first10" &&
        sponsorPosted.get("custom_text[submit][message]")?.startsWith("First 10 accounts:") === true,
      "route sends the first-10 offer for neighborhood sponsor",
    )

    captured.length = 0
    const createdAgency = await locationOf("/api/partner-checkout", postTier("agency"))
    assert(createdAgency.location === "https://checkout.stripe.com/c/pay/cs_test_partner", "agency session redirects")
    const agencyPosted = new URLSearchParams(captured[0].body)
    assert(
      agencyPosted.get("cancel_url") ===
        "https://www.eatrealfoodnyc.com/partner-with-us?status=canceled&tier=agency",
      "route builds the exact agency cancel_url",
    )
    assert(agencyPosted.get("line_items[0][adjustable_quantity][enabled]") === "true", "agency posts adjustable quantity")

    globalThis.fetch = (async () => new Response("nope", { status: 401 })) as typeof fetch
    const failed = await locationOf("/api/partner-checkout", postTier("group_pack_6"))
    assert(
      failed.location === "https://buy.stripe.com/5kQ9AT54Ld2MfYW91zcV208",
      "Stripe error falls back to the group pack 6 Payment Link",
    )
    assert(failed.cache === "no-store", "error fallback is not cached")
  } finally {
    globalThis.fetch = originalFetch
    if (previous === undefined) delete process.env.STRIPE_CHECKOUT_SECRET_KEY
    else process.env.STRIPE_CHECKOUT_SECRET_KEY = previous
  }
}

runRouteTests()
  .then(() => {
    if (process.exitCode) {
      console.error("\nPartner-checkout tests failed")
    } else {
      console.log("\nPartner-checkout tests passed")
    }
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
