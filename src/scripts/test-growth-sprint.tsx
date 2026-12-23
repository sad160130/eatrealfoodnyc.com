import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import InlinePartnerPricing from "../components/inline-partner-pricing"
import UpperEastSideGradeAAnswer, {
  GRADE_A_POINTS_DEFINITION,
  isUpperEastSideGradeAScope,
  upperEastSideGradeAFaqs,
} from "../components/upper-east-side-grade-a"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import { neighborhoodGradeAContentUpdatedIso } from "../lib/grade-a-freshness"
import { DATA_PRODUCT } from "../config/data-product"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

assert.equal(isUpperEastSideGradeAScope({ boroughName: "Manhattan", neighborhoodName: "Upper East Side", page: 1 }), true)
assert.equal(isUpperEastSideGradeAScope({ boroughName: "Manhattan", neighborhoodName: "Upper East Side", page: 2 }), false)
assert.equal(isUpperEastSideGradeAScope({ boroughName: "Manhattan", neighborhoodName: "SoHo", page: 1 }), false)
assert.equal(neighborhoodGradeAContentUpdatedIso("Manhattan", "Upper East Side"), "2026-12-23")
assert.equal(neighborhoodGradeAContentUpdatedIso("Brooklyn", "Williamsburg"), "2026-12-04")

const faqs = upperEastSideGradeAFaqs(29, "December 14, 2026")
assert.match(faqs[0].answer, /0 to 13 violation points/)
assert.match(faqs[0].answer, /43nn-pn8j/)
assert.match(faqs[1].answer, /29 published operational restaurants/)
assert.equal(GRADE_A_POINTS_DEFINITION.includes(EM), false)
assert.equal(GRADE_A_POINTS_DEFINITION.includes(EN), false)

const uesHtml = renderToStaticMarkup(
  <UpperEastSideGradeAAnswer
    count={2}
    asOf="December 14, 2026"
    nameCounts={new Map()}
    listings={[
      {
        slug: "java-girl",
        name: "Java Girl",
        address: "348 E 66th St, New York, NY 10065",
        inspection_grade: "A",
        inspection_score: 5,
        inspection_date: "8/4/2026",
      },
      {
        slug: "afghan-kebab-house",
        name: "Afghan Kebab House",
        address: "1448 1st Ave, New York, NY 10021",
        inspection_grade: "A",
        inspection_score: 2,
        inspection_date: "3/25/2026",
      },
    ]}
  />
)
assert.match(uesHtml, /Upper East Side has 2 published restaurants/)
assert.match(uesHtml, /0 to 13 violation points on the latest graded inspection/)
assert.match(uesHtml, /43nn-pn8j/)
assert.match(uesHtml, /Grade A score/)
assert.match(uesHtml, /Afghan Kebab House/)
assert.match(uesHtml, /Java Girl/)
assert.equal(uesHtml.includes("afterIntro"), false)
assert.match(uesHtml, /1448 1st Ave/)
assert.equal(uesHtml.includes(EM), false)
assert.equal(uesHtml.includes(EN), false)

const pricingHtml = renderToStaticMarkup(
  <InlinePartnerPricing
    showComplianceWeekly
    lead="The Monday email stays the Compliance Weekly offer."
  />
)
assert.match(pricingHtml, /Featured Partner/)
assert.match(pricingHtml, /\$49\/month/)
assert.match(pricingHtml, /Neighborhood Sponsor/)
assert.match(pricingHtml, /\$299\/month/)
assert.match(pricingHtml, /1 exclusive slot per neighborhood/)
assert.match(pricingHtml, /Group Pack, 6 locations/)
assert.match(pricingHtml, /\$249\/month/)
assert.match(pricingHtml, /Group Pack, 12 locations/)
assert.match(pricingHtml, /\$449\/month/)
assert.match(pricingHtml, /First 10 paying accounts/)
assert.match(pricingHtml, /href="\/partner-with-us"/)
assert.match(pricingHtml, new RegExp(`\\$${DATA_PRODUCT.priceMonthlyUsd}/month`))
assert.match(pricingHtml, new RegExp(`\\$${DATA_PRODUCT.priceYearlyUsd}/year`))
assert.equal(pricingHtml.includes(EM), false)
assert.equal(pricingHtml.includes(EN), false)

const dataPage = read("../app/data/page.tsx")
const badgePage = read("../app/badge/page.tsx")
const hub = read("../components/grade-a-hub.tsx")
const gradesGuide = read("../app/guides/nyc-health-grades-explained/page.tsx")
assert.match(dataPage, /<InlinePartnerPricing/)
assert.match(dataPage, /showComplianceWeekly/)
assert.match(dataPage, /priceMonthlyUsd/)
assert.match(badgePage, /<InlinePartnerPricing/)
assert.match(hub, /UpperEastSideGradeAAnswer/)
assert.match(hub, /isUpperEastSideGradeAScope/)
assert.equal(gradesGuide.includes("UpperEastSideGradeAAnswer"), false)
assert.equal(gradesGuide.includes("InlinePartnerPricing"), false)

for (const path of CTR_TEST_PATHS) {
  assert.equal(path.includes("upper-east-side/grade-a"), false, path)
}

const changed = [
  "../app/data/page.tsx",
  "../app/badge/page.tsx",
  "../components/inline-partner-pricing.tsx",
  "../components/upper-east-side-grade-a.tsx",
  "../components/partner-checkout-form.tsx",
  "../components/partner-tier-cards.tsx",
  "../components/grade-a-hub.tsx",
  "../lib/partner-checkout.ts",
  "../app/api/partner-checkout/route.ts",
  "../lib/grade-a-freshness.ts",
]
for (const file of changed) {
  const source = read(file)
  assert.equal(source.includes(EM), false, file)
  assert.equal(source.includes(EN), false, file)
  assert.equal(source.includes("&" + "mdash;"), false, file)
  assert.equal(source.includes("&" + "ndash;"), false, file)
}

console.log("growth sprint tests passed")
