import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import QueensNeighborhoodPages from "../components/queens-neighborhood-pages"
import AstoriaHalalGradeAAnswer from "../components/astoria-halal-grade-a-answer"
import ClaimSuccessPartnerNextStep, { CLAIM_PARTNER_HREF } from "../components/claim-success-partner-next-step"
import { DOHMH_DATASET } from "../config/data-product"
import { PARTNER_TIERS, partnerTierPrice } from "../config/partner-tiers"
import {
  ASTORIA_HALAL_PATH,
  ASTORIA_HALAL_QUESTION,
  astoriaHalalGradeANamedListings,
  isAstoriaHalalAnswerScope,
} from "../lib/astoria-halal-answer"
import { isCtrTestPath } from "../lib/page-freshness"
import {
  queensDietHrefCount,
  queensGradeAHrefCount,
  queensHubLinksAllowed,
  queensNeighborhoodPageRows,
  type QueensHubListing,
} from "../lib/queens-hub-links"

const EM = "\u2014"
const EN = "\u2013"

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

function gradeA(partial: Partial<QueensHubListing> & Pick<QueensHubListing, "slug" | "neighborhood">): QueensHubListing {
  return {
    dietary_tags: null,
    inspection_grade: "A",
    inspection_score: 8,
    inspection_date: "9/5/2026",
    inspection_camis: "99900001",
    latest_inspection_date: null,
    latest_inspection_score: null,
    ...partial,
  }
}

const queensListings: QueensHubListing[] = [
  ...Array.from({ length: 5 }, (_, index) =>
    gradeA({ slug: `astoria-a-${index}`, neighborhood: "Astoria", dietary_tags: "halal" }),
  ),
  gradeA({ slug: "astoria-veg", neighborhood: "Astoria", dietary_tags: "vegetarian", inspection_grade: "B" }),
  ...Array.from({ length: 4 }, (_, index) =>
    gradeA({
      slug: `astoria-veg-${index}`,
      neighborhood: "Astoria",
      dietary_tags: "vegetarian",
      inspection_grade: "B",
    }),
  ),
  ...Array.from({ length: 4 }, (_, index) =>
    gradeA({ slug: `kew-a-${index}`, neighborhood: "Kew Gardens" }),
  ),
  gradeA({ slug: "jajaja-mexicana-lower", neighborhood: "Astoria", dietary_tags: "halal" }),
  gradeA({ slug: "flushing-a-0", neighborhood: "Flushing" }),
]

const rows = queensNeighborhoodPageRows(queensListings)
const astoria = rows.find((row) => row.neighborhood === "Astoria")
assert.ok(astoria)
assert.equal(astoria.gradeACount, 5)
assert.equal(astoria.gradeAHref, "/nyc/queens/astoria/grade-a-restaurants")
assert.deepEqual(
  astoria.dietLinks.map((link) => link.href).sort(),
  ["/nyc/queens/astoria/halal-restaurants", "/nyc/queens/astoria/vegetarian-restaurants"],
)
assert.equal(rows.some((row) => row.neighborhood === "Kew Gardens"), false)
assert.equal(rows.some((row) => row.neighborhood === "Flushing"), false)
assert.equal(queensGradeAHrefCount(rows), 1)
assert.equal(queensDietHrefCount(rows), 2)
assert.equal(queensHubLinksAllowed("/nyc/queens/healthy-restaurants"), true)
assert.equal(queensHubLinksAllowed("/nyc/manhattan/healthy-restaurants"), false)
assert.equal(isCtrTestPath("/nyc/manhattan/healthy-restaurants"), true)

const queensHtml = renderToStaticMarkup(
  <QueensNeighborhoodPages
    path="/nyc/queens/healthy-restaurants"
    listings={queensListings}
    dataDate="December 22, 2026"
  />,
)
assert.match(queensHtml, /Grade A restaurants in Astoria/)
assert.match(queensHtml, /href="\/nyc\/queens\/astoria\/grade-a-restaurants"/)
assert.match(queensHtml, /href="\/nyc\/queens\/astoria\/halal-restaurants"/)
assert.match(queensHtml, /href="\/nyc\/queens\/astoria\/vegetarian-restaurants"/)
assert.match(queensHtml, /Halal restaurants in Astoria/)
assert.match(queensHtml, /December 22, 2026/)
assert.match(queensHtml, new RegExp(DOHMH_DATASET.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
assert.equal(queensHtml.includes("/nyc/queens/kew-gardens/grade-a-restaurants"), false)
assert.equal(queensHtml.includes("/nyc/queens/flushing/grade-a-restaurants"), false)
assert.equal(queensHtml.includes(EM), false)
assert.equal(queensHtml.includes(EN), false)
assert.equal(
  renderToStaticMarkup(
    <QueensNeighborhoodPages path="/nyc/brooklyn/healthy-restaurants" listings={queensListings} dataDate={null} />,
  ),
  "",
)

assert.equal(
  isAstoriaHalalAnswerScope({ boroughName: "Queens", neighborhoodName: "Astoria", tag: "halal" }),
  true,
)
assert.equal(
  isAstoriaHalalAnswerScope({ boroughName: "Queens", neighborhoodName: "Astoria", tag: "vegetarian" }),
  false,
)
assert.equal(
  isAstoriaHalalAnswerScope({ boroughName: "Manhattan", neighborhoodName: "SoHo", tag: "halal" }),
  false,
)

const astoriaHalal = [
  {
    slug: "no-camis-grade-a",
    name: "No Camis Grill",
    address: "1 30th Avenue, Astoria, NY",
    inspection_grade: "A",
    inspection_score: 7,
    inspection_date: "9/5/2026",
    inspection_camis: null,
  },
  {
    slug: "flaming-grill-fixture",
    name: "Flaming Grill",
    address: "35-07 Ditmars Blvd, Astoria, NY",
    inspection_grade: "A",
    inspection_score: 3,
    inspection_date: "9/5/2026",
    inspection_camis: "99900011",
  },
  {
    slug: "pending-halal",
    name: "Pending Spot",
    address: "2 30th Avenue, Astoria, NY",
    inspection_grade: "Z",
    inspection_score: 20,
    inspection_date: "9/1/2026",
    inspection_camis: "99900012",
  },
  {
    slug: "casa-galicia-fixture",
    name: "Casa Galicia",
    address: "Astoria, NY",
    inspection_grade: "A",
    inspection_score: 13,
    inspection_date: "6/25/2026",
    inspection_camis: "99900013",
  },
  {
    slug: "aliada-fixture",
    name: "Aliada",
    address: "Astoria, NY",
    inspection_grade: "A",
    inspection_score: 12,
    inspection_date: "12/7/2026",
    inspection_camis: "99900014",
  },
  {
    slug: "fourth-grade-a",
    name: "Fourth Place",
    address: "Astoria, NY",
    inspection_grade: "A",
    inspection_score: 9,
    inspection_date: "4/27/2026",
    inspection_camis: "99900015",
  },
]
const named = astoriaHalalGradeANamedListings(astoriaHalal)
assert.deepEqual(
  named.map((row) => row.slug),
  ["flaming-grill-fixture", "casa-galicia-fixture", "aliada-fixture"],
)
assert.equal(named[0]?.camis, "99900011")
assert.equal(named[0]?.inspectionDate, "September 5, 2026")
assert.equal(named.some((row) => row.slug === "no-camis-grade-a"), false)

const answerHtml = renderToStaticMarkup(
  <AstoriaHalalGradeAAnswer
    boroughName="Queens"
    neighborhoodName="Astoria"
    tag="halal"
    path={ASTORIA_HALAL_PATH}
    listings={astoriaHalal}
    nameCounts={new Map()}
    dataDate="December 7, 2026"
  />,
)
assert.match(answerHtml, new RegExp(ASTORIA_HALAL_QUESTION.replace(/[?]/g, "\\?")))
assert.match(answerHtml, /href="\/restaurants\/flaming-grill-fixture"/)
assert.match(answerHtml, /CAMIS 99900011/)
assert.match(answerHtml, /September 5, 2026/)
assert.match(answerHtml, /December 7, 2026/)
assert.match(answerHtml, /5 of 6 published halal restaurants in Astoria/)
assert.equal(answerHtml.includes("No Camis Grill"), false)
assert.equal(answerHtml.includes("FAQPage"), false)
assert.equal(answerHtml.includes(EM), false)
assert.equal(answerHtml.includes(EN), false)
assert.equal(
  renderToStaticMarkup(
    <AstoriaHalalGradeAAnswer
      boroughName="Queens"
      neighborhoodName="Astoria"
      tag="vegetarian"
      path="/nyc/queens/astoria/vegetarian-restaurants"
      listings={astoriaHalal}
      nameCounts={new Map()}
      dataDate="December 7, 2026"
    />,
  ),
  "",
)

const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
const sponsor = PARTNER_TIERS.find((tier) => tier.id === "neighborhood-sponsor")
assert.ok(featured && sponsor)
const claimHtml = renderToStaticMarkup(
  <ClaimSuccessPartnerNextStep restaurantSlug="flaming-grill" restaurantName="Flaming Grill" />,
)
assert.match(claimHtml, /Claiming stays free/)
assert.match(claimHtml, /Partner label beside the restaurant name in the heading, lists, search, and the map/)
assert.equal(claimHtml.includes(`Featured is optional at ${partnerTierPrice(featured)}`), true)
assert.equal(claimHtml.includes(`Neighborhood Sponsor is ${partnerTierPrice(sponsor)}`), true)
assert.match(claimHtml, /First 10 paying accounts get a 30-day refundable first month and a 12-month price lock/)
assert.match(claimHtml, /href="\/restaurants\/flaming-grill"/)
assert.match(claimHtml, new RegExp(CLAIM_PARTNER_HREF.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
assert.match(claimHtml, /Payment never changes an official grade or a ranking/)
assert.equal(claimHtml.includes(EM), false)
assert.equal(claimHtml.includes(EN), false)

const boroughPage = read("../app/nyc/[borough]/healthy-restaurants/page.tsx")
const dietHub = read("../components/neighborhood-diet-hub.tsx")
const claimForm = read("../components/claim-form.tsx")
assert.match(boroughPage, /QueensNeighborhoodPages/)
assert.match(boroughPage, /boroughSlug === "queens"/)
const metadataFn = boroughPage.slice(
  boroughPage.indexOf("export async function generateMetadata"),
  boroughPage.indexOf("export default async function BoroughPage"),
)
assert.equal(metadataFn.includes("QueensNeighborhoodPages"), false)
assert.match(metadataFn, /boroughHubTitle/)
assert.match(dietHub, /AstoriaHalalGradeAAnswer/)
assert.match(claimForm, /ClaimSuccessPartnerNextStep/)
assert.match(claimForm, /data.ignored === true/)
assert.equal(read("../app/nyc/[borough]/healthy-restaurants/page.tsx").includes("QueensNeighborhoodPages"), true)
assert.equal(isCtrTestPath("/nyc/queens/astoria/halal-restaurants"), false)

console.log("queens seo, astoria halal answer, and claim next-step tests passed")
