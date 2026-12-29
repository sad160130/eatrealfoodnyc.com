import { createElement } from "react"
import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { computeHealthScore } from "../lib/utils"
import NeighborhoodSponsorSlot from "../components/neighborhood-sponsor-slot"
import ClaimListing from "../components/claim-listing"
import PartnerTierCards, { GroupAgencyPlanCards } from "../components/partner-tier-cards"
import {
  ORGANIC_SORT_KEYS,
  organicRankKey,
  partnerLinkRel,
} from "../lib/partner-status"
import {
  FIRST_TEN_FAQ,
  GROUP_AND_AGENCY_PLANS,
  PARTNER_CANCEL_SENTENCE,
  PARTNER_INQUIRY_OFFERS,
  PARTNER_CLAIM_PATH,
  PARTNER_FAQ_HASH,
  PARTNER_PURCHASE_CANCELED,
  PARTNER_PURCHASE_SUCCESS,
  PARTNER_TIERS,
  SPOTLIGHT_INQUIRY_LINE,
  groupPackSavingsNote,
  groupPlanFinePrint,
  partnerInquiryHref,
  partnerPlanFromCheckoutTier,
  partnerPurchaseNotice,
  partnerTierCta,
  partnerTierHref,
  partnerTierPrice,
} from "../config/partner-tiers"
import {
  CLAIM_BAND_LEAD,
  CLAIM_BAND_LEAD_NEUTRAL,
  CLAIM_BAND_LINK,
  CLAIM_BAND_LINK_NEUTRAL,
  FOOTER_PARTNER_TRACK,
  GRADE_A_BADGE_LABEL,
  GRADES_GUIDE_PARTNER_TRACK,
  HEADER_PARTNER_TRACK,
  LIST_CLAIM_LABEL,
  LISTING_CLAIM_SOURCE,
  LISTING_OWNER_TRACK,
  NEIGHBORHOOD_SLOT_TRACK,
  SPONSOR_SLOT_CTA,
  SPONSOR_SLOT_LEAD,
  SPONSOR_SLOT_TITLE,
  claimBandCopy,
  listingOwnerPartnerHref,
  listingOwnerPartnerLabel,
  neighborhoodNameFromRef,
  neighborhoodSponsorDetail,
  neighborhoodSponsorHref,
  partnerReferralLine,
} from "../lib/partner-entry"
import type { Restaurant } from "../types"

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error("FAIL: " + message)
    process.exitCode = 1
    throw new Error(message)
  }
  console.log("ok: " + message)
}

const base: Restaurant = {
  id: 1,
  name: "Test Kitchen",
  slug: "test-kitchen",
  type: "Cafe",
  borough: "Manhattan",
  neighborhood: "Harlem",
  address: "1 Main St",
  street: null,
  city: "New York",
  state: "NY",
  latitude: null,
  longitude: null,
  rating: 4.6,
  reviews: 220,
  price_range: 2,
  dietary_tags: "vegan|gluten-free",
  inspection_grade: "A",
  inspection_date: "2026-01-01",
  inspection_score: 10,
  description: null,
  phone: null,
  website: "https://example.com",
  working_hours: null,
  photo: null,
  street_view: null,
  business_status: "OPERATIONAL",
  is_hidden_gem: true,
  priorityRank: 4,
  partner_status: null,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
}

const unpaid = computeHealthScore(base)
const partner = computeHealthScore({ ...base, partner_status: "partner" })
const sponsored = computeHealthScore({ ...base, partner_status: "sponsored" })

assert(
  JSON.stringify(unpaid) === JSON.stringify(partner) &&
    JSON.stringify(unpaid) === JSON.stringify(sponsored),
  "Health Score ignores partner and sponsored status"
)

const gradeB = computeHealthScore({ ...base, inspection_grade: "B" })
assert(
  gradeB.score !== unpaid.score,
  "Health Score still changes when the official grade changes"
)

const lowerRating = computeHealthScore({ ...base, rating: 4.0, partner_status: "partner" })
assert(
  lowerRating.score !== unpaid.score,
  "Health Score still changes when the rating changes"
)

assert(
  JSON.stringify(organicRankKey(base)) ===
    JSON.stringify(organicRankKey({ ...base, partner_status: "partner" })) &&
    JSON.stringify(organicRankKey(base)) ===
      JSON.stringify(organicRankKey({ ...base, partner_status: "sponsored" })),
  "organic rank key ignores partner status"
)

assert(
  organicRankKey({ ...base, rating: 3 }).rating !== organicRankKey(base).rating,
  "organic rank key still includes rating"
)

assert(
  !(ORGANIC_SORT_KEYS as readonly string[]).includes("partner_status"),
  "organic sort keys do not include partner_status"
)

assert(partnerLinkRel(null) === "noopener noreferrer", "unpaid links are not sponsored")
assert(partnerLinkRel(undefined) === "noopener noreferrer", "missing status is not sponsored")
assert(
  partnerLinkRel("partner") === "sponsored noopener noreferrer",
  "partner links use rel=sponsored"
)
assert(
  partnerLinkRel("sponsored") === "sponsored noopener noreferrer",
  "sponsored links use rel=sponsored"
)
assert(
  partnerLinkRel("featured") === "noopener noreferrer",
  "vague labels are not treated as partner links"
)

assert(partnerTierPrice(PARTNER_TIERS[0]) === "$49/month", "Featured price is one text string")
assert(partnerTierPrice(PARTNER_TIERS[1]) === "$149/month", "Spotlight price is one text string")
assert(partnerTierPrice(PARTNER_TIERS[2]) === "$299/month", "Neighborhood Sponsor price is one text string")
assert(PARTNER_TIERS.map((tier) => tier.name).join("|") === "Featured|Spotlight|Neighborhood Sponsor", "tier names")
assert(
  PARTNER_TIERS[0].stripePaymentLink === "https://buy.stripe.com/4gM4gzgNt7Is3cab9HcV200" &&
    PARTNER_TIERS[2].stripePaymentLink === "https://buy.stripe.com/dRmdR9gNtfaUcMKfpXcV202",
  "Featured and Neighborhood Sponsor Stripe Payment Links are unchanged"
)
assert(
  partnerTierHref(PARTNER_TIERS[0]) === "/api/partner-checkout?tier=featured" &&
    partnerTierHref(PARTNER_TIERS[2]) === "/api/partner-checkout?tier=neighborhood_sponsor",
  "Featured and Neighborhood Sponsor checkout buttons use the checkout route"
)
assert(PARTNER_TIERS[1].stripePaymentLink === null, "Spotlight has no Stripe Payment Link on the page")
assert(
  partnerTierHref(PARTNER_TIERS[1]) === "mailto:partner@eatrealfoodnyc.com?subject=Spotlight%20partnership",
  "Spotlight opens the partner inbox"
)
assert(partnerTierCta(PARTNER_TIERS[1]) === "Ask about Spotlight", "Spotlight button is an inquiry")
assert(SPOTLIGHT_INQUIRY_LINE === "Spotlight is by inquiry while we build a larger placement.", "Spotlight inquiry line")
assert(!SPOTLIGHT_INQUIRY_LINE.includes("\u2014") && !SPOTLIGHT_INQUIRY_LINE.includes("\u2013"), "Spotlight inquiry line has no dash")
assert(
  PARTNER_INQUIRY_OFFERS.map((offer) => offer.id).join("|") ===
    "sponsored_guide|newsletter_sponsor|catering_referral",
  "inquiry offer ids match the tracked tiers"
)
assert(PARTNER_INQUIRY_OFFERS[0].price === "$250 per placement", "guide placement price")
assert(PARTNER_INQUIRY_OFFERS[0].label === "Sponsored", "guide placement is labeled Sponsored")
assert(PARTNER_INQUIRY_OFFERS[1].price === "$150 per weekly issue", "newsletter slot price")
assert(PARTNER_INQUIRY_OFFERS[1].label === "Sponsored", "newsletter slot is labeled Sponsored")
assert(
  PARTNER_INQUIRY_OFFERS[2].price === "$50 per accepted catering lead, or 10% of the first order",
  "catering referral price"
)
assert(
  decodeURIComponent(partnerInquiryHref(PARTNER_INQUIRY_OFFERS[0]).split("subject=")[1]) ===
    "Sponsored guide placement",
  "guide inquiry mailto subject"
)
assert(
  partnerInquiryHref(PARTNER_INQUIRY_OFFERS[1]).startsWith("mailto:partner@eatrealfoodnyc.com?subject="),
  "newsletter inquiry uses the partner inbox"
)

assert(
  PARTNER_TIERS.map((tier) => tier.id).join("|") === "featured|spotlight|neighborhood-sponsor",
  "tier ids are the partner-page anchors"
)
assert(neighborhoodSponsorDetail() === "A labeled Sponsored unit for a restaurant or brand that fits this directory. $299/month. It never changes grades or the order of the list.", "sponsor slot copy")
assert(listingOwnerPartnerLabel() === "Optional: labeled Partner placement from $49/month", "listing owner paid step")
assert(neighborhoodSponsorHref("kips-bay") === "/partner-with-us?ref=nbhd-kips-bay#neighborhood-sponsor", "neighborhood sponsor href")
assert(listingOwnerPartnerHref() === "/partner-with-us?ref=listing#featured", "listing owner href")
assert(
  partnerReferralLine("Kips Bay") === "You came from the Kips Bay page. The Neighborhood Sponsor slot on that page is open.",
  "neighborhood referral line"
)
assert(NEIGHBORHOOD_SLOT_TRACK.tier === "neighborhood_sponsor" && NEIGHBORHOOD_SLOT_TRACK.source === "neighborhood_slot", "neighborhood slot tracking")
assert(LISTING_OWNER_TRACK.tier === "featured" && LISTING_OWNER_TRACK.source === "listing_owner_box", "listing owner tracking")
assert(HEADER_PARTNER_TRACK.tier === "inquiry" && HEADER_PARTNER_TRACK.source === "header", "header partner tracking")
assert(FOOTER_PARTNER_TRACK.tier === "inquiry" && FOOTER_PARTNER_TRACK.source === "footer", "footer partner tracking")
assert(GRADES_GUIDE_PARTNER_TRACK.tier === "inquiry" && GRADES_GUIDE_PARTNER_TRACK.source === "grades_guide", "grades guide partner tracking")
assert(LISTING_CLAIM_SOURCE === "listing", "listing claim source")
for (const line of [CLAIM_BAND_LEAD, CLAIM_BAND_LINK, CLAIM_BAND_LEAD_NEUTRAL, CLAIM_BAND_LINK_NEUTRAL, LIST_CLAIM_LABEL]) {
  assert(!line.includes("\u2014") && !line.includes(" -- "), "claim copy has no em dash: " + line)
}
assert(claimBandCopy("dirt-candy", true).link === CLAIM_BAND_LINK, "Grade A listings keep the badge claim wording")
assert(claimBandCopy("la-sova", false).link === CLAIM_BAND_LINK_NEUTRAL, "non Grade A listings use neutral claim wording")
assert(claimBandCopy("la-sova", false).lead === CLAIM_BAND_LEAD_NEUTRAL, "non Grade A listings use the neutral claim lead")
assert(claimBandCopy("annapurna-bhavan", false).link === CLAIM_BAND_LINK, "frozen CTR listings keep the previous claim wording")
assert(claimBandCopy("tonys-di-napoli", true).link === CLAIM_BAND_LINK, "frozen Grade A listings keep the badge claim wording")

const neighborhoodNames = ["Harlem", "Kips Bay", "Hell's Kitchen"]
assert(neighborhoodNameFromRef("nbhd-kips-bay", neighborhoodNames) === "Kips Bay", "kips bay ref maps to the neighborhood")
assert(neighborhoodNameFromRef("nbhd-hells-kitchen", neighborhoodNames) === "Hell's Kitchen", "apostrophe slug maps")
assert(neighborhoodNameFromRef("listing", neighborhoodNames) === null, "listing ref is not a neighborhood arrival")
assert(neighborhoodNameFromRef("nbhd-not-a-place", neighborhoodNames) === null, "unknown neighborhood ref shows nothing")
assert(neighborhoodNameFromRef(null, neighborhoodNames) === null, "missing ref shows nothing")
assert(neighborhoodNameFromRef("nbhd-", neighborhoodNames) === null, "empty neighborhood slug shows nothing")
assert(neighborhoodNameFromRef("NBHD-kips-bay", neighborhoodNames) === null, "ref prefix is lowercase nbhd-")

const slotHtml = renderToStaticMarkup(createElement(NeighborhoodSponsorSlot, { neighborhoodSlug: "kips-bay" }))
assert(slotHtml.includes(SPONSOR_SLOT_TITLE), "sponsor slot title is in the html")
assert(slotHtml.includes(SPONSOR_SLOT_LEAD), "sponsor slot lead is in the html")
assert(slotHtml.includes(neighborhoodSponsorDetail()), "sponsor slot detail is in the html")
assert(slotHtml.includes(SPONSOR_SLOT_CTA), "sponsor slot cta is in the html")
assert(slotHtml.includes('href="/partner-with-us?ref=nbhd-kips-bay#neighborhood-sponsor"'), "sponsor slot href is in the html")
assert(!slotHtml.includes("nofollow"), "sponsor slot link is not nofollow")
assert(!slotHtml.includes("ld+json"), "sponsor slot is not json-ld")

const ownerHtml = renderToStaticMarkup(
  createElement(ClaimListing, { restaurantSlug: "dirt-candy", restaurantName: "Dirt Candy", showBadge: true }),
)
assert(ownerHtml.includes(CLAIM_BAND_LEAD), "claim band lead")
assert(ownerHtml.includes(CLAIM_BAND_LINK), "claim band link text")
assert(ownerHtml.includes(GRADE_A_BADGE_LABEL), "grade a badge link text")
assert(ownerHtml.includes(listingOwnerPartnerLabel()), "paid step text")
assert(ownerHtml.indexOf(CLAIM_BAND_LINK) < ownerHtml.indexOf(listingOwnerPartnerLabel()), "paid step is the second step after the claim")
assert(ownerHtml.indexOf(listingOwnerPartnerLabel()) < ownerHtml.indexOf(GRADE_A_BADGE_LABEL), "badge link follows the paid step")
assert(ownerHtml.includes('href="/claim?r=dirt-candy"'), "claim href")
assert(ownerHtml.includes('href="/restaurants/dirt-candy/badge"'), "badge href")
assert(ownerHtml.includes('href="/partner-with-us?ref=listing#featured"'), "paid step href")
assert(!ownerHtml.includes("nofollow"), "owner box links are not nofollow")
assert(!ownerHtml.includes("\u2014") && !ownerHtml.includes(" -- "), "owner box has no em dash")

const noBadgeHtml = renderToStaticMarkup(
  createElement(ClaimListing, { restaurantSlug: "dirt-candy", restaurantName: "Dirt Candy" }),
)
assert(!noBadgeHtml.includes(GRADE_A_BADGE_LABEL), "badge step is omitted without a Grade A")
assert(noBadgeHtml.includes(CLAIM_BAND_LINK_NEUTRAL), "non Grade A claim band uses neutral wording")
assert(!noBadgeHtml.includes(CLAIM_BAND_LINK), "non Grade A claim band does not promise a Grade A badge")
assert(noBadgeHtml.indexOf(CLAIM_BAND_LINK_NEUTRAL) < noBadgeHtml.indexOf(listingOwnerPartnerLabel()), "paid step stays after the claim without a badge")

const frozenHtml = renderToStaticMarkup(
  createElement(ClaimListing, { restaurantSlug: "annapurna-bhavan", restaurantName: "Annapurna Bhavan" }),
)
assert(frozenHtml.includes(CLAIM_BAND_LEAD), "frozen CTR claim band keeps the previous lead")
assert(frozenHtml.includes(CLAIM_BAND_LINK), "frozen CTR claim band keeps the previous link text")

const tracked = readFileSync(new URL("../components/tracked-external-link.tsx", import.meta.url), "utf8")
assert(tracked.includes('track(name, { tier: tierValue, source })') || tracked.includes("partner_cta_click"), "PartnerCta fires partner_cta_click")
assert(tracked.includes('href.startsWith("/api/")'), "PartnerCta does not prefetch checkout API routes")
const header = readFileSync(new URL("../components/header.tsx", import.meta.url), "utf8")
const footer = readFileSync(new URL("../components/footer.tsx", import.meta.url), "utf8")
assert(header.includes("HEADER_PARTNER_TRACK"), "header partner links use the header source")
assert(header.includes("PartnerCta"), "header partner links go through PartnerCta")
assert((header.match(/<PartnerCta/g) ?? []).length === 2, "desktop and mobile header partner links are tracked")
assert(footer.includes("FOOTER_PARTNER_TRACK"), "footer partner links use the footer source")
assert(footer.includes("PartnerCta"), "footer partner links go through PartnerCta")
assert(!header.includes('rel="nofollow"') && !footer.includes('rel="nofollow"'), "header and footer partner links are not nofollow")

function sourceFile(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}
const claimPages: Array<[string, string]> = [
  ["../app/page.tsx", 'source="homepage"'],
  ["../app/nyc/[borough]/healthy-restaurants/page.tsx", 'source="borough_hub"'],
  ["../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx", 'source="neighborhood_hub"'],
  ["../app/healthy-restaurants/[diet-type]/page.tsx", 'source="diet_hub"'],
]
for (const [path, source] of claimPages) {
  const page = sourceFile(path)
  assert(page.includes("ClaimListingCta"), path + " uses ClaimListingCta")
  assert(page.includes(source), path + " sets " + source)
  assert(page.includes("LIST_CLAIM_LABEL"), path + " uses the claim label")
}
const listingPage = sourceFile("../app/restaurants/[slug]/page.tsx")
const claimAt = listingPage.indexOf("<ClaimListing")
const summaryAt = listingPage.indexOf("restaurantCapsule")
const cateringAt = listingPage.indexOf("Request catering")
assert(claimAt > summaryAt && claimAt < cateringAt, "the claim band sits under the summary and above catering")
assert(listingPage.split("<ClaimListing").length - 1 === 1, "the listing has one claim band")
const grades = sourceFile("../app/guides/nyc-health-grades-explained/page.tsx")
const gradesClaim = grades.indexOf("ClaimListingCta")
const gradesNumbers = grades.indexOf('id="grades-by-the-numbers"')
assert(grades.includes("afterAnswer"), "grades guide passes a claim line under the first answer")
assert(gradesClaim !== -1 && gradesClaim < gradesNumbers, "the grades claim line is above the later sections")
assert(grades.includes("GRADES_GUIDE_PARTNER_TRACK"), "the grades guide partner link is tracked")
assert(!grades.includes("\u2014"), "grades guide source has no em dash")
const claimComponent = sourceFile("../components/claim-listing.tsx")
assert(claimComponent.includes('track("claim_listing_click"'), "the owner box tracks claim_listing_click")
assert(claimComponent.includes("LISTING_CLAIM_SOURCE"), "the owner box sets a claim source")

const tierHtml = renderToStaticMarkup(createElement(PartnerTierCards))
assert(tierHtml.includes('id="featured"'), "featured card anchor")
assert(tierHtml.includes('id="spotlight"'), "spotlight card anchor")
assert(tierHtml.includes('id="neighborhood-sponsor"'), "neighborhood sponsor card anchor")
assert(!tierHtml.includes("group-pack"), "single-listing cards stay the original three")
assert(tierHtml.includes("Ask about Spotlight"), "spotlight card asks instead of checking out")
assert(tierHtml.includes("mailto:partner@eatrealfoodnyc.com?subject=Spotlight%20partnership"), "spotlight card mailto")
assert(tierHtml.includes(SPOTLIGHT_INQUIRY_LINE), "spotlight card states the inquiry")
assert(tierHtml.includes(">$149/month<"), "spotlight price stays on the card")
assert(!tierHtml.includes("14A28r40H8Mw7sqelTcV201"), "spotlight Stripe Payment Link is not rendered")
assert(tierHtml.includes('action="/api/partner-checkout"'), "featured card posts to the checkout route")
assert(tierHtml.includes('name="tier" value="featured"') || tierHtml.includes('value="featured"'), "featured card posts the featured tier")
assert(tierHtml.includes('value="neighborhood_sponsor"'), "neighborhood sponsor card posts the neighborhood tier")
assert(tierHtml.includes('method="post"') || tierHtml.includes('method="POST"'), "paid cards use POST checkout")
assert(!tierHtml.includes("https://buy.stripe.com/"), "single-listing cards do not link straight to a Payment Link")

assert(GROUP_AND_AGENCY_PLANS.map((plan) => plan.id).join("|") === "group-pack-6|group-pack-12|agency", "group and agency ids")
assert(partnerTierPrice(GROUP_AND_AGENCY_PLANS[0]) === "$249/month", "group pack 6 price is one text string")
assert(partnerTierPrice(GROUP_AND_AGENCY_PLANS[1]) === "$449/month", "group pack 12 price is one text string")
assert(partnerTierPrice(GROUP_AND_AGENCY_PLANS[2]) === "$49/month per client listing", "agency price is one text string")
assert(
  GROUP_AND_AGENCY_PLANS[0].stripePaymentLink === "https://buy.stripe.com/5kQ9AT54Ld2MfYW91zcV208" &&
    GROUP_AND_AGENCY_PLANS[1].stripePaymentLink === "https://buy.stripe.com/cNidR9ap5geYcMK2DbcV209" &&
    GROUP_AND_AGENCY_PLANS[2].stripePaymentLink === "https://buy.stripe.com/fZu9AT68Pd2MdQO91zcV20a",
  "group and agency Stripe Payment Links"
)
assert(GROUP_AND_AGENCY_PLANS[2].priceMonthlyUsd === PARTNER_TIERS[0].priceMonthlyUsd, "agency price matches Featured, no discount")
for (const plan of GROUP_AND_AGENCY_PLANS) {
  assert(
    partnerTierHref(plan) === "/api/partner-checkout?tier=" + plan.id.replace(/-/g, "_"),
    "checkout route is the checkout href: " + plan.id,
  )
  assert(partnerTierCta(plan) === plan.checkoutCta, "payment button uses the checkout label: " + plan.id)
  assert(groupPlanFinePrint(plan).startsWith("Opens Stripe checkout."), "fine print names Stripe: " + plan.id)
  assert(groupPlanFinePrint(plan).includes("Month to month."), "group cards say month to month")
  assert(groupPlanFinePrint(plan).includes("first 10 paying accounts"), "group cards repeat the first-10 note")
  const copy = [plan.name, plan.summary, ...plan.includes, groupPlanFinePrint(plan)].join(" ")
  assert(!copy.includes("\u2014"), "group plan copy has no em dash: " + plan.id)
}
const unlinked = { ...GROUP_AND_AGENCY_PLANS[0], stripePaymentLink: null }
assert(partnerTierHref(unlinked).startsWith("mailto:partner@eatrealfoodnyc.com?subject="), "a missing payment link still falls back to the partner inbox")
assert(partnerTierCta(unlinked) === `Request ${unlinked.name}`, "a missing payment link asks instead of opening checkout")

const groupHtml = renderToStaticMarkup(createElement(GroupAgencyPlanCards))
assert(groupHtml.includes(">$249/month<"), "group pack 6 price is one text node")
assert(groupHtml.includes(">$449/month<"), "group pack 12 price is one text node")
assert(groupHtml.includes(">$49/month per client listing<"), "agency price is one text node")
assert(groupHtml.includes('href="/agency-terms"'), "agency card links to agency terms")
assert(groupHtml.includes('action="/api/partner-checkout"'), "group cards post to the checkout route")
assert(groupHtml.includes('value="group_pack_6"'), "group pack 6 card posts the group pack 6 tier")
assert(groupHtml.includes('value="group_pack_12"'), "group pack 12 card posts the group pack 12 tier")
assert(groupHtml.includes('value="agency"'), "agency card posts the agency tier")
assert(!groupHtml.includes("https://buy.stripe.com/"), "group cards do not link straight to a Payment Link")
assert(!groupHtml.includes("mailto:"), "group cards no longer use the inquiry fallback")
assert(!groupHtml.includes("\u2014"), "group card html has no em dash")
assert(groupHtml.includes(FIRST_TEN_FAQ.answer) === false, "card small print is the short note, not the full FAQ")

const partnerPage = sourceFile("../app/partner-with-us/page.tsx")
assert(partnerPage.includes("dataAsOfSentence(snapshot.latestInspectionLabel)"), "partner page shows the directory data-as-of line")
assert(partnerPage.includes("For the first 10 paying accounts, the first month is refundable on request"), "when it starts names the refund")
assert(partnerPage.includes("The first 10 paying accounts can also ask for a refund of their first month within 30 days."), "cancel answer names the refund")
assert(partnerPage.includes("PARTNER_CANCEL_SENTENCE"), "cancel sentence is the shared line")
assert(partnerPage.includes("groupPackSavingsNote"), "group pack note is the shared savings line")
assert(partnerPage.includes("Nov 13 to Dec 11, 2026"), "traffic window is Nov 13 to Dec 11, 2026")
assert(partnerPage.includes("impressions: 116038"), "traffic impressions are the whole-site count")
assert(partnerPage.includes("clicks: 638"), "traffic clicks are the whole-site count")
assert(partnerPage.includes("not traffic for one listing, and not a promise"), "traffic line is not a per-listing promise")
assert(!partnerPage.includes("98251"), "stale impression count is gone")
assert(!/partner module/i.test(partnerPage), "partner page does not claim a partner module")
assert(PARTNER_CANCEL_SENTENCE === "To cancel, reply to any billing email or write to partner@eatrealfoodnyc.com and the label comes off when your paid period ends.", "cancel sentence")
assert(
  groupPackSavingsNote() === "The Group Pack ($249/mo for up to 6 locations) costs less than single Featured listings ($49 each) starting at 6 locations, and the 12-location pack ($449) costs less than singles from 10 locations.",
  "group pack savings note",
)
assert(5 * 49 < 249 && 6 * 49 > 249, "the 6-location pack costs less only from 6 Featured listings")
assert(9 * 49 < 449 && 10 * 49 > 449, "the 12-location pack costs less only from 10 Featured listings")
const tierSource = sourceFile("../config/partner-tiers.ts")
assert(!/partner module/i.test(tierSource), "tier copy does not claim a partner module")
assert(!tierSource.includes("larger unit inside"), "spotlight does not claim a larger unit inside a module")
for (const tier of PARTNER_TIERS) {
  const copy = [tier.name, tier.summary, ...tier.includes].join("\n")
  assert(!copy.includes("\u2014") && !copy.includes("\u2013"), "tier copy has no em or en dash: " + tier.id)
}
assert(partnerPage.includes('href="/agency-terms"'), "partner page links to agency terms")
assert(!partnerPage.includes("PAYMENT_LINK_"), "partner page has no payment-link placeholder")
const agencyPage = sourceFile("../app/agency-terms/page.tsx")
assert(agencyPage.includes('path: "/agency-terms"'), "agency terms sets a canonical path")
assert(!agencyPage.includes("noindex"), "agency terms is indexable")
assert(agencyPage.includes("We confirm the payout method by email when you join."), "payout method is not invented")
assert(!agencyPage.includes("\u2014"), "agency terms source has no em dash")
assert(!agencyPage.includes("PAYMENT_LINK_"), "agency terms has no payment-link placeholder")
const sitemap = sourceFile("../app/sitemap.ts")
assert(sitemap.includes('"/agency-terms": "2026-12-13"'), "agency terms is a static sitemap entry")

const successTiers: Array<[string, string]> = [
  ["featured", "featured"],
  ["spotlight", "spotlight"],
  ["neighborhood_sponsor", "neighborhood-sponsor"],
  ["neighborhood-sponsor", "neighborhood-sponsor"],
  ["group_pack_6", "group-pack-6"],
  ["group-pack-6", "group-pack-6"],
  ["group_pack_12", "group-pack-12"],
  ["group-pack-12", "group-pack-12"],
  ["agency", "agency"],
]
for (const [query, id] of successTiers) {
  assert(partnerPlanFromCheckoutTier(query)?.id === id, "checkout tier maps: " + query)
  assert(
    partnerPurchaseNotice("success", query) === PARTNER_PURCHASE_SUCCESS,
    "success message shows for " + query,
  )
}
assert(partnerPurchaseNotice("success", null) === PARTNER_PURCHASE_SUCCESS, "success with no tier still confirms")
assert(partnerPurchaseNotice("success", "  GROUP_PACK_6 ") === PARTNER_PURCHASE_SUCCESS, "checkout tier ignores case and space")
assert(partnerPurchaseNotice("success", "not-a-plan") === null, "unknown tier does not confirm")
assert(partnerPurchaseNotice("cancel", "group_pack_6") === null, "a non-success status does not confirm")
assert(partnerPurchaseNotice("canceled", "featured") === PARTNER_PURCHASE_CANCELED, "canceled featured shows the canceled notice")
assert(partnerPurchaseNotice("canceled", null) === PARTNER_PURCHASE_CANCELED, "canceled with no tier shows the canceled notice")
assert(partnerPurchaseNotice("canceled", "not-a-plan") === PARTNER_PURCHASE_CANCELED, "canceled with an unknown tier still shows the notice")
assert(partnerPurchaseNotice("success", "featured") === PARTNER_PURCHASE_SUCCESS, "success still confirms after the canceled notice")
assert(!PARTNER_PURCHASE_SUCCESS.includes("\u2014"), "success message has no em dash")
assert(!PARTNER_PURCHASE_CANCELED.includes("\u2014") && !PARTNER_PURCHASE_CANCELED.includes("\u2013"), "canceled message has no dash")
assert(partnerPage.includes('id="partner-faq"'), "partner FAQ heading has the canceled-banner anchor")
const purchaseNotice = sourceFile("../components/partner-query-notes.tsx")
assert(purchaseNotice.includes("partnerPurchaseNotice"), "partner page success state uses the tier map")
assert(PARTNER_CLAIM_PATH === "/claim", "canceled banner claim path")
assert(PARTNER_FAQ_HASH === "#partner-faq", "canceled banner FAQ hash")
assert(purchaseNotice.includes("PARTNER_CLAIM_PATH"), "canceled banner links to the free claim")
assert(purchaseNotice.includes("PARTNER_FAQ_HASH"), "canceled banner links to the FAQ")
assert(purchaseNotice.includes("PARTNER_INQUIRY_EMAIL"), "canceled banner links to the partner inbox")

if (process.exitCode) {
  console.error("\nPartner-status tests failed")
} else {
  console.log("\nPartner-status tests passed")
}
