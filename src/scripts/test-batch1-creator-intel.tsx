import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ClaimQrBlock from "../components/claim-qr-block"
import GradeACuisineLinks from "../components/grade-a-cuisine-links"
import {
  claimQrRedirectPath,
  claimQrTargetUrl,
  claimSlugFromSearch,
  listingClaimQrAllowed,
  listingProvenanceAllowed,
} from "../lib/claim-qr"
import {
  GRADE_A_CUISINE_STARTERS,
  gradeACuisineHeading,
  gradeACuisinePath,
  gradeACuisineStaticParams,
  resolveGradeACuisineStarter,
} from "../lib/grade-a-cuisine"
import { qrSvgMarkup } from "../lib/qr-svg"
import { CTR_TEST_PATHS, isCtrTestPath } from "../lib/page-freshness"
import { neighborhoodToSlug } from "../lib/utils"
import { fitTitle } from "../lib/seo-titles"

const EM = String.fromCharCode(0x2014)
const EN = String.fromCharCode(0x2013)

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

function assertNoDashes(label: string, value: string) {
  assert.equal(value.includes(EM), false, label)
  assert.equal(value.includes(EN), false, label)
}

assert.equal(CTR_TEST_PATHS.length, 12)
assert.equal(GRADE_A_CUISINE_STARTERS.length, 5)

for (const starter of GRADE_A_CUISINE_STARTERS) {
  const path = gradeACuisinePath(starter)
  const segments = path.split("/").filter(Boolean)
  assert.equal(segments.length, 3, path)
  assert.equal(segments[0], "grade-a")
  assert.equal(isCtrTestPath(path), false, path)
  assert.equal(path.includes("/nyc/manhattan/healthy-restaurants"), false)
  const resolved = resolveGradeACuisineStarter(neighborhoodToSlug(starter.neighborhood), starter.cuisine)
  assert.deepEqual(resolved, starter)
  const title = fitTitle([gradeACuisineHeading(starter)], { allowBrand: false })
  assert.ok(title.length <= 60, title)
  assertNoDashes(path, title)
  assertNoDashes(path, gradeACuisineHeading(starter))
}

assert.deepEqual(
  gradeACuisineStaticParams().map((row) => `/grade-a/${row.neighborhood}/${row.cuisine}`).sort(),
  GRADE_A_CUISINE_STARTERS.map((starter) => gradeACuisinePath(starter)).sort()
)

assert.equal(resolveGradeACuisineStarter("astoria", "pizza"), null)
assert.equal(claimQrTargetUrl("sweetgreen"), "https://www.eatrealfoodnyc.com/go/claim/sweetgreen")
assert.equal(
  claimQrRedirectPath("sweetgreen"),
  "/claim?restaurant=sweetgreen&utm_source=qr&utm_medium=desktop-card"
)
assert.equal(claimSlugFromSearch({ restaurant: "sweetgreen", r: "other" }), "sweetgreen")
assert.equal(claimSlugFromSearch({ r: "sweetgreen" }), "sweetgreen")

assert.equal(listingClaimQrAllowed({ slug: "sweetgreen" }), true)
assert.equal(listingClaimQrAllowed({ slug: "sweetgreen", isVerified: true }), false)
assert.equal(listingProvenanceAllowed("sweetgreen"), true)

const frozenRestaurantSlugs = CTR_TEST_PATHS.filter((path) => path.startsWith("/restaurants/")).map(
  (path) => path.slice("/restaurants/".length)
)
assert.equal(frozenRestaurantSlugs.length, 9)
for (const slug of frozenRestaurantSlugs) {
  assert.equal(listingClaimQrAllowed({ slug }), false, slug)
  assert.equal(listingProvenanceAllowed(slug), false, slug)
  assert.equal(renderToStaticMarkup(<ClaimQrBlock slug={slug} />), "")
}

const qrHtml = renderToStaticMarkup(<ClaimQrBlock slug="sweetgreen" />)
assert.match(qrHtml, /Scan on your phone to claim this listing/)
assert.match(qrHtml, /hidden/)
assert.match(qrHtml, /md:flex/)
assert.match(qrHtml, /<svg /)
assert.equal(renderToStaticMarkup(<ClaimQrBlock slug="sweetgreen" isVerified />), "")
assertNoDashes("qr html", qrHtml)

const svg = qrSvgMarkup(claimQrTargetUrl("sweetgreen"))
assert.match(svg, /<svg /)
assertNoDashes("qr svg", svg)

const cityLinks = renderToStaticMarkup(<GradeACuisineLinks citywide />)
for (const starter of GRADE_A_CUISINE_STARTERS) {
  assert.match(cityLinks, new RegExp(`href="${gradeACuisinePath(starter)}"`))
  assert.match(cityLinks, new RegExp(gradeACuisineHeading(starter).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace("'", "(?:'|&#x27;)")))
}
assertNoDashes("city links", cityLinks)
assert.match(cityLinks, /Grade A/)
assert.equal(/\bbest\b/i.test(cityLinks), false)
assert.equal(/\bsafe\b/i.test(cityLinks), false)
assert.equal(/\btasty\b/i.test(cityLinks), false)

const astoriaLinks = renderToStaticMarkup(
  <GradeACuisineLinks borough="Queens" neighborhood="Astoria" />
)
assert.match(astoriaLinks, /href="\/grade-a\/astoria\/greek"/)
assert.equal(astoriaLinks.includes("/grade-a/kensington/kosher"), false)

const listingPage = read("../app/restaurants/[slug]/page.tsx")
assert.match(listingPage, /<ClaimQrBlock slug=\{restaurant\.slug\} isVerified=\{restaurant\.isVerified\} \/>/)
assert.match(listingPage, /listingProvenanceAllowed\(restaurant\.slug\)/)
assert.match(listingPage, /<DirectoryProvenance correctionHref="\/contact" \/>/)
assert.equal(listingPage.includes("generateMetadata"), true)

const claimPage = read("../app/claim/page.tsx")
assert.match(claimPage, /restaurant\?: string/)
assert.match(claimPage, /restaurant\?\.trim\(\) \|\| r\?\.trim\(\)/)

const redirectRoute = read("../app/go/claim/[slug]/route.ts")
assert.match(redirectRoute, /claimQrRedirectPath/)
assert.match(redirectRoute, /302/)

const cuisinePage = read("../app/grade-a/[neighborhood]/[cuisine]/page.tsx")
assert.match(cuisinePage, /CollectionPage/)
assert.match(cuisinePage, /buildHubItemList/)
assert.match(cuisinePage, /<DirectoryProvenance /)
assert.match(cuisinePage, /NYC DOHMH Grade A/)
assert.equal(/\bbest\b/i.test(cuisinePage), false)
assert.equal(/\bsafe\b/i.test(cuisinePage), false)
assertNoDashes("cuisine page", cuisinePage)

const provenance = read("../components/directory-provenance.tsx")
assert.match(provenance, /NYC DOHMH Restaurant Inspection Results, dataset/)
assert.match(provenance, /NYC Open Data public record/)
assert.match(provenance, /Retrieval\/Sync date/)
assert.match(provenance, /Report an issue/)
assertNoDashes("provenance", provenance)

const sitemap = read("../app/sitemap.ts")
assert.match(sitemap, /gradeACuisinePages/)
assert.match(sitemap, /GRADE_A_CUISINE_STARTERS/)

const gradeAHub = read("../components/grade-a-hub.tsx")
assert.match(gradeAHub, /<GradeACuisineLinks/)

const homepage = read("../app/page.tsx")
assert.match(homepage, /href: "\/healthy-restaurants\/grade-a"/)

const newFiles = [
  "../lib/claim-qr.ts",
  "../lib/qr-svg.ts",
  "../lib/grade-a-cuisine.ts",
  "../components/claim-qr-block.tsx",
  "../components/directory-provenance.tsx",
  "../components/grade-a-cuisine-links.tsx",
  "../app/go/claim/[slug]/route.ts",
  "../app/grade-a/[neighborhood]/[cuisine]/page.tsx",
]
for (const file of newFiles) {
  assertNoDashes(file, read(file))
}

console.log("batch 1 creator-intel checks passed")
