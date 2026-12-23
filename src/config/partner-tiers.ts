import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"

/**
 * Paid advertising tiers. Checkout goes through POST /api/partner-checkout so
 * Stripe can return a canceled buyer to this page. GET stays on the Payment
 * Link fallback so crawlers do not create Checkout Sessions. stripePaymentLink
 * stays as the zero-downtime fallback when Checkout Sessions cannot be created.
 * After checkout, Stripe returns the buyer to
 * /partner-with-us?status=success&tier=<featured|spotlight|neighborhood_sponsor|group_pack_6|group_pack_12|agency>
 * or /partner-with-us?status=canceled&tier=<same>.
 * Plan ids use hyphens (group-pack-6, neighborhood-sponsor). The return query uses underscores.
 * partnerPlanFromCheckoutTier() accepts both, so the success and canceled notices still show.
 * Payment never changes a grade, a Health Score, a dietary tag, or organic rank.
 * A null link uses the mailto inquiry fallback in partnerTierHref().
 */
interface PaidPlanFields {
  name: string
  priceMonthlyUsd: number
  /** Extra words after `$49/month`, kept in the same text node. */
  priceQualifier?: string
  stripePaymentLink: string | null
  /** Button label once stripePaymentLink is set. */
  checkoutCta?: string
  /** Button label when stripePaymentLink is null. */
  inquiryCta?: string
  summary: string
  includes: string[]
}

export interface PartnerTier extends PaidPlanFields {
  id: "featured" | "spotlight" | "neighborhood-sponsor"
}

export interface GroupAgencyPlan extends PaidPlanFields {
  id: "group-pack-6" | "group-pack-12" | "agency"
  termsPath?: string
  termsLabel?: string
}

/** Shown instead of a checkout button. No larger placement is built yet. */
export const SPOTLIGHT_INQUIRY_LINE =
  "Spotlight is by inquiry while we build a larger placement."

export const PARTNER_TIERS: PartnerTier[] = [
  {
    id: "featured",
    name: "Featured",
    priceMonthlyUsd: 49,
    stripePaymentLink: "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200",
    summary: "A labeled Partner listing for one restaurant.",
    includes: [
      "A Partner label beside the restaurant name in the page heading, with a paid-advertising disclosure line under it",
      "The same Partner label beside the name in lists, search, and the map",
      "The official grade, score, date, dietary tags, and ranking stay as published",
    ],
  },
  {
    id: "spotlight",
    name: "Spotlight",
    priceMonthlyUsd: 149,
    stripePaymentLink: null,
    inquiryCta: "Ask about Spotlight",
    summary: `${SPOTLIGHT_INQUIRY_LINE} The site shows the same Partner label as Featured.`,
    includes: [
      "The same Partner label beside the name as Featured, in the heading, lists, search, and the map",
      "The same paid-advertising disclosure under the heading",
      "No larger placement is on the site yet",
      "No change to the official grade, score, date, dietary tags, or ranking",
    ],
  },
  {
    id: "neighborhood-sponsor",
    name: "Neighborhood Sponsor",
    priceMonthlyUsd: 299,
    stripePaymentLink: "https://buy.stripe.com/dRmdR9gNtfaUcMKfpXcV202",
    summary: "One labeled sponsor unit on a chosen neighborhood page.",
    includes: [
      "A Sponsored or Presented by unit on that neighborhood page",
      "The Featured listing for the sponsor’s restaurant, when the sponsor is a restaurant",
      "The page’s organic restaurant order stays the organic order",
    ],
  },
]

/** One text node, so the rendered price is `$49/month` and not `$` plus a split number. */
export function partnerTierPrice(tier: Pick<PaidPlanFields, "priceMonthlyUsd" | "priceQualifier">): string {
  const amount = `$${tier.priceMonthlyUsd}/month`
  return tier.priceQualifier ? `${amount} ${tier.priceQualifier}` : amount
}

export function partnerTierPriceSentence(): string {
  const [featured, spotlight, neighborhood] = PARTNER_TIERS
  return `${featured.name} is $${featured.priceMonthlyUsd} a month, ${spotlight.name} is $${spotlight.priceMonthlyUsd} a month, and ${neighborhood.name} is $${neighborhood.priceMonthlyUsd} a month`
}

/** Stripe return query uses underscores. Plan ids use hyphens. */
export function partnerCheckoutTierParam(id: string): string {
  return id.trim().toLowerCase().replace(/-/g, "_")
}

export function partnerTierHref(
  tier: Pick<PaidPlanFields, "name" | "stripePaymentLink"> & { id?: string },
): string {
  if (tier.stripePaymentLink && tier.id) {
    return `/api/partner-checkout?tier=${partnerCheckoutTierParam(tier.id)}`
  }
  if (tier.stripePaymentLink) return tier.stripePaymentLink
  const subject = encodeURIComponent(`${tier.name} partnership`)
  return `mailto:${PARTNER_INQUIRY_EMAIL}?subject=${subject}`
}

export function partnerTierCta(
  tier: Pick<PaidPlanFields, "name" | "stripePaymentLink" | "checkoutCta" | "inquiryCta">,
): string {
  if (tier.stripePaymentLink) return tier.checkoutCta ?? `Continue to payment for ${tier.name}`
  return tier.inquiryCta ?? `Request ${tier.name}`
}

function perLocationComparison(priceMonthlyUsd: number, locations: 6 | 12): string {
  const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
  if (!featured) throw new Error("featured tier missing")
  const per = (priceMonthlyUsd / locations).toFixed(2)
  const countWord = locations === 6 ? "six" : "twelve"
  const single = featured.priceMonthlyUsd * locations
  return `That is $${per} per location a month, against $${featured.priceMonthlyUsd} each for ${countWord} single Featured listings ($${single}).`
}

/**
 * Multi-location and agency plans. Kept out of PARTNER_TIERS so the
 * single-listing grid stays three columns.
 */
export const GROUP_AND_AGENCY_PLANS: GroupAgencyPlan[] = [
  {
    id: "group-pack-6",
    name: "Group Pack, up to 6 locations",
    priceMonthlyUsd: 249,
    stripePaymentLink: "https://buy.stripe.com/5kQ9AT54Ld2MfYW91zcV208",
    checkoutCta: "Continue to payment for Group Pack (6 locations)",
    summary: perLocationComparison(249, 6),
    includes: [
      "A labeled Partner placement for each of up to 6 locations",
      "Locations must be eligible: a current Grade A, or no current grade and no current violations",
      "One monthly bill instead of six",
      "Official grades, scores, dates and dietary tags stay exactly as published",
    ],
  },
  {
    id: "group-pack-12",
    name: "Group Pack, up to 12 locations",
    priceMonthlyUsd: 449,
    stripePaymentLink: "https://buy.stripe.com/cNidR9ap5geYcMK2DbcV209",
    checkoutCta: "Continue to payment for Group Pack (12 locations)",
    summary: perLocationComparison(449, 12),
    includes: [
      "A labeled Partner placement for each of up to 12 locations",
      "Locations must be eligible: a current Grade A, or no current grade and no current violations",
      "One monthly bill instead of twelve",
      "Official grades, scores, dates and dietary tags stay exactly as published",
    ],
  },
  {
    id: "agency",
    name: "Agency plan",
    priceMonthlyUsd: 49,
    priceQualifier: "per client listing",
    stripePaymentLink: "https://buy.stripe.com/fZu9AT68Pd2MdQO91zcV20a",
    checkoutCta: "Continue to payment for Agency plan",
    termsPath: "/agency-terms",
    termsLabel: "Agency terms",
    summary: "For agencies, consultants and marketers who manage listings for clients. Same labeled Partner placement as Featured, billed to you.",
    includes: [
      `Pick the number of client listings at checkout. Change the quantity any time by emailing ${PARTNER_INQUIRY_EMAIL}`,
      "Each client listing must meet the same eligibility rules as any other listing",
      "Prefer to be paid instead of paying? See the 20% referral option in the agency terms",
    ],
  },
]

/**
 * Stripe's return query uses underscores. Plan ids use hyphens.
 * neighborhood_sponsor and neighborhood-sponsor are the same plan.
 * group_pack_6 and group-pack-6 are the same plan.
 */
const CHECKOUT_TIER_TO_PLAN_ID: Record<string, PartnerTier["id"] | GroupAgencyPlan["id"]> = {
  featured: "featured",
  spotlight: "spotlight",
  neighborhood_sponsor: "neighborhood-sponsor",
  group_pack_6: "group-pack-6",
  group_pack_12: "group-pack-12",
  agency: "agency",
}

export function partnerPlanFromCheckoutTier(
  tier: string | null | undefined,
): PartnerTier | GroupAgencyPlan | null {
  if (!tier) return null
  const key = tier.trim().toLowerCase().replace(/-/g, "_")
  const id = CHECKOUT_TIER_TO_PLAN_ID[key]
  if (!id) return null
  return (
    PARTNER_TIERS.find((plan) => plan.id === id) ??
    GROUP_AND_AGENCY_PLANS.find((plan) => plan.id === id) ??
    null
  )
}

export const PARTNER_PURCHASE_SUCCESS =
  "Thanks! Your placement is confirmed. We'll email you within 1 business day to set it up."

export const PARTNER_PURCHASE_CANCELED =
  "Checkout was canceled. No charge was made. You can claim your free listing, read the questions restaurants ask, or email us."

export const PARTNER_CLAIM_PATH = "/claim"
export const PARTNER_FAQ_HASH = "#partner-faq"

/**
 * Banner for /partner-with-us?status=success&tier=... or ?status=canceled.
 * A blank success tier still confirms, for a return URL that only sends status.
 * A success tier that is present has to map. Hyphen ids and underscore query values both map.
 * A canceled return shows the notice with or without a valid tier.
 */
export function partnerPurchaseNotice(
  status: string | null | undefined,
  tier: string | null | undefined,
): string | null {
  if (status === "canceled") return PARTNER_PURCHASE_CANCELED
  if (status !== "success") return null
  const trimmed = tier?.trim() ?? ""
  if (trimmed && !partnerPlanFromCheckoutTier(trimmed)) return null
  return PARTNER_PURCHASE_SUCCESS
}

/**
 * Group Pack and Agency prices, in the same voice as partnerTierPriceSentence().
 * The three single-listing prices stay in that sentence.
 */
export function groupAndAgencyPriceSentence(): string {
  const [six, twelve, agency] = GROUP_AND_AGENCY_PLANS
  return `${six.name} is $${six.priceMonthlyUsd} a month, ${twelve.name} is $${twelve.priceMonthlyUsd} a month, and ${agency.name} is $${agency.priceMonthlyUsd} a month per client listing`
}

export const PARTNER_CANCEL_SENTENCE =
  `To cancel, reply to any billing email or write to ${PARTNER_INQUIRY_EMAIL} and the label comes off when your paid period ends.`

/**
 * True only at the stated location counts. Five Featured listings are $245,
 * which is less than the $249 pack. Nine Featured listings are $441, which
 * is less than the $449 pack.
 */
export function groupPackSavingsNote(): string {
  const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
  const six = GROUP_AND_AGENCY_PLANS.find((plan) => plan.id === "group-pack-6")
  const twelve = GROUP_AND_AGENCY_PLANS.find((plan) => plan.id === "group-pack-12")
  if (!featured || !six || !twelve) throw new Error("group pack prices missing")
  return `The Group Pack ($${six.priceMonthlyUsd}/mo for up to 6 locations) costs less than single Featured listings ($${featured.priceMonthlyUsd} each) starting at 6 locations, and the 12-location pack ($${twelve.priceMonthlyUsd}) costs less than singles from 10 locations.`
}

export const FIRST_TEN_HEADING = "First 10 paying accounts"

export const FIRST_TEN_BODY =
  "The first 10 accounts that start a paid placement get two things: your first month is refundable on request, and your monthly price is locked for 12 months. This applies to Featured, Spotlight, Neighborhood Sponsor, Group Pack and Agency plan. Nothing else changes: prices stay as listed and there are no discounts."

export const FIRST_TEN_LINES = [
  `Refund: email ${PARTNER_INQUIRY_EMAIL} within 30 days of your first payment and we refund that first month. Your placement comes off when we refund.`,
  "Price lock: your monthly price will not go up for 12 months from your first payment.",
  "Count: we count paying accounts, one per customer. When the 10th account has paid we remove this offer from the site.",
] as const

/** Repeated under each Group Pack and Agency card. */
export const FIRST_TEN_CARD_NOTE =
  "The first 10 paying accounts get a refundable first month and a monthly price locked for 12 months."

export const FIRST_TEN_FAQ = {
  question: "What is the first-10 offer?",
  answer:
    "The first 10 paying accounts get a refundable first month (ask within 30 days of the first payment) and a monthly price locked for 12 months. Prices are the same as listed and there are no discounts.",
} as const

export function groupPlanFinePrint(plan: Pick<PaidPlanFields, "name" | "stripePaymentLink">): string {
  const opening = plan.stripePaymentLink
    ? "Opens Stripe checkout."
    : `Email ${PARTNER_INQUIRY_EMAIL}. The subject line is "${plan.name} partnership".`
  return `${opening} Month to month. ${FIRST_TEN_CARD_NOTE}`
}

/**
 * Inquiry offers. These are not Stripe Payment Links.
 * The id is the `partner_cta_click` tier value.
 */
export interface PartnerInquiryOffer {
  id: "sponsored_guide" | "newsletter_sponsor" | "catering_referral"
  name: string
  price: string
  summary: string
  /** Diner-facing label when the offer is a placement. */
  label: "Sponsored" | null
  subject: string
  href: string
  hrefLabel: string
}

export const PARTNER_INQUIRY_OFFERS: PartnerInquiryOffer[] = [
  {
    id: "sponsored_guide",
    name: "Sponsored guide placement",
    price: "$250 per placement",
    summary: "One placement in an existing guide.",
    label: "Sponsored",
    subject: "Sponsored guide placement",
    href: "/guides",
    hrefLabel: "Existing guides",
  },
  {
    id: "newsletter_sponsor",
    name: "Newsletter sponsor slot",
    price: "$150 per weekly issue",
    summary: "One slot in a weekly issue of Grade A Eats This Week.",
    label: "Sponsored",
    subject: "Newsletter sponsor slot",
    href: "/newsletter",
    hrefLabel: "Grade A Eats This Week",
  },
  {
    id: "catering_referral",
    name: "Catering referral partnership",
    price: "$50 per accepted catering lead, or 10% of the first order",
    summary: "The partner’s choice. Leads come from the catering page. No upfront fee.",
    label: null,
    subject: "Catering referral partnership",
    href: "/catering",
    hrefLabel: "Catering requests",
  },
]

export function partnerInquiryHref(offer: PartnerInquiryOffer): string {
  return `mailto:${PARTNER_INQUIRY_EMAIL}?subject=${encodeURIComponent(offer.subject)}`
}

export function partnerInquiryCta(offer: PartnerInquiryOffer): string {
  return `Request ${offer.name}`
}
