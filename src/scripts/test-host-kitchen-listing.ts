import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildRestaurantSchema } from "../lib/schema"
import { restaurantFaqs } from "../lib/restaurant-faq"
import { DESCRIPTION_MAX, TITLE_MAX, restaurantListingDescription, restaurantListingTitle } from "../lib/seo-titles"
import {
  HEAVY_PLATE,
  HOST_KITCHEN_CARD_NOTE,
  heavyPlateAbout,
  hostKitchenNote,
} from "../lib/host-kitchen"
import { HEAVY_PLATE_PHOTO_CREDIT, HEAVY_PLATE_PHOTOS } from "../lib/heavy-plate-photos"
import permit from "../data/heavy-plate-host-permit.json"

const about = heavyPlateAbout()
assert.match(about, /Wonder delivery and pickup brand/)
assert.match(about, /800 Third Avenue, New York, NY 10022/)
assert.match(about, /CAMIS 50156850/)
assert.match(about, /Grade A, score 11/)
assert.match(about, /Pre-permit \(Operational\) \/ Initial Inspection/)
assert.match(about, /October 2, 2025/)
assert.match(about, /hearty grain bowls and loaded burritos/)
assert.doesNotMatch(about, /The Heavy Plate holds/)
assert.doesNotMatch(about, /The Heavy Plate was inspected/)
assert.doesNotMatch(about, /9293766473/)
assert.doesNotMatch(about, /Tapas/)

const note = hostKitchenNote(HEAVY_PLATE.slug)
assert.ok(note)
assert.equal(note.violations.length, 3)
assert.match(note.violations.find((row) => row.code === "04N")?.summary ?? "", /associated with \(FRSA\)/)
assert.equal(hostKitchenNote("wonder-upper-west-side"), null)

const faqs = restaurantFaqs({
  name: HEAVY_PLATE.name,
  grade: "A",
  score: 11,
  inspectionDate: HEAVY_PLATE.inspection_date,
  address: HEAVY_PLATE.address,
  neighborhood: HEAVY_PLATE.neighborhood,
  borough: HEAVY_PLATE.borough,
  dietaryTags: null,
  workingHours: null,
  rating: null,
  reviews: 0,
  dataMonth: "November 2026",
  nearby: [],
  inspectionAttribution: HEAVY_PLATE.inspection_attribution,
  inspectionCamis: HEAVY_PLATE.inspection_camis,
  inspectionPermitDba: HEAVY_PLATE.inspection_permit_dba,
  menuUrl: HEAVY_PLATE.website,
  instagramUrl: HEAVY_PLATE.instagram,
})
assert.deepEqual(
  faqs.map((faq) => faq.question),
  [
    "What is the grade?",
    "Whose permit is it?",
    "Where do they cook?",
    "How do I order?",
    "When was the kitchen last inspected?",
    "What does a score of 11 mean?",
    "Is The Heavy Plate clean?",
  ]
)
const clean = faqs.find((faq) => faq.question === "Is The Heavy Plate clean?")
assert.ok(clean)
assert.match(clean.answer, /host kitchen permit/)
assert.match(clean.answer, /not a verdict that the restaurant is clean/)
assert.doesNotMatch(clean.answer, /The Heavy Plate holds/)
assert.match(faqs[0].answer, /CAMIS 50156850/)
assert.match(faqs[0].answer, /does not hold that grade under its own name/)
assert.match(faqs[3].answer, /wonder\.com\/order\/upper-west-side\/the-heavy-plate-midtown-east/)
assert.match(faqs[3].answer, /instagram\.com\/theheavy\.plate/)
assert.doesNotMatch(faqs.map((faq) => faq.answer).join(" "), /9293766473/)

const schema = buildRestaurantSchema({
  name: HEAVY_PLATE.name,
  slug: HEAVY_PLATE.slug,
  address: HEAVY_PLATE.address,
  street: HEAVY_PLATE.street,
  city: HEAVY_PLATE.city,
  state: HEAVY_PLATE.state,
  latitude: HEAVY_PLATE.latitude,
  longitude: HEAVY_PLATE.longitude,
  phone: null,
  website: HEAVY_PLATE.website,
  company_instagram: HEAVY_PLATE.instagram,
  type: null,
  rating: null,
  reviews: 0,
  inspection_grade: "A",
  inspection_score: 11,
  inspection_date: HEAVY_PLATE.inspection_date,
  inspection_camis: HEAVY_PLATE.inspection_camis,
  inspection_permit_dba: HEAVY_PLATE.inspection_permit_dba,
  inspection_attribution: HEAVY_PLATE.inspection_attribution,
  updated_at: "2026-11-30T00:00:00.000Z",
})
assert.equal(schema.address.streetAddress, "800 Third Avenue")
assert.equal(schema.address.postalCode, "10022")
assert.deepEqual(schema.sameAs, [HEAVY_PLATE.website, HEAVY_PLATE.instagram])
assert.equal("servesCuisine" in schema, false)
assert.equal("telephone" in schema, false)
assert.equal("image" in schema, true)
const images = schema.image as Array<{ url: string; contentUrl?: string }>
assert.ok(images.some((image) => image.url.endsWith("/the-heavyweight-steak-bowl.webp")))
assert.ok(images.some((image) => image.url.endsWith("/double-smoke-carnitas-bowl.webp")))
assert.ok(images.some((image) => image.url.endsWith("/logo-square-light.webp")))
assert.equal(schema.logo.url.endsWith("/logo-square-light.webp"), true)
assert.equal(schema.logo.contentUrl.endsWith("/logo-square-light.svg"), true)
assert.doesNotMatch(JSON.stringify(schema.image), /128/)
assert.equal("openingHoursSpecification" in schema, false)
assert.ok(schema.additionalProperty.some((row) => row.value === "NYC DOHMH Grade A (inspected under host kitchen permit)"))
assert.ok(schema.additionalProperty.some((row) => row.name === "Host kitchen permit CAMIS" && row.value === "50156850"))
assert.ok(schema.additionalProperty.some((row) => row.name === "Host kitchen permit DBA" && row.value === "WONDER"))
assert.equal(permit.camis, "50156850")
assert.equal(permit.score, 11)

const title = restaurantListingTitle({
  name: HEAVY_PLATE.name,
  neighborhood: HEAVY_PLATE.neighborhood,
  borough: HEAVY_PLATE.borough,
  grade: "A",
  inspectionDate: HEAVY_PLATE.inspection_date,
  type: null,
  snapshot: new Date("2026-11-30T00:00:00.000Z"),
  rating: null,
  reviews: 0,
  hostPermit: true,
})
assert.ok(title.length <= TITLE_MAX, title)
assert.equal(title, "The Heavy Plate Reviews & Grade A, Host Kitchen")
assert.doesNotMatch(title, /Host permit/)
assert.doesNotMatch(title, /The Heavy Plate holds/)

const description = restaurantListingDescription({
  name: HEAVY_PLATE.name,
  type: null,
  address: HEAVY_PLATE.address,
  neighborhood: HEAVY_PLATE.neighborhood,
  borough: HEAVY_PLATE.borough,
  grade: "A",
  score: 11,
  inspectionDate: HEAVY_PLATE.inspection_date,
  snapshot: new Date("2026-11-30T00:00:00.000Z"),
  rating: null,
  reviews: 0,
  tags: [],
  hostPermit: { camis: "50156850", dba: "WONDER" },
})
assert.ok(description.length <= DESCRIPTION_MAX, `${description.length}: ${description}`)
assert.match(description, /host kitchen permit WONDER, CAMIS 50156850/)
assert.doesNotMatch(description, /The Heavy Plate holds/)

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const card = readFileSync(new URL("../components/restaurant-card.tsx", import.meta.url), "utf8")
const photos = readFileSync(new URL("../components/heavy-plate-photos.tsx", import.meta.url), "utf8")
assert.equal(HEAVY_PLATE_PHOTO_CREDIT, "Photos courtesy of The Heavy Plate")
assert.match(photos, /HEAVY_PLATE_PHOTO_CREDIT/)
assert.equal(HEAVY_PLATE_PHOTOS.hero.width, 512)
assert.equal(HEAVY_PLATE_PHOTOS.hero.height, 341)
assert.equal(HEAVY_PLATE_PHOTOS.second.width, 512)
assert.equal(HEAVY_PLATE_PHOTOS.logo.display, 160)
assert.match(HEAVY_PLATE_PHOTOS.hero.src, /the-heavyweight-steak-bowl\.webp/)
assert.match(HEAVY_PLATE_PHOTOS.second.src, /double-smoke-carnitas-bowl\.webp/)
assert.match(HEAVY_PLATE_PHOTOS.logo.src, /logo-square-light\.webp/)
assert.match(HEAVY_PLATE_PHOTOS.logo.svg, /logo-square-light\.svg/)
assert.doesNotMatch(photos, /campfire-steak|golden-tofu|firehouse|smoky-barbacoa|smokey-barbacoa/)
assert.match(page, /HeavyPlatePhotos/)
assert.match(page, /inspected under host kitchen permit/)
assert.match(page, /Sources/)
assert.equal(HOST_KITCHEN_CARD_NOTE, "inspected under host kitchen permit")
assert.match(card, /HOST_KITCHEN_CARD_NOTE/)
assert.doesNotMatch(page, /9293766473/)
assert.equal(HEAVY_PLATE.inspection_attribution, "inspected_under_host_kitchen_permit")

console.log("host kitchen listing tests passed")
