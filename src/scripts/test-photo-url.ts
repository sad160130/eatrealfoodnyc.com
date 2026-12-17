import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildRestaurantSchema } from "../lib/schema"
import {
  keepsGooglePhotoHint,
  listingRecordPhoto,
  usablePhotoUrl,
  withUsablePhoto,
} from "../lib/photo-url"
import { WEEKLY_PICKS_EXCLUDED_SLUGS } from "../lib/weekly-grade-a-picks"

const GOOGLE = "https://lh3.googleusercontent.com/gps-cs-s/AHVAweqYlPCB6mp_example"
const LOCAL = "/images/restaurants/soom-soom-formerly-tamam/soom-soom-falafel-pita.jpg"
const OTHER = "https://static.wixstatic.com/media/example.jpg"
const SQUARESPACE = "https://static1.squarespace.com/static/example.jpg"

assert.equal(usablePhotoUrl(null), null)
assert.equal(usablePhotoUrl(undefined), null)
assert.equal(usablePhotoUrl(""), null)
assert.equal(usablePhotoUrl("   "), null)
assert.equal(usablePhotoUrl("not a url"), null)
assert.equal(usablePhotoUrl("javascript:alert(1)"), null)
assert.equal(usablePhotoUrl("ftp://example.com/a.jpg"), null)
assert.equal(usablePhotoUrl(GOOGLE), null)
assert.equal(usablePhotoUrl("https://lh5.googleusercontent.com/p/abc"), null)
assert.equal(usablePhotoUrl("https://googleusercontent.com/a"), null)
assert.equal(usablePhotoUrl("https://LH3.GOOGLEUSERCONTENT.COM/a"), null)
assert.equal(usablePhotoUrl("https://lh3.googleusercontent.com./a"), null)
assert.equal(usablePhotoUrl("//lh3.googleusercontent.com/a"), null)
assert.equal(usablePhotoUrl("https://notgoogleusercontent.com/a"), "https://notgoogleusercontent.com/a")
assert.equal(usablePhotoUrl("https://lh3.googleusercontent.com.evil.com/a"), "https://lh3.googleusercontent.com.evil.com/a")
assert.equal(usablePhotoUrl(LOCAL), LOCAL)
assert.equal(usablePhotoUrl(OTHER), OTHER)
assert.equal(usablePhotoUrl(SQUARESPACE), SQUARESPACE)
assert.equal(usablePhotoUrl(`  ${OTHER}  `), OTHER)

assert.equal(listingRecordPhoto("gunbae", GOOGLE), null)
assert.equal(listingRecordPhoto("akino", GOOGLE), GOOGLE)
assert.equal(listingRecordPhoto("akino", OTHER), OTHER)
assert.equal(listingRecordPhoto("annapurna-bhavan", null), null)
assert.equal(listingRecordPhoto("nyc-health-grades-explained", GOOGLE), GOOGLE)
assert.equal(listingRecordPhoto("healthy-breakfast-nyc", LOCAL), LOCAL)

assert.deepEqual(withUsablePhoto({ slug: "gunbae", photo: GOOGLE }), { slug: "gunbae", photo: null })
assert.deepEqual(withUsablePhoto({ slug: "akino", photo: OTHER }), { slug: "akino", photo: OTHER })

assert.equal(keepsGooglePhotoHint("/restaurants/akino"), true)
assert.equal(keepsGooglePhotoHint("/restaurants/gunbae"), false)
assert.equal(keepsGooglePhotoHint("/restaurants/midnight-express-diner"), false)
assert.equal(keepsGooglePhotoHint("/restaurants/boca-chicken-cafe"), false)
assert.equal(keepsGooglePhotoHint("/guides/nyc-health-grades-explained"), true)
assert.equal(keepsGooglePhotoHint("/guides/healthy-breakfast-nyc"), true)
assert.equal(keepsGooglePhotoHint("/guides/vegan-nyc-borough-guide"), false)
assert.equal(keepsGooglePhotoHint("/"), false)
assert.equal(keepsGooglePhotoHint(null), false)

const required = [
  "annapurna-bhavan",
  "charcoal-grill-modern-buffet",
  "tonys-di-napoli",
  "bonys-fidi-deli",
  "boon-dee-moo-ka-ta-thai-bbq",
  "overthrow-hospitality",
  "akino",
  "nomad",
  "astro",
  "nyc-health-grades-explained",
  "healthy-breakfast-nyc",
]
assert.deepEqual([...WEEKLY_PICKS_EXCLUDED_SLUGS], required)
for (const slug of required) {
  assert.equal(keepsGooglePhotoHint(`/restaurants/${slug}`) || keepsGooglePhotoHint(`/guides/${slug}`), true, slug)
}

const base = {
  name: "Example",
  address: "1 Main St",
  city: "New York",
  state: "NY",
  latitude: 40.7,
  longitude: -74.0,
  phone: null,
  website: null,
  type: null,
  rating: null,
  reviews: null,
  inspection_grade: "A",
  updated_at: "2026-12-17T00:00:00.000Z",
}

const dropped = buildRestaurantSchema({ ...base, slug: "gunbae", photo: GOOGLE })
assert.equal("image" in dropped, false)

const kept = buildRestaurantSchema({ ...base, slug: "akino", photo: GOOGLE })
assert.equal(kept.image, GOOGLE)

const local = buildRestaurantSchema({ ...base, slug: "gunbae", photo: LOCAL })
assert.equal(local.image, LOCAL)

const other = buildRestaurantSchema({ ...base, slug: "midnight-express-diner", photo: OTHER })
assert.equal(other.image, OTHER)

const grades = readFileSync(new URL("../app/guides/nyc-health-grades-explained/page.tsx", import.meta.url), "utf8")
const breakfast = readFileSync(new URL("../app/guides/healthy-breakfast-nyc/page.tsx", import.meta.url), "utf8")
assert.equal(grades.includes("usablePhotoUrl"), false)
assert.equal(grades.includes("listingRecordPhoto"), false)
assert.equal(breakfast.includes("usablePhotoUrl"), false)
assert.equal(breakfast.includes("listingRecordPhoto"), false)

const listing = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(listing, /listingRecordPhoto\(/)
assert.match(listing, /usablePhotoUrl\(/)

console.log("photo url tests passed")
