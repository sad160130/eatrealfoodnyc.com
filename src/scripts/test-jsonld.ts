import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  buildBreadcrumbList,
  buildHubItemList,
  buildRestaurantSchema,
  dohmhInspectionDataset,
  siteGraph,
  stateCode,
} from "../lib/schema"
import { guideAuthors } from "../lib/founders"
import { removedListingDestination } from "../lib/removed-listings"
import { stripReviewMarkup } from "../lib/review-text"
import { extractJsonLd, validateJsonLd, validateVisibleHtml } from "../lib/validate-jsonld"

assert.equal(stripReviewMarkup("Fries, OMG!!<br>The Beyond"), "Fries, OMG!! The Beyond")
assert.equal(stripReviewMarkup("A&lt;br&gt;B"), "A B")
assert.equal(stateCode("New York"), "NY")
assert.equal(stateCode("ny"), "NY")

const restaurant = buildRestaurantSchema({
  name: "Joe's Pizza",
  slug: "joes-pizza",
  address: "7 Carmine St",
  city: "New York",
  state: "NY",
  latitude: 40.73,
  longitude: -74.0,
  phone: "212-555-0100",
  website: "https://example.com",
  type: "Pizza",
  rating: 4.6,
  reviews: 120,
  inspection_grade: "A",
  inspection_score: 9,
  photo: "https://example.com/photo.jpg",
  working_hours: JSON.stringify({ Monday: ["8AM-11PM"] }),
  updated_at: "2026-03-02T00:00:00.000Z",
})
assert.equal(restaurant["@type"], "Restaurant")
assert.equal(restaurant.telephone, "+12125550100")
assert.equal(restaurant.address.streetAddress, "7 Carmine St")
assert.equal(restaurant.address.addressRegion, "NY")
assert.equal(restaurant.image, "https://example.com/photo.jpg")
assert.equal("logo" in restaurant, false)
const branded = buildRestaurantSchema({
  name: "Soom Soom",
  slug: "soom-soom-formerly-tamam",
  address: "1108 Lexington Ave",
  city: "New York",
  state: "NY",
  latitude: 40.77,
  longitude: -73.96,
  phone: null,
  website: null,
  type: null,
  rating: null,
  reviews: null,
  inspection_grade: "A",
  updated_at: "2026-12-09T00:00:00.000Z",
  photo: "https://example.com/storefront.jpg",
})
const brandedLogo = branded.logo as { "@type": string; url: string; caption: string; width: number; height: number }
assert.equal(brandedLogo["@type"], "ImageObject")
assert.equal(brandedLogo.caption, "Soom Soom logo")
assert.match(brandedLogo.url, /\/logos\/soom-soom\.jpg$/)
assert.equal(brandedLogo.width, 150)
assert.equal(brandedLogo.height, 150)
type BrandedImage =
  | string
  | { "@type": string; url: string; width: number; height: number; caption: string; description?: string }
const brandedImages = branded.image as BrandedImage[]
const expectedDishes = [
  {
    file: "soom-soom-catering.jpg",
    width: 1600,
    height: 1066,
    alt: "Soom Soom catering spread with hummus, falafel, pita, salads, dips and pickles",
  },
  {
    file: "soom-soom-hummus-eggplant.jpg",
    width: 1600,
    height: 1066,
    alt: "Soom Soom hummus with roasted eggplant and toasted pita",
  },
  {
    file: "soom-soom-falafel-pita.jpg",
    width: 1600,
    height: 1076,
    alt: "Soom Soom falafel pita with salad, pickles and two dipping sauces",
  },
]
assert.equal(brandedImages.length, 5)
for (const [index, expected] of expectedDishes.entries()) {
  const dish = brandedImages[index]
  assert.ok(dish && typeof dish !== "string")
  assert.equal(dish["@type"], "ImageObject")
  assert.equal(dish.url.endsWith(`/images/restaurants/soom-soom-formerly-tamam/${expected.file}`), true)
  assert.equal(dish.width, expected.width)
  assert.equal(dish.height, expected.height)
  assert.equal(dish.caption, "Photos courtesy of Soom Soom")
  assert.equal(dish.description, expected.alt)
}
assert.equal(brandedImages[3], "https://example.com/storefront.jpg")
assert.deepEqual(brandedImages[4], brandedLogo)
const brandedNoPhoto = buildRestaurantSchema({
  name: "Soom Soom",
  slug: "soom-soom-formerly-tamam",
  address: "1108 Lexington Ave",
  city: "New York",
  state: "NY",
  latitude: 40.77,
  longitude: -73.96,
  phone: null,
  website: null,
  type: null,
  rating: null,
  reviews: null,
  inspection_grade: "A",
  updated_at: "2026-12-09T00:00:00.000Z",
  photo: null,
})
const noPhotoImages = brandedNoPhoto.image as BrandedImage[]
assert.equal(noPhotoImages.length, 4)
assert.equal(noPhotoImages[0] && typeof noPhotoImages[0] !== "string" && noPhotoImages[0].description, expectedDishes[0].alt)
assert.equal(noPhotoImages[1] && typeof noPhotoImages[1] !== "string" && noPhotoImages[1].description, expectedDishes[1].alt)
assert.equal(noPhotoImages[2] && typeof noPhotoImages[2] !== "string" && noPhotoImages[2].description, expectedDishes[2].alt)
assert.deepEqual(noPhotoImages[3], brandedNoPhoto.logo)
assert.deepEqual(brandedNoPhoto.logo, brandedLogo)
assert.equal(restaurant.openingHoursSpecification?.[0]?.opens, "08:00")
assert.equal(restaurant.openingHoursSpecification?.[0]?.closes, "23:00")
assert.equal("aggregateRating" in restaurant, false)
assert.equal("review" in restaurant, false)
assert.ok(restaurant.additionalProperty.some((property) => property.value === "NYC DOHMH Grade A"))
assert.ok(restaurant.additionalProperty.some((property) => property.value === 9))
assert.equal(siteGraph()["@graph"][0].name, "Eat Real Food NYC")
assert.deepEqual(siteGraph()["@graph"][0].sameAs, ["https://www.youtube.com/@EatRealFoodNYC"])
const organization = siteGraph()["@graph"][0]
assert.deepEqual(
  Object.keys(organization).sort(),
  ["@id", "@type", "contactPoint", "email", "founder", "logo", "name", "sameAs", "url"],
)
assert.equal(organization.logo["@type"], "ImageObject")
assert.equal(organization.contactPoint["@type"], "ContactPoint")
assert.equal(JSON.parse(JSON.stringify(siteGraph()))["@graph"][0]["@type"], "Organization")
const brandFields = ["area" + "Served", "knows" + "About"]
function sourceFiles(dir: string): string[] {
  const found: string[] = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) found.push(...sourceFiles(path))
    else if (name.endsWith(".ts") || name.endsWith(".tsx")) found.push(path)
  }
  return found
}
const srcRoot = fileURLToPath(new URL("..", import.meta.url))
for (const folder of ["app", "components", "lib", "data", "config"]) {
  for (const file of sourceFiles(join(srcRoot, folder))) {
    const text = readFileSync(file, "utf8")
    for (const field of brandFields) {
      assert.equal(text.includes(field), false, `${file} includes ${field}`)
    }
  }
}
const basedOn = dohmhInspectionDataset("43nn-pn8j")
assert.equal(basedOn.description.length > 0, true)
assert.equal(basedOn.url, "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j")
assert.equal(basedOn.license, "https://www.nyc.gov/home/terms-of-use.page")
assert.equal(basedOn.creator["@type"], "Organization")
assert.equal(basedOn.publisher["@type"], "Organization")
assert.equal(basedOn.publisher.name, "NYC Department of Health and Mental Hygiene")
assert.deepEqual(
  validateJsonLd([{ "@type": "Dataset", name: "Hub", description: "Hub rows.", url: "https://www.eatrealfoodnyc.com/nyc/manhattan/healthy-restaurants", license: "https://creativecommons.org/licenses/by/4.0/", creator: { "@type": "Organization", name: "Eat Real Food NYC" }, isBasedOn: basedOn }], ["Dataset"]),
  []
)
const founders = siteGraph()["@graph"][0].founder
assert.equal(founders[0].name, "Snket Desai")
assert.equal(founders[1].name, "Rohan Kadam")
assert.equal(founders[0].jobTitle, "Co-founder")
assert.equal(founders[1].jobTitle, "Co-founder")
assert.equal(founders[0].url, "https://www.eatrealfoodnyc.com/about/team")
assert.equal(founders[0].alternateName, "Sanket Desai")
assert.deepEqual(founders[0].sameAs, [
  "https://github.com/sad160130",
  "https://www.youtube.com/@EatRealFoodNYC",
])
assert.equal(founders[1].sameAs, "https://www.linkedin.com/in/rohan-kadam-176922204")
assert.equal(organization.email, "partner@eatrealfoodnyc.com")
assert.equal("foundingDate" in organization, false)
const authors = guideAuthors()
assert.equal(authors[0].name, "Snket Desai")
assert.equal(authors[1].name, "Rohan Kadam")
assert.equal("sameAs" in authors[0], false)
assert.equal("sameAs" in authors[1], false)
assert.equal(removedListingDestination({ borough: "Queens" }), "/nyc/queens/healthy-restaurants")
assert.equal(removedListingDestination({ borough: "Queens", neighborhood: "Flushing" }), "/nyc/queens/flushing/healthy-restaurants")
assert.equal(removedListingDestination({ borough: "" }), null)

const unrated = buildRestaurantSchema({
  name: "No Reviews",
  slug: "no-reviews",
  address: "1 Main St",
  latitude: null,
  longitude: null,
  phone: null,
  website: null,
  type: null,
  rating: 4,
  reviews: 0,
  inspection_grade: null,
  updated_at: "2026-01-01T00:00:00.000Z",
})
assert.equal("aggregateRating" in unrated, false)
assert.equal("telephone" in unrated, false)
assert.equal("servesCuisine" in JSON.parse(JSON.stringify(unrated)), false)

const list = buildHubItemList({
  name: "Healthy Restaurants in SoHo",
  description: "2 healthy restaurants in SoHo",
  siteUrl: "https://www.eatrealfoodnyc.com",
  restaurants: [
    { name: "A", slug: "a", rating: 4.5, reviews: 10 },
    { name: "B", slug: "b", rating: 5, reviews: 0 },
  ],
})
assert.equal(list.numberOfItems, 2)
assert.equal("aggregateRating" in list.itemListElement[0].item, false)
assert.equal("aggregateRating" in list.itemListElement[1].item, false)

const crumbs = buildBreadcrumbList([
  { name: "Eat Real Food NYC", path: "/" },
  { name: "Guides", path: "/guides" },
])
const site = siteGraph()
const html = `
  <h1>Joe's Pizza</h1>
  <a href="/nyc/manhattan/soho/healthy-restaurants">healthy restaurants in SoHo</a>
  <link rel="canonical" href="https://www.eatrealfoodnyc.com/restaurants/joes-pizza" />
  <title>Joe's Pizza | Grade A | Eat Real Food NYC</title>
  <meta name="description" content="Joe's Pizza in SoHo." />
  <script type="application/ld+json">${JSON.stringify(site)}</script>
  <script type="application/ld+json">${JSON.stringify(restaurant)}</script>
  <script type="application/ld+json">${JSON.stringify(crumbs)}</script>
  <script type="application/ld+json">${JSON.stringify(list)}</script>
`
const nodes = extractJsonLd(html)
const issues = [
  ...validateJsonLd(nodes, ["Organization", "WebSite", "Restaurant", "BreadcrumbList", "ItemList"]),
  ...validateVisibleHtml(html, ["Joe's Pizza", "healthy restaurants in SoHo", "rel=\"canonical\"", "name=\"description\""]),
]
assert.deepEqual(issues, [], JSON.stringify(issues, null, 2))

const broken = validateJsonLd(
  [{ "@type": "ItemList", numberOfItems: 3, itemListElement: [] }],
  ["Restaurant"]
)
assert.ok(broken.some((issue) => issue.message.includes("Missing Restaurant")))
assert.ok(broken.some((issue) => issue.message.includes("numberOfItems")))

console.log("json-ld validation tests passed")
