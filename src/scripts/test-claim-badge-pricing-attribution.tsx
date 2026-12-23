import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import PublisherAttribution from "../components/publisher-attribution"
import {
  FIRST_TEN_BODY,
  FIRST_TEN_HEADING,
  PARTNER_TIERS,
  partnerTierPrice,
  partnerTierPriceSentence,
} from "../config/partner-tiers"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import {
  PUBLISHER_ATTRIBUTION_PATHS,
  showsPublisherAttribution,
} from "../lib/publisher-attribution"

const EM = "\u2014"
const EN = "\u2013"

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

const attributionHtml = renderToStaticMarkup(<PublisherAttribution />)
assert.match(attributionHtml, /Published by Eat Real Food NYC/)
assert.match(attributionHtml, /Snket Desai and Rohan Kadam/)
assert.match(attributionHtml, /NYC Department of Health \(DOHMH\) restaurant inspection records/)
assert.match(attributionHtml, /href="\/about\/team"/)
assert.match(attributionHtml, /href="\/about\/editorial-standards"/)
assert.equal(attributionHtml.includes(EM), false)
assert.equal(attributionHtml.includes(EN), false)

assert.deepEqual([...PUBLISHER_ATTRIBUTION_PATHS], [
  "/",
  "/healthy-restaurants/low-calorie",
  "/healthy-restaurants/halal",
  "/nyc/staten-island/healthy-restaurants",
  "/nyc/queens/healthy-restaurants",
  "/nyc/brooklyn/healthy-restaurants",
  "/nyc/manhattan/soho/restaurants",
])

for (const path of PUBLISHER_ATTRIBUTION_PATHS) {
  assert.equal(showsPublisherAttribution(path), true, path)
}
for (const path of CTR_TEST_PATHS) {
  assert.equal(showsPublisherAttribution(path), false, path)
}
assert.equal(showsPublisherAttribution("/nyc/manhattan/healthy-restaurants"), false)
assert.equal(showsPublisherAttribution("/nyc/bronx/healthy-restaurants"), false)
assert.equal(showsPublisherAttribution("/healthy-restaurants/vegan"), false)
assert.equal(showsPublisherAttribution("/nyc/manhattan/hells-kitchen/restaurants"), false)

const home = read("../app/page.tsx")
const borough = read("../app/nyc/[borough]/healthy-restaurants/page.tsx")
const diet = read("../app/healthy-restaurants/[diet-type]/page.tsx")
const neighborhoodList = read("../components/neighborhood-restaurant-list.tsx")
const claim = read("../app/claim/page.tsx")
const badge = read("../app/badge/page.tsx")
const pricing = read("../components/claim-badge-partner-pricing.tsx")
assert.match(home, /showsPublisherAttribution\("\/"\)/)
assert.match(home, /<PublisherAttribution \/>/)
assert.match(home, /Real data\. Official grades\./)
assert.doesNotMatch(home, /Real data\. No bylines\./)
assert.match(borough, /showsPublisherAttribution\(`\/nyc\/\$\{boroughSlug\}\/healthy-restaurants`\)/)
assert.match(diet, /showsPublisherAttribution\(`\/healthy-restaurants\/\$\{tag\}`\)/)
assert.match(neighborhoodList, /showsPublisherAttribution\(neighborhoodIndexPath\(borough, neighborhood\)\)/)
assert.match(neighborhoodList, /page === 1 && showsPublisherAttribution/)

assert.match(claim, /<ClaimForm /)
assert.match(claim, /<ClaimBadgePartnerPricing /)
assert.ok(claim.indexOf("<ClaimForm ") < claim.indexOf("<ClaimBadgePartnerPricing "))
assert.match(claim, /index: false/)
assert.match(badge, /Free Grade A badge/)
assert.match(badge, /<ClaimBadgePartnerPricing /)
assert.match(badge, /<InlinePartnerPricing /)
assert.ok(badge.indexOf("Claim your free listing") < badge.indexOf("<ClaimBadgePartnerPricing "))
assert.ok(badge.indexOf("<ClaimBadgePartnerPricing ") < badge.indexOf("<InlinePartnerPricing "))

assert.match(pricing, /getPublishedDirectoryCounts/)
assert.match(pricing, /partnerTierPriceSentence/)
assert.match(pricing, /href="\/partner-with-us"/)
assert.match(pricing, /href="\/partner-with-us#first-10-paying-accounts"/)
assert.match(pricing, /href=\{`\/partner-with-us#\$\{tier\.id\}`\}/)
assert.equal(pricing.includes(EM), false)
assert.equal(pricing.includes(EN), false)
assert.equal(claim.includes(EM), false)
assert.equal(badge.includes(EM), false)

assert.equal(PARTNER_TIERS[0].name, "Featured")
assert.equal(partnerTierPrice(PARTNER_TIERS[0]), "$49/month")
assert.equal(PARTNER_TIERS[1].name, "Spotlight")
assert.equal(partnerTierPrice(PARTNER_TIERS[1]), "$149/month")
assert.equal(PARTNER_TIERS[2].name, "Neighborhood Sponsor")
assert.equal(partnerTierPrice(PARTNER_TIERS[2]), "$299/month")
assert.equal(
  partnerTierPriceSentence(),
  "Featured is $49 a month, Spotlight is $149 a month, and Neighborhood Sponsor is $299 a month"
)
assert.equal(FIRST_TEN_HEADING, "First 10 paying accounts")
assert.match(FIRST_TEN_BODY, /first month is refundable on request/)
assert.match(FIRST_TEN_BODY, /locked for 12 months/)

const team = read("../app/about/team/page.tsx")
const editorial = read("../app/about/editorial-standards/page.tsx")
assert.match(team, /path: "\/about\/team"/)
assert.match(editorial, /path: "\/about\/editorial-standards"/)

console.log("claim, badge, and publisher attribution tests passed")
