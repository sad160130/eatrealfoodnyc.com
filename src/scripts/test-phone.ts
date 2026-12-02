import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { formatRestaurantPhone, restaurantTelephone } from "../lib/phone"
import { buildRestaurantSchema } from "../lib/schema"

const soom = {
  display: "(212) 639-1818",
  telHref: "tel:+12126391818",
  e164: "+12126391818",
}

const parsed = [
  "12126391818",
  "2126391818",
  "+12126391818",
  "+1 212 639 1818",
  "+1 (212) 639-1818",
  "1-212-639-1818",
  "1 (212) 639-1818",
  "(212) 639-1818",
  "212-639-1818",
  "212.639.1818",
  "212 639 1818",
  "  12126391818  ",
]

for (const input of parsed) {
  assert.deepEqual(formatRestaurantPhone(input), soom, input)
  assert.equal(restaurantTelephone(input), "+12126391818", input)
}

const unchanged = [
  "",
  "   ",
  "123",
  "639-1818",
  "0123456789",
  "11234567890",
  "121263918181",
  "+44 20 7946 0958",
  "212-639-1818 ext 4",
  "call the restaurant",
  "(212) 639-1818 x12",
]

for (const input of unchanged) {
  const phone = formatRestaurantPhone(input)
  assert.equal(phone.display, input, input)
  assert.equal(phone.telHref, `tel:${input}`, input)
  assert.equal(phone.e164, null, input)
  if (input) assert.equal(restaurantTelephone(input), input, input)
}

assert.deepEqual(formatRestaurantPhone(null), { display: "", telHref: "tel:", e164: null })
assert.deepEqual(formatRestaurantPhone(undefined), { display: "", telHref: "tel:", e164: null })

const schema = buildRestaurantSchema({
  name: "Soom Soom",
  slug: "soom-soom-formerly-tamam",
  address: "1 Main St",
  latitude: 40.7,
  longitude: -74,
  phone: "12126391818",
  website: null,
  type: null,
  rating: null,
  reviews: 0,
  inspection_grade: "A",
  updated_at: "2026-12-01T00:00:00.000Z",
})
assert.equal(schema.telephone, "+12126391818")

const messy = buildRestaurantSchema({
  name: "Messy",
  slug: "messy",
  address: "1 Main St",
  latitude: null,
  longitude: null,
  phone: "not-a-number",
  website: null,
  type: null,
  rating: null,
  reviews: 0,
  inspection_grade: null,
  updated_at: "2026-12-01T00:00:00.000Z",
})
assert.equal(messy.telephone, "not-a-number")

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const links = readFileSync(new URL("../components/tracked-external-link.tsx", import.meta.url), "utf8")
assert.match(page, /formatRestaurantPhone/)
assert.match(page, /placement="hero"/)
assert.match(page, /placement="contact"/)
assert.equal(page.includes("tel:${restaurant.phone}"), false)
assert.match(links, /track\("call_click", \{ slug, placement \}\)/)
assert.match(links, /track\("outbound_website_click"\)|onTrack\("outbound_website_click"\)/)
assert.match(links, /onTrack\("directions_click"\)/)

console.log("phone format tests passed")
