import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { impression404Redirects } from "../lib/impression-404-redirects"
import {
  CONFIG_NEIGHBORHOOD_HUB_REDIRECTS,
  isRedirectedNeighborhoodHubPath,
  redirectedNeighborhoodHubPaths,
} from "../lib/neighborhood-hub-redirects"

const SOUNDVIEW_HUB = "/nyc/bronx/soundview/healthy-restaurants"
const FORDHAM_HUB = "/nyc/bronx/fordham/healthy-restaurants"
const FLATIRON_BARE = "/nyc/manhattan/flatiron"
const FLATIRON_HUB = "/nyc/manhattan/flatiron-district/healthy-restaurants"
const PARTNER_URL = "https://www.eatrealfoodnyc.com/partner-with-us"

assert.equal(
  impression404Redirects().some((row) => row.source === SOUNDVIEW_HUB),
  false,
  "Soundview hub is no longer redirected to the Bronx hub",
)
assert.equal(isRedirectedNeighborhoodHubPath(SOUNDVIEW_HUB), false)
assert.equal(isRedirectedNeighborhoodHubPath(FORDHAM_HUB), true)
assert.equal(redirectedNeighborhoodHubPaths().has(FORDHAM_HUB), true)
assert.equal(
  CONFIG_NEIGHBORHOOD_HUB_REDIRECTS[0]?.destination,
  "/nyc/bronx/healthy-restaurants",
)

const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /isRedirectedNeighborhoodHubPath/)
assert.match(sitemap, /hood\.count >= NEIGHBORHOOD_HUB_MIN_RESTAURANTS/)

const boroughHub = readFileSync(
  new URL("../app/nyc/[borough]/healthy-restaurants/page.tsx", import.meta.url),
  "utf8",
)
assert.match(boroughHub, /getBuiltNeighborhoodHubs/)
assert.match(boroughHub, /hubExists\(neighborhood\)/)

const htmlSitemap = readFileSync(
  new URL("../app/sitemap/boroughs/[borough]/page.tsx", import.meta.url),
  "utf8",
)
assert.match(htmlSitemap, /isRedirectedNeighborhoodHub/)

const nextConfig = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8")
assert.match(
  nextConfig,
  /source: "\/nyc\/manhattan\/flatiron", destination: "\/nyc\/manhattan\/flatiron-district\/healthy-restaurants"/,
)
assert.doesNotMatch(
  nextConfig,
  /source: "\/nyc\/manhattan\/flatiron", destination: "\/nyc\/manhattan\/flatiron-district"/,
)
assert.match(
  nextConfig,
  /source: "\/nyc\/manhattan\/hell-s-kitchen", destination: "\/nyc\/manhattan\/hells-kitchen\/healthy-restaurants"/,
)
assert.match(nextConfig, /CONFIG_NEIGHBORHOOD_HUB_REDIRECTS/)

const partner = readFileSync(new URL("../app/partner-with-us/page.tsx", import.meta.url), "utf8")
assert.match(partner, /openGraph:/)
assert.match(partner, /url: getCanonicalUrl\("\/partner-with-us"\)/)
assert.equal(PARTNER_URL, "https://www.eatrealfoodnyc.com/partner-with-us")
assert.equal(FLATIRON_BARE.endsWith("/flatiron"), true)
assert.equal(FLATIRON_HUB.endsWith("/healthy-restaurants"), true)

console.log("weekly audit fix tests passed")
