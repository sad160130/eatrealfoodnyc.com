import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { GUIDES } from "../config/guides"
import bestRatedData from "../data/best-rated-restaurants"
import { CITYWIDE_RESTAURANT_GRADES } from "../data/citywide-restaurant-grades"
import { percentOneDecimal } from "../lib/citywide-grades"
import { calorieMenuParts, lowCalorieNearMeFaqs, NYC_CALORIE_MENU_ANSWER } from "../lib/hub-copy"
import { formatInspectionMonth, gradeAHubTitle } from "../lib/seo-titles"
import { displayListingName, streetFromAddress } from "../lib/listing-display-name"
import {
  DESCRIPTION_MAX,
  GUIDE_DESCRIPTIONS,
  TITLE_CAP,
  TITLE_MAX,
  boroughTitle,
  breakfastGuideDescription,
  breakfastGuideTitle,
  buildPipeTitle,
  dietCtrDescription,
  dietCtrTitle,
  dietTitle,
  HEALTH_GRADES_GUIDE_DESCRIPTION,
  HEALTH_GRADES_GUIDE_TITLE,
  healthGradesGuideDescription,
  healthGradesGuideTitle,
  hubMetaDescription,
  kosherGuideDescription,
  kosherGuideTitle,
  kosherHealthGradesDescription,
  kosherHealthGradesTitle,
  kosherNeighborhoodTitle,
  lateNightGuideDescription,
  lateNightGuideTitle,
  neighborhoodTitle,
  renderedTitleLength,
  restaurantMetaDescription,
  clipListingTitle,
  dietHubTitle,
  dietBoroughHubTitle,
  statenIslandHealthyTitle,
  statenIslandHealthyDescription,
  halalHubTitle,
  halalHubDescription,
  sohoHalalTitle,
  sohoHalalDescription,
  LOW_CALORIE_NEAR_ME_LEAD,
  lowCalorieNearMeDescription,
  lowCalorieNearMeTitle,
  gradeAPageDescription,
  gradeAPagedTitle,
  boroughHubTitle,
  CTR_LISTING_PREFERENCE,
  ctrListingDescription,
  ctrListingPreference,
  ctrListingTitle,
  manhattanHubDescription,
  listingQueryDescription,
  listingQueryTitle,
  listingSnippetOverride,
  BONY_FIDI_LISTING_SLUG,
  BONY_FIDI_LISTING_TITLE,
  restaurantListingDescription,
  restaurantListingTitle,
  REVIEWS_INTENT_SLUGS,
  reviewsIntentDescription,
  reviewsIntentSnippet,
  reviewsIntentTitle,
  uninspectedReviewsDescription,
  uninspectedReviewsTitle,
  restaurantTitle,
  withBrand,
} from "../lib/seo-titles"

function expectWithin(label: string, inner: string) {
  const rendered = withBrand(inner)
  assert.ok(
    rendered.length <= TITLE_MAX,
    `${label} is ${rendered.length} chars: ${rendered}`
  )
  assert.ok(rendered.endsWith("| Eat Real Food NYC"), `${label} missing brand: ${rendered}`)
  assert.equal(renderedTitleLength(inner), rendered.length)
}

// Keyword stays first. Benefit is present only when it fits.
const soho = neighborhoodTitle("SoHo", 12)
expectWithin("SoHo", soho)
assert.ok(soho.startsWith("Healthy Restaurants"), soho)
assert.ok(soho.includes("12 Grade A"), soho)

const williamsburg = neighborhoodTitle("Williamsburg", 40)
expectWithin("Williamsburg", williamsburg)
assert.ok(williamsburg.startsWith("Healthy Restaurants"), williamsburg)

const longHood = neighborhoodTitle("Bedford-Stuyvesant", 8)
expectWithin("Bedford-Stuyvesant", longHood)
assert.ok(longHood.startsWith("Healthy Restaurants"), longHood)

const noGrade = neighborhoodTitle("SoHo", 0)
expectWithin("SoHo no grade", noGrade)
assert.ok(!noGrade.includes("Grade"), noGrade)

const vegan = dietTitle("Vegan", 80)
expectWithin("vegan", vegan)
assert.ok(vegan.startsWith("Vegan"), vegan)
assert.ok(vegan.includes("80 Grade A"), vegan)

const none = dietTitle("Paleo", 0)
expectWithin("paleo", none)
assert.ok(!none.includes("Grade"), none)

expectWithin("manhattan", boroughTitle("Manhattan", 400))
expectWithin("combo", dietTitle("Gluten-Free", 4))

const graded = restaurantTitle({
  name: "Joe's Pizza",
  inspectionGrade: "A",
  inspectionDate: "2026-03-02",
  neighborhood: "SoHo",
})
expectWithin("joe", graded)
assert.ok(graded.startsWith("Joe's Pizza"), graded)
assert.ok(graded.includes("Grade A"), graded)
assert.ok(graded.includes("Mar 2026"), graded)

const ungraded = restaurantTitle({
  name: "Corner Spot",
  inspectionGrade: null,
  inspectionDate: null,
  neighborhood: "Astoria",
})
expectWithin("ungraded", ungraded)
assert.ok(!ungraded.includes("Grade"), ungraded)
assert.ok(ungraded.includes("Astoria"), ungraded)

const longName = restaurantTitle({
  name: "The Extremely Long Restaurant Name That Goes On And On Forever",
  inspectionGrade: "B",
  inspectionDate: "2025-11-01",
  neighborhood: "Washington Heights",
})
expectWithin("long name", longName)
assert.ok(longName.startsWith("The Extremely"), longName)

const badDate = restaurantTitle({
  name: "Date Missing",
  inspectionGrade: "A",
  inspectionDate: "not-a-date",
  neighborhood: "Chelsea",
})
expectWithin("bad date", badDate)
assert.ok(badDate.includes("Grade A"), badDate)
assert.ok(!badDate.toLowerCase().includes("not-a-date"), badDate)
assert.equal(formatInspectionMonth("not-a-date"), null)
assert.equal(formatInspectionMonth(null), null)

const desc = hubMetaDescription({
  count: 18,
  place: "SoHo, Manhattan",
  gradeA: 0,
  latestMonth: null,
})
assert.ok(desc.length <= DESCRIPTION_MAX, desc)
assert.ok(!desc.includes("Grade A"), desc)
assert.ok(desc.includes("18"), desc)

const gradedDesc = restaurantMetaDescription({
  name: "Joe's Pizza",
  neighborhood: "SoHo",
  borough: "Manhattan",
  inspectionGrade: "A",
  inspectionScore: 9,
  inspectionDate: "2026-03-02",
  tags: ["Vegetarian"],
})
assert.ok(gradedDesc.length <= DESCRIPTION_MAX, gradedDesc)
assert.ok(gradedDesc.includes("score 9"), gradedDesc)
assert.ok(gradedDesc.includes("Mar 2026"), gradedDesc)

const missingDesc = restaurantMetaDescription({
  name: "No Grade Cafe",
  neighborhood: null,
  borough: null,
  inspectionGrade: null,
  inspectionScore: null,
  inspectionDate: null,
  tags: [],
})
assert.ok(missingDesc.includes("No NYC DOHMH grade is matched"), missingDesc)
assert.ok(!missingDesc.includes("Grade A"), missingDesc)

for (const guide of GUIDES) {
  const branded = withBrand(guide.metaTitle)
  if (branded.length <= TITLE_MAX) expectWithin(guide.slug, guide.metaTitle)
  else assert.ok(guide.metaTitle.length <= TITLE_MAX, `${guide.slug} title ${guide.metaTitle.length}: ${guide.metaTitle}`)
  assert.ok(guide.metaTitle.split("|")[0].trim().length > 0, guide.slug)
  const description = GUIDE_DESCRIPTIONS[guide.slug]
  if (!description) continue
  assert.equal(guide.description, description, `${guide.slug} description drifted`)
  assert.ok(description.length <= DESCRIPTION_MAX, `${guide.slug} description ${description.length}`)
  assert.ok(!/every (restaurant|spot|listing) verified/i.test(description), description)
}

// A benefit that cannot fit is omitted rather than pushing the title over 60.
const tight = buildPipeTitle("Healthy Restaurants in Williamsburg", "400 Grade A")
expectWithin("tight", tight)
assert.ok(!tight.includes("400"), tight)

const counts = [0, 1, 9, 10, 99, 100, 112, 116, 200, 412, 999, 1000, 1816, 2212, 3952, 8835]
const hoods = [0, 1, 5, 12, 99, 100, 112, 116, 200]

function expectCtr(label: string, title: string, description: string) {
  assert.ok(title.length <= TITLE_MAX, `${label} title ${title.length}: ${title}`)
  assert.ok(title.length > 0, label)
  assert.ok(/NYC/i.test(title), `${label} title missing NYC: ${title}`)
  assert.ok(description.length >= 140 && description.length <= 155, `${label} description ${description.length}: ${description}`)
  assert.ok(/official NYC DOHMH/i.test(description), `${label} description missing DOHMH: ${description}`)
  assert.ok(!description.includes("…"), description)
}

for (const gradeA of counts) {
  for (const earlyOpeners of counts) {
    const breakfastTitle = breakfastGuideTitle(gradeA)
    const breakfastDescription = breakfastGuideDescription({ earlyOpeners, gradeA })
    assert.ok(breakfastTitle.startsWith("Healthy Breakfast Near Me"), breakfastTitle)
    assert.match(breakfastTitle, /NYC/)
    assert.ok(breakfastTitle.length <= TITLE_MAX, `${breakfastTitle.length}: ${breakfastTitle}`)
    assert.ok(breakfastDescription.length >= 135 && breakfastDescription.length <= 155, `${breakfastDescription.length}: ${breakfastDescription}`)
    assert.ok(!breakfastDescription.includes("…"), breakfastDescription)
    assert.equal(breakfastTitle.includes("\u2014"), false)
    assert.equal(breakfastTitle.includes("\u2013"), false)
    assert.equal(breakfastDescription.includes("\u2014"), false)
    assert.equal(breakfastDescription.includes("\u2013"), false)
    assert.match(breakfastDescription, /healthy breakfast near me/i)
    assert.match(breakfastDescription, /NYC/)
    assert.match(breakfastDescription, /8 AM/)
    assert.match(breakfastDescription, /neighborhood/i)
    assert.match(breakfastDescription, /NYC Health Department/)
    assert.doesNotMatch(breakfastDescription, /\bbest\b/i)
    assert.doesNotMatch(breakfastDescription, /\bsafe\b/i)
    if (gradeA > 0) {
      assert.ok(breakfastTitle.length >= 48 && breakfastTitle.length <= 58, `${breakfastTitle.length}: ${breakfastTitle}`)
      assert.match(breakfastDescription, /Grade A/)
      assert.match(breakfastDescription, new RegExp(gradeA.toLocaleString("en-US")))
      assert.match(breakfastTitle, /Grade A/)
      assert.match(breakfastTitle, /by 8 AM/)
      assert.match(breakfastTitle, new RegExp(gradeA.toLocaleString("en-US")))
    }
  }
}
const nearMeSnippet = breakfastGuideDescription({
  earlyOpeners: 442,
  gradeA: 281,
  boroughName: "Manhattan",
  boroughGradeA: 160,
  neighborhoodName: "Midtown",
  neighborhoodGradeA: 26,
})
assert.equal(
  nearMeSnippet,
  "Healthy breakfast near me in NYC: 281 Grade A restaurants open by 8 AM on weekdays. Midtown has 26 Grade A. Official NYC Health Department grades.",
)
assert.ok(nearMeSnippet.length >= 135 && nearMeSnippet.length <= 155, String(nearMeSnippet.length))
assert.equal(
  breakfastGuideTitle(276),
  "Healthy Breakfast Near Me in NYC: 276 Grade A by 8 AM",
)
assert.equal(breakfastGuideTitle(276).length, 53)
assert.equal(breakfastGuideTitle(276).length <= TITLE_MAX, true)
assert.equal(breakfastGuideTitle(321), "Healthy Breakfast Near Me in NYC: 321 Grade A by 8 AM")
assert.equal(breakfastGuideTitle(0), "Healthy Breakfast Near Me in NYC")
const datedBreakfast = breakfastGuideDescription({
  earlyOpeners: 442,
  gradeA: 276,
  boroughName: "Manhattan",
  boroughGradeA: 156,
  updatedLabel: "Updated December 4, 2026.",
})
assert.equal(
  datedBreakfast,
  "Healthy breakfast near me in NYC: 276 Grade A restaurants open by 8 AM on weekdays. Manhattan has 156 Grade A. Official NYC Health Department grades.",
)
assert.ok(datedBreakfast.length >= 135 && datedBreakfast.length <= 155, String(datedBreakfast.length))
const longNeighborhood = breakfastGuideDescription({
  earlyOpeners: 442,
  gradeA: 281,
  boroughName: "Staten Island",
  boroughGradeA: 5,
  neighborhoodName: "A Very Long Neighborhood Name That Will Not Fit In The Snippet",
  neighborhoodGradeA: 3,
})
assert.ok(longNeighborhood.length >= 135 && longNeighborhood.length <= 155, `${longNeighborhood.length}: ${longNeighborhood}`)
assert.match(longNeighborhood, /Staten Island/)
assert.doesNotMatch(longNeighborhood, /Very Long Neighborhood/)
assert.match(breakfastGuideDescription({ earlyOpeners: 1, gradeA: 1 }), /1 Grade A restaurant open/)
assert.equal(
  GUIDE_DESCRIPTIONS["healthy-breakfast-nyc"],
  "Healthy breakfast near me in NYC: published Grade A restaurants open by 8 AM on weekdays, listed by borough and neighborhood.",
)
assert.equal(lateNightGuideTitle(), "Healthy Restaurants Open Late in NYC (2026): DOHMH Grade A")
assert.equal(healthGradesGuideTitle(), "What Does an NYC Grade Mean? A, B, C and Grade Pending")
assert.equal(
  boroughHubTitle("Manhattan", 686, 2026, 1103, "Dec 2026"),
  "Healthy Restaurants in Manhattan: 686 Grade A of 1,103",
)
assert.equal("Bony's FiDi Deli Reviews & FiDi NYC Health Grade".length <= TITLE_MAX, true)
const breakfastGuidePage = readFileSync(new URL("../app/guides/healthy-breakfast-nyc/page.tsx", import.meta.url), "utf8")
assert.match(breakfastGuidePage, /breakfastGuideTitle\(data\.gradeA\)/)
assert.match(breakfastGuidePage, /breakfastGuideDescription\(/)
assert.equal(breakfastGuidePage.includes("\u2014"), false)
assert.equal(breakfastGuidePage.includes("\u2013"), false)

for (const openLate of counts) {
  for (const gradeA of counts) {
    if (gradeA > openLate) continue
    const lateTitle = lateNightGuideTitle()
    const lateDescription = lateNightGuideDescription({ openLate, gradeA })
    assert.equal(lateTitle, "Healthy Restaurants Open Late in NYC (2026): DOHMH Grade A")
    assert.ok(lateTitle.startsWith("Healthy Restaurants Open Late in NYC"), lateTitle)
    assert.match(lateTitle, /2026/)
    assert.match(lateTitle, /DOHMH Grade A/)
    expectCtr("late night", lateTitle, lateDescription)
    assert.match(lateDescription, /10pm|past 10pm/)
    assert.match(lateDescription, /2026/)
    assert.match(lateDescription, /takeout/i)
    assert.match(lateDescription, /fast-casual/)
    assert.match(lateDescription, /5 boroughs/)
    assert.doesNotMatch(lateDescription, /published listings across/)
    assert.doesNotMatch(lateDescription, /neighborhoods include hours/)
    if (openLate > 0) {
      assert.match(lateDescription, new RegExp(openLate.toLocaleString("en-US")))
      assert.match(lateDescription, new RegExp(`${gradeA.toLocaleString("en-US")} of them`))
    } else {
      assert.doesNotMatch(lateDescription, /\b0 published/)
    }
  }
}
const gradesTitle = healthGradesGuideTitle()
const gradesDescription = healthGradesGuideDescription()
const cityGradeAShare = percentOneDecimal(CITYWIDE_RESTAURANT_GRADES.a, CITYWIDE_RESTAURANT_GRADES.letterGraded)
assert.equal(gradesTitle, HEALTH_GRADES_GUIDE_TITLE)
assert.equal(gradesTitle, "What Does an NYC Grade Mean? A, B, C and Grade Pending")
assert.match(gradesTitle, /A, B, C and Grade Pending/)
assert.doesNotMatch(gradesTitle, new RegExp(cityGradeAShare.replace(".", "\\.")))
assert.ok(gradesTitle.length <= TITLE_MAX, `${gradesTitle.length}: ${gradesTitle}`)
assert.equal(gradesDescription, HEALTH_GRADES_GUIDE_DESCRIPTION)
assert.match(gradesDescription, /0-13 points/)
assert.match(gradesDescription, /14-27/)
assert.doesNotMatch(gradesDescription, /0\u201313/)
assert.doesNotMatch(gradesDescription, /14\u201327/)
assert.match(gradesDescription, /28 or more/)
assert.match(gradesDescription, /Grade Pending is not a letter/)
assert.match(gradesDescription, /DOHMH/)
assert.match(gradesDescription, new RegExp(cityGradeAShare.replace(".", "\\.")))
assert.match(gradesDescription, new RegExp(CITYWIDE_RESTAURANT_GRADES.letterGraded.toLocaleString("en-US")))
assert.match(gradesDescription, /Nov 25, 2026/)
assert.ok(gradesDescription.length <= 160, `${gradesDescription.length}: ${gradesDescription}`)
assert.doesNotMatch(gradesDescription, /…/)
assert.equal(gradesDescription.includes("\u2014"), false)
assert.equal(gradesTitle.includes("\u2014"), false)
for (const label of ["Gluten-Free", "Vegetarian"]) {
  for (const count of counts) {
    for (const gradeA of counts) {
      const title = dietCtrTitle(label, gradeA, count)
      const description = dietCtrDescription(label, count, gradeA)
      assert.ok(title.startsWith(label), title)
      if (count > 0) expectCtr(label, title, description)
      else assert.ok(title.length <= TITLE_MAX, title)
      if (gradeA > 0) assert.ok(title.includes("Grade A"), title)
    }
  }
}

for (const count of counts) {
  const title = kosherGuideTitle(count, 2026)
  const description = kosherGuideDescription(count)
  assert.ok(title.startsWith("Kosher Restaurants NYC"), title)
  assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
  assert.ok(description.length <= DESCRIPTION_MAX, `${description.length}: ${description}`)
  assert.ok(description.length < 155, `${description.length}: ${description}`)
  assert.match(description, /^Kosher Restaurants NYC/)
  assert.match(description, /Grade A NYC DOHMH inspection grades/)
  assert.match(description, /0-13 points/)
  assert.match(description, /by borough/)
  assert.match(description, /2026/)
  assert.equal(description.includes("\u2013"), false)
  assert.equal(description.includes("\u2014"), false)
  assert.match(title, /Grade A/)
  assert.match(title, /0-13/)
  if (count > 0) {
    assert.match(title, /by Borough \(2026\)/)
    assert.match(description, new RegExp(count.toLocaleString("en-US")))
  } else {
    assert.doesNotMatch(title, /0 Listed/)
  }
  assert.doesNotMatch(title, /Health Grades/)
}
const inspectionGuide = GUIDES.find((guide) => guide.slug === "nyc-restaurant-inspection-process")
assert.ok(inspectionGuide)
assert.equal(inspectionGuide.metaTitle, "NYC Restaurant Inspection Process & Grade Pending Meaning")
assert.ok(inspectionGuide.metaTitle.length < 60, `${inspectionGuide.metaTitle.length}: ${inspectionGuide.metaTitle}`)
assert.equal(inspectionGuide.description, GUIDE_DESCRIPTIONS["nyc-restaurant-inspection-process"])
assert.ok(inspectionGuide.description.length < 155, `${inspectionGuide.description.length}: ${inspectionGuide.description}`)
assert.match(inspectionGuide.description, /0-13 pts is Grade A/)
assert.match(inspectionGuide.description, /14-27 is B/)
assert.match(inspectionGuide.description, /28\+ is C/)
assert.match(inspectionGuide.description, /Grade Pending/)
assert.equal(inspectionGuide.description.includes("\u2013"), false)
assert.equal(inspectionGuide.description.includes("\u2014"), false)
assert.equal(inspectionGuide.metaTitle.includes("\u2013"), false)
assert.equal(inspectionGuide.metaTitle.includes("\u2014"), false)
const kosherCard = GUIDE_DESCRIPTIONS["kosher-dining-nyc-guide"]
assert.ok(kosherCard.length < 155, `${kosherCard.length}: ${kosherCard}`)
assert.match(kosherCard, /NYC DOHMH inspection grades/)
assert.match(kosherCard, /0-13 points/)
assert.match(kosherCard, /2026/)
const inspectionPage = readFileSync(new URL("../app/guides/nyc-restaurant-inspection-process/page.tsx", import.meta.url), "utf8")
const kosherPage = readFileSync(new URL("../app/guides/kosher-dining-nyc-guide/page.tsx", import.meta.url), "utf8")
const ownerOffers = readFileSync(new URL("../components/guide-owner-offers.tsx", import.meta.url), "utf8")
assert.match(inspectionPage, /How does a restaurant with 28 or more points, or a Grade C, get inspected and reinspected\?/)
assert.match(inspectionPage, /Why Can a Grade A Restaurant Still Have Pest or Critical Violations\?/)
assert.match(inspectionPage, /What Does Grade Pending Mean in NYC\?/)
assert.match(inspectionPage, /0 to 13 points/)
assert.match(inspectionPage, /5 to 8 points/)
assert.match(inspectionPage, /OATH Health Tribunal/)
assert.match(inspectionPage, /href="\/map"/)
assert.match(inspectionPage, /href="\/partner-with-us"/)
assert.match(inspectionPage, /href="\/badge"/)
assert.match(inspectionPage, /href="\/data\/nyc-restaurant-health-grade-report"/)
assert.match(inspectionPage, /\$\{PARTNER_TIERS\[0\]\.priceMonthlyUsd\}\/mo/)
assert.match(inspectionPage, /Neighborhood Inspection Report/)
assert.match(inspectionPage, /90 to 150 days/)
assert.match(inspectionPage, /<GuideOwnerOffers \/>/)
assert.equal((inspectionPage.match(/FAQSchema/g) ?? []).length, 2)
assert.match(kosherPage, /href="\/healthy-restaurants\/kosher"/)
assert.match(kosherPage, /href="\/nyc\/manhattan\/healthy-restaurants"/)
assert.match(kosherPage, /href="\/nyc\/brooklyn\/healthy-restaurants"/)
assert.match(kosherPage, /<GuideOwnerOffers \/>/)
assert.match(kosherPage, /How does NYC DOHMH inspect kosher restaurants\?/)
assert.match(kosherPage, /43nn-pn8j/)
assert.match(kosherPage, /Own a Grade A NYC restaurant\?|OwnerPartnerCtaBar/)
assert.match(kosherPage, /Borough Park/)
assert.match(kosherPage, /Forest Hills/)
assert.match(kosherPage, /abaita-kosher-dairy/)
assert.match(kosherPage, /subsational/)
const ownerBar = readFileSync(new URL("../components/owner-partner-cta-bar.tsx", import.meta.url), "utf8")
assert.match(ownerBar, /Own a Grade A NYC restaurant\?/)
assert.match(ownerBar, /claim_listing_click|ClaimListingCta/)
assert.match(ownerBar, /partner_cta_click|PartnerCta/)
assert.match(ownerBar, /href="\/partner-with-us"|href=\{\"\/partner-with-us\"\}|href="\/partner-with-us"/)
assert.match(ownerBar, /Partner label sits in the heading, lists, search, and map/)
assert.match(ownerBar, /\$\{featured\.priceMonthlyUsd\}\/mo/)
assert.match(ownerBar, /\$\{neighborhood\.priceMonthlyUsd\}\/mo/)
assert.match(ownerBar, /First 10 Paying Accounts/)
assert.match(ownerBar, /30-day refundable first month plus a 12-month price lock/)
assert.equal(ownerBar.includes("\u2013"), false)
assert.equal(ownerBar.includes("\u2014"), false)
for (const href of ["/badge", "/partner-with-us", "/newsletter", "/data#neighborhood-report", "/partner-with-us#first-10-paying-accounts"]) {
  assert.match(ownerOffers, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
}
assert.match(ownerOffers, /partnerTierPrice/)
assert.match(ownerOffers, /NEIGHBORHOOD_INSPECTION_REPORT/)
assert.match(ownerOffers, /First 10 paying accounts/)
assert.match(ownerOffers, /30-day refundable first month/)
assert.match(ownerOffers, /12-month price lock/)
assert.equal(ownerOffers.includes("\u2013"), false)
assert.equal(ownerOffers.includes("\u2014"), false)
assert.equal(inspectionPage.includes("\u2013"), false)
assert.equal(inspectionPage.includes("\u2014"), false)
const undatedKosher = kosherGuideTitle(82, null)
assert.match(undatedKosher, /^Kosher Restaurants NYC/)
assert.doesNotMatch(undatedKosher, /\(20\d{2}\)/)
assert.ok(undatedKosher.length <= TITLE_MAX, undatedKosher)
const manhattanKosher = dietBoroughHubTitle("Kosher", "Manhattan", 40, 30, 2026)
assert.match(manhattanKosher, /Manhattan/)
assert.doesNotMatch(manhattanKosher, /^Kosher Restaurants NYC\b/)
for (const neighborhood of ["Midtown", "Prospect Lefferts Gardens", "Washington Heights"]) {
  for (const gradeA of [0, 4, 18]) {
    const title = kosherNeighborhoodTitle(neighborhood, gradeA)
    assert.ok(title.startsWith(neighborhood), title)
    assert.doesNotMatch(title, /^Kosher Restaurants NYC/)
    assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
    if (gradeA > 0) assert.match(title, /Grade A/)
    else assert.doesNotMatch(title, /0 Grade A/)
  }
}

for (const gradeA of counts) {
  for (const graded of counts) {
    const title = kosherHealthGradesTitle(gradeA, graded)
    const description = kosherHealthGradesDescription({ count: graded, gradeA, graded })
    assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
    assert.ok(description.length <= DESCRIPTION_MAX, `${description.length}: ${description}`)
    assert.doesNotMatch(title, /^Kosher Restaurants NYC/)
    assert.match(description, /^Kosher restaurant health grades/)
    if (graded > 0) {
      assert.match(title, /Health Grades/)
      assert.match(title, /Grade A/)
      assert.match(title, new RegExp(`${gradeA.toLocaleString("en-US")} of ${graded.toLocaleString("en-US")}`))
    } else {
      assert.equal(title, "Kosher Restaurant Health Grades NYC")
      assert.doesNotMatch(title, /0 of 0/)
    }
  }
}

const emptyDiet = dietHubTitle("Keto", 0, 0, 2026)
assert.ok(!emptyDiet.includes("0 Listed"), emptyDiet)
assert.ok(!emptyDiet.includes("0 Grade A"), emptyDiet)
assert.ok(emptyDiet.length <= TITLE_MAX, emptyDiet)

const listedDiet = dietHubTitle("Vegan", 80, 40, 2026)
assert.ok(listedDiet.includes("80 Listed"), listedDiet)
assert.ok(listedDiet.includes("40 Grade A"), listedDiet)

const lowCalorieLead = lowCalorieNearMeTitle(147, 202)
assert.equal(lowCalorieLead, `${LOW_CALORIE_NEAR_ME_LEAD} | 147 Grade A`)
assert.ok(lowCalorieLead.length <= TITLE_MAX, `${lowCalorieLead.length}: ${lowCalorieLead}`)
assert.ok(lowCalorieLead.startsWith(LOW_CALORIE_NEAR_ME_LEAD), lowCalorieLead)
for (const gradeA of counts) {
  for (const count of counts) {
    const title = lowCalorieNearMeTitle(gradeA, count)
    assert.ok(title.startsWith(LOW_CALORIE_NEAR_ME_LEAD), title)
    assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
    assert.ok(!title.includes("…"), title)
    assert.doesNotMatch(title, /near me near me/i)
    if (gradeA > 0) assert.ok(title.includes(`${gradeA.toLocaleString("en-US")} Grade A`), title)
    else assert.doesNotMatch(title, /0 Grade A/)
    const longDate = "September 30, 2026"
    const description = lowCalorieNearMeDescription({ gradeA, latestDate: gradeA === 0 && count === 0 ? null : longDate })
    assert.ok(description.length <= 155, `${description.length}: ${description}`)
    assert.match(description, /pick a borough or neighborhood/i)
    assert.ok(!description.includes("…"), description)
    if (gradeA > 0) assert.ok(description.includes(gradeA.toLocaleString("en-US")), description)
    else assert.match(description, /None of these listings holds a NYC DOHMH Grade A/)
    if (!(gradeA === 0 && count === 0)) assert.ok(description.includes(longDate), description)
  }
}
const manhattanLowCalorie = dietBoroughHubTitle("Low Calorie", "Manhattan", 103, 70, 2026)
assert.doesNotMatch(manhattanLowCalorie, /near me/i)
assert.match(manhattanLowCalorie, /Manhattan/)

const manhattanPage = gradeAPagedTitle("Manhattan", 2)
assert.match(manhattanPage, /Page 2/)
assert.ok(manhattanPage.length <= TITLE_MAX, `${manhattanPage.length}: ${manhattanPage}`)
const islandPage = gradeAPagedTitle("Staten Island", 13)
assert.match(islandPage, /Page 13/)
assert.ok(islandPage.length <= TITLE_MAX, islandPage)
const longPlace = gradeAPagedTitle("A Very Long Neighborhood Name That Keeps Going", 4)
assert.match(longPlace, /Page 4/)
assert.ok(longPlace.length <= TITLE_MAX, longPlace)

const pageDesc = gradeAPageDescription({ total: 400, place: "Manhattan", page: 2, pages: 13 })
assert.match(pageDesc, /Page 2 of 13\./)
assert.ok(pageDesc.length <= DESCRIPTION_MAX, pageDesc)
const firstDesc = gradeAPageDescription({ total: 400, place: "Manhattan", page: 1, pages: 13 })
assert.ok(!firstDesc.includes("Page 1"), firstDesc)

const tapName = "TAP Brazilian Café \u2013 100% Gluten-Free | Tapioca Sandwiches & Açaí | Astoria \u2013 NYC"
const tapTitle = restaurantListingTitle({
  name: tapName,
  neighborhood: "Astoria",
  borough: "Queens",
  grade: "B",
  inspectionDate: "7/22/2025",
  type: "Cafe",
  snapshot: new Date("2026-11-25T00:00:00Z"),
})
assert.ok(tapTitle.length <= TITLE_MAX, `${tapTitle.length}: ${tapTitle}`)
assert.ok(tapTitle.startsWith("TAP Brazilian"), tapTitle)
assert.equal(clipListingTitle(tapTitle), tapTitle)
const clippedName = clipListingTitle(tapName)
assert.ok(tapName.startsWith(clippedName), clippedName)
assert.ok(clippedName.length <= TITLE_MAX, clippedName)
const nextChar = tapName[clippedName.length]
if (nextChar) assert.ok(nextChar === " " || nextChar === "|", `cut mid-word: ${clippedName}`)

const listingSnapshot = new Date("2026-11-25T00:00:00Z")
const annapurna = {
  name: "Annapurna Bhavan",
  neighborhood: "Murray Hill",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "11/15/2025",
  type: "Indian restaurant",
  snapshot: listingSnapshot,
}
const annapurnaBase = restaurantListingTitle(annapurna)
assert.equal(annapurnaBase, "Annapurna Bhavan Reviews & Health Grade A (Murray Hill)")
assert.ok(!annapurnaBase.includes("Eat Real Food NYC"), annapurnaBase)
assert.equal(
  restaurantListingTitle({ ...annapurna, rating: null, reviews: 1515 }),
  annapurnaBase
)
assert.equal(
  restaurantListingTitle({ ...annapurna, rating: 4.5, reviews: 0 }),
  annapurnaBase
)
assert.equal(
  restaurantListingTitle({ ...annapurna, rating: 0, reviews: 1515 }),
  annapurnaBase
)
const annapurnaReviews = restaurantListingTitle({ ...annapurna, rating: 4.5, reviews: 1515 })
assert.equal(annapurnaReviews, annapurnaBase)
assert.ok(annapurnaReviews.length <= TITLE_MAX, annapurnaReviews)

const dirt = restaurantListingTitle({
  name: "Dirt Candy",
  neighborhood: "Lower East Side",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "11/2/2025",
  type: "Vegetarian restaurant",
  snapshot: listingSnapshot,
  rating: 4.6,
  reviews: 2200,
})
assert.equal(dirt, "Dirt Candy Reviews & Health Grade A (Lower East Side)")

const parma = restaurantListingTitle({
  name: "Parma Pizzeria & Restaurant",
  neighborhood: "Upper East Side",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "8/1/2025",
  type: "Pizza restaurant",
  snapshot: listingSnapshot,
  rating: 4.2,
  reviews: 85,
})
assert.ok(parma.startsWith("Parma Pizzeria & Restaurant Reviews"), parma)
assert.ok(parma.includes("Grade A"), parma)
assert.ok(parma.length <= TITLE_MAX, parma)
assert.ok(!parma.includes("Eat Real Food NYC"), parma)

const staleReviews = restaurantListingTitle({
  ...annapurna,
  inspectionDate: "1/15/2020",
  rating: 4.5,
  reviews: 1515,
})
assert.equal(staleReviews, "Annapurna Bhavan Reviews & Health Grade A (Murray Hill)")
assert.ok(!staleReviews.includes("2020"), staleReviews)

const longReviewedName = "A".repeat(50)
const longBase = restaurantListingTitle({
  name: longReviewedName,
  neighborhood: "SoHo",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "11/2/2025",
  type: "Cafe",
  snapshot: listingSnapshot,
})
const longReviewed = restaurantListingTitle({
  name: longReviewedName,
  neighborhood: "SoHo",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "11/2/2025",
  type: "Cafe",
  snapshot: listingSnapshot,
  rating: 4.5,
  reviews: 10,
})
assert.equal(longReviewed, longBase)
assert.ok(longReviewed.includes("Reviews"), longReviewed)
assert.ok(longReviewed.length <= TITLE_MAX, longReviewed)
assert.ok(!longReviewed.includes("Eat Real Food NYC"), longReviewed)

const ungradedReviews = restaurantListingTitle({
  name: "Corner Spot",
  neighborhood: "Astoria",
  borough: "Queens",
  grade: null,
  inspectionDate: null,
  type: "Cafe",
  snapshot: listingSnapshot,
  rating: 4.2,
  reviews: 40,
})
assert.equal(ungradedReviews, "Corner Spot Reviews & Health Grade (Astoria)")
assert.doesNotMatch(ungradedReviews, /Grade [ABCZ]/)

const pendingTitle = restaurantListingTitle({
  name: "Pending Place",
  neighborhood: "Chelsea",
  borough: "Manhattan",
  grade: "Z",
  inspectionDate: "9/1/2026",
  type: "Cafe",
  snapshot: listingSnapshot,
})
assert.equal(pendingTitle, "Pending Place Reviews & Health Grade (Chelsea)")
assert.doesNotMatch(pendingTitle, /Grade [ABCZ]/)

const heavyPlateHost = restaurantListingTitle({
  name: "The Heavy Plate",
  neighborhood: "Midtown East",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "10/2/2025",
  type: null,
  snapshot: listingSnapshot,
  hostPermit: true,
})
assert.equal(heavyPlateHost, "The Heavy Plate Reviews & Grade A, Host Kitchen")
assert.ok(heavyPlateHost.length <= TITLE_MAX, heavyPlateHost)
assert.match(heavyPlateHost, /Grade A/)
assert.match(heavyPlateHost, /Host Kitchen/)
assert.doesNotMatch(heavyPlateHost, /Host permit/)
const heavyPlateWithPlace = restaurantListingTitle({
  name: "Noodle",
  neighborhood: "SoHo",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "10/2/2025",
  type: null,
  snapshot: listingSnapshot,
  hostPermit: true,
})
assert.equal(heavyPlateWithPlace, "Noodle Reviews & Grade A, Host Kitchen (SoHo)")
assert.ok(heavyPlateWithPlace.length <= TITLE_MAX, heavyPlateWithPlace)
const heavyPlateNoLetter = restaurantListingTitle({
  name: "The Heavy Plate",
  neighborhood: "Midtown East",
  borough: "Manhattan",
  grade: null,
  inspectionDate: null,
  type: null,
  snapshot: listingSnapshot,
  hostPermit: true,
})
assert.equal(heavyPlateNoLetter, "The Heavy Plate Reviews & Health Grade (Midtown East)")
assert.doesNotMatch(heavyPlateNoLetter, /Grade [ABC]/)
const heavyPlateOrdinary = restaurantListingTitle({
  name: "The Heavy Plate",
  neighborhood: "Midtown East",
  borough: "Manhattan",
  grade: "A",
  inspectionDate: "10/2/2025",
  type: null,
  snapshot: listingSnapshot,
})
assert.equal(heavyPlateOrdinary, "The Heavy Plate Reviews & Health Grade A (Midtown East)")

const bonyName = "BONY\u2019s fidi deli"
const bonyTitle = uninspectedReviewsTitle({
  name: bonyName,
  neighborhood: "Financial District",
  rating: 4.7,
  reviews: 44,
})
assert.equal(bonyTitle, "BONY\u2019s fidi deli Reviews: 4.7 Stars (44 Reviews)")
assert.ok(bonyTitle.length <= TITLE_MAX, bonyTitle)
assert.match(bonyTitle, /Reviews/)
assert.doesNotMatch(bonyTitle, /Grade/)
assert.doesNotMatch(bonyTitle, /Financial District/)
const bonyDescription = uninspectedReviewsDescription({
  name: bonyName,
  neighborhood: "Financial District",
  borough: "Manhattan",
  rating: 4.7,
  reviews: 44,
  camis: "50189225",
})
assert.equal(
  bonyDescription,
  "4.7 stars from 44 Google reviews for BONY\u2019s fidi deli in Financial District. Hours, address and NYC health inspection status."
)
assert.ok(bonyDescription.length <= 155, `${bonyDescription.length}: ${bonyDescription}`)
assert.doesNotMatch(bonyDescription, /Grade A/)
assert.doesNotMatch(bonyDescription, /50102700/)
assert.doesNotMatch(bonyDescription, /50189225/)
assert.doesNotMatch(bonyDescription, /CAMIS/)
assert.doesNotMatch(bonyDescription, /not yet inspected/i)
assert.doesNotMatch(bonyDescription, /Nov 2026/)
assert.equal(bonyDescription.includes("\u2014"), false)
assert.equal(bonyDescription.includes([" ", "--", " "].join("")), false)

assert.equal(BONY_FIDI_LISTING_SLUG, "bonys-fidi-deli")
assert.equal(BONY_FIDI_LISTING_TITLE, "Bony's FiDi Deli Reviews & FiDi NYC Health Grade")
assert.ok(BONY_FIDI_LISTING_TITLE.startsWith("Bony's FiDi Deli Reviews"))
assert.ok(BONY_FIDI_LISTING_TITLE.length <= TITLE_MAX, BONY_FIDI_LISTING_TITLE)
assert.ok(BONY_FIDI_LISTING_TITLE.length <= 60, BONY_FIDI_LISTING_TITLE)
assert.doesNotMatch(BONY_FIDI_LISTING_TITLE, /Grade A/)
assert.equal(BONY_FIDI_LISTING_TITLE.includes("\u2014"), false)
assert.equal(BONY_FIDI_LISTING_TITLE.includes("\u2013"), false)
const bonyOverride = listingSnippetOverride({
  slug: "bonys-fidi-deli",
  rating: 4.7,
  reviews: 44,
})
assert.ok(bonyOverride)
assert.equal(bonyOverride.title, BONY_FIDI_LISTING_TITLE)
assert.equal(
  bonyOverride.description,
  "Bony's FiDi Deli reviews: 4.7 stars from 44 Google reviews in Financial District, NYC. NYC Health Department inspection: not yet inspected."
)
assert.ok(bonyOverride.description.length >= 135, `${bonyOverride.description.length}: ${bonyOverride.description}`)
assert.ok(bonyOverride.description.length <= 155, `${bonyOverride.description.length}: ${bonyOverride.description}`)
assert.match(bonyOverride.description, /Bony's FiDi Deli reviews/)
assert.match(bonyOverride.description, /NYC Health Department inspection/)
assert.match(bonyOverride.description, /not yet inspected/)
assert.doesNotMatch(bonyOverride.description, /Grade A/)
assert.doesNotMatch(bonyOverride.description, /50102700/)
assert.equal(bonyOverride.description.includes("\u2014"), false)
assert.equal(bonyOverride.description.includes("\u2013"), false)
const bonyOverrideUnrated = listingSnippetOverride({
  slug: "bonys-fidi-deli",
  rating: null,
  reviews: 0,
})
assert.ok(bonyOverrideUnrated)
assert.equal(bonyOverrideUnrated.title, BONY_FIDI_LISTING_TITLE)
assert.ok(bonyOverrideUnrated.description.length >= 135, `${bonyOverrideUnrated.description.length}: ${bonyOverrideUnrated.description}`)
assert.ok(bonyOverrideUnrated.description.length <= 155, `${bonyOverrideUnrated.description.length}: ${bonyOverrideUnrated.description}`)
assert.match(bonyOverrideUnrated.description, /NYC Health Department inspection/)
assert.doesNotMatch(bonyOverrideUnrated.description, /Grade A/)
assert.equal(listingSnippetOverride({ slug: "astro", rating: 4.5, reviews: 10 }), null)
assert.equal(listingSnippetOverride({ slug: "annapurna-bhavan", rating: 4.9, reviews: 928 }), null)
assert.equal(listingSnippetOverride({ slug: "healthy-breakfast-nyc", rating: null, reviews: null }), null)
assert.equal(listingQueryTitle({ slug: "bonys-fidi-deli", grade: null, inspectionDate: null }), null)

assert.deepEqual([...REVIEWS_INTENT_SLUGS], ["annapurna-bhavan", "boon-dee-moo-ka-ta-thai-bbq"])
assert.equal(reviewsIntentSnippet("annapurna-bhavan", 4.9, 928), true)
assert.equal(reviewsIntentSnippet("annapurna-bhavan", null, 928), false)
assert.equal(reviewsIntentSnippet("annapurna-bhavan", 4.9, 0), false)
assert.equal(reviewsIntentSnippet("bonys-fidi-deli", 4.7, 44), false)
assert.equal(reviewsIntentSnippet("dirt-candy", 4.6, 2200), false)
const annapurnaIntentTitle = reviewsIntentTitle({
  name: "Annapurna Bhavan",
  neighborhood: "Hell's Kitchen",
  rating: 4.9,
  reviews: 928,
})
assert.equal(annapurnaIntentTitle, "Annapurna Bhavan Reviews: 4.9 Stars (928 Reviews)")
assert.ok(annapurnaIntentTitle.length <= TITLE_MAX, `${annapurnaIntentTitle.length}: ${annapurnaIntentTitle}`)
assert.doesNotMatch(annapurnaIntentTitle, /Grade/)
assert.equal(annapurnaIntentTitle.includes("\u2014"), false)
assert.equal(annapurnaIntentTitle.includes(" -- "), false)
const annapurnaIntentDescription = reviewsIntentDescription({
  name: "Annapurna Bhavan",
  neighborhood: "Hell's Kitchen",
  borough: "Manhattan",
  rating: 4.9,
  reviews: 928,
  inspectedOn: "Aug 25, 2026",
  score: 5,
  gradeBit: "grade pending",
})
assert.equal(
  annapurnaIntentDescription,
  "Annapurna Bhavan reviews: 4.9 stars from 928 Google reviews in Hell's Kitchen. Last inspected Aug 25, 2026, score 5 (grade pending)."
)
assert.ok(annapurnaIntentDescription.length <= 155, `${annapurnaIntentDescription.length}: ${annapurnaIntentDescription}`)
assert.match(annapurnaIntentDescription, /^Annapurna Bhavan reviews:/)
assert.match(annapurnaIntentDescription, /grade pending/)
assert.doesNotMatch(annapurnaIntentDescription, /Grade [ABC]/)
assert.equal(annapurnaIntentDescription.includes("\u2014"), false)
assert.equal(annapurnaIntentDescription.includes(" -- "), false)
const letterOmitted = reviewsIntentDescription({
  name: "Annapurna Bhavan",
  neighborhood: "Hell's Kitchen",
  borough: "Manhattan",
  rating: 4.9,
  reviews: 928,
  inspectedOn: "Aug 25, 2026",
  score: 5,
  gradeBit: "Grade A",
})
assert.doesNotMatch(letterOmitted, /Grade A/)
assert.doesNotMatch(letterOmitted, /grade pending/i)
assert.equal(reviewsIntentSnippet("boon-dee-moo-ka-ta-thai-bbq", 4.7, 851), true)
assert.equal(reviewsIntentSnippet("boon-dee-moo-ka-ta-thai-bbq", null, 851), false)
assert.equal(reviewsIntentSnippet("boon-dee-moo-ka-ta-thai-bbq", 4.7, 0), false)
assert.equal(ctrListingPreference("boon-dee-moo-ka-ta-thai-bbq"), null)
const boonDeeIntentTitle = reviewsIntentTitle({
  name: "Boon Dee Moo Ka Ta Thai B.B.Q.",
  neighborhood: "Fresh Meadows",
  rating: 4.7,
  reviews: 851,
})
assert.equal(boonDeeIntentTitle, "Boon Dee Moo Ka Ta Thai B.B.Q. Reviews: 4.7 Stars (851)")
assert.ok(boonDeeIntentTitle.length <= TITLE_MAX, `${boonDeeIntentTitle.length}: ${boonDeeIntentTitle}`)
assert.match(boonDeeIntentTitle, /Reviews/)
assert.match(boonDeeIntentTitle, /4\.7/)
assert.equal(boonDeeIntentTitle.includes("\u2014"), false)
assert.equal(boonDeeIntentTitle.includes([" ", "--", " "].join("")), false)
const boonDeeIntentDescription = reviewsIntentDescription({
  name: "Boon Dee Moo Ka Ta Thai B.B.Q.",
  neighborhood: "Fresh Meadows",
  borough: "Queens",
  rating: 4.7,
  reviews: 851,
  inspectedOn: "Oct 21, 2024",
  score: 7,
  gradeBit: "Grade A",
})
assert.equal(
  boonDeeIntentDescription,
  "Boon Dee Moo Ka Ta Thai B.B.Q. reviews: 4.7 stars from 851 Google reviews in Fresh Meadows. Last inspected Oct 21, 2024, score 7."
)
assert.ok(boonDeeIntentDescription.length <= 155, `${boonDeeIntentDescription.length}: ${boonDeeIntentDescription}`)
assert.match(boonDeeIntentDescription, /4\.7/)
assert.match(boonDeeIntentDescription, /851/)
assert.doesNotMatch(boonDeeIntentDescription, /Grade [ABC]/)
assert.equal(boonDeeIntentDescription.includes("\u2014"), false)
assert.equal(boonDeeIntentDescription.includes([" ", "--", " "].join("")), false)
assert.equal(annapurnaIntentTitle, "Annapurna Bhavan Reviews: 4.9 Stars (928 Reviews)")
assert.equal(
  annapurnaIntentDescription,
  "Annapurna Bhavan reviews: 4.9 stars from 928 Google reviews in Hell's Kitchen. Last inspected Aug 25, 2026, score 5 (grade pending)."
)
const listingPage = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(listingPage, /reviewsIntentSnippet\(restaurant\.slug/)
assert.match(listingPage, /ctrListingTitle\(/)
assert.match(listingPage, /ctrListingDescription\(/)
assert.match(listingPage, /listingQueryTitle\(/)
assert.match(listingPage, /listingSnippetOverride\(/)
assert.match(listingPage, /snippetOverride\?\.title \?\? queryTitle \?\?/)
assert.match(listingPage, /snippetOverride\?\.description \?\? queryDescription \?\?/)
assert.match(listingPage, /queryTitle \?\?/)
assert.equal(listingPage.includes("buildReviewSchema"), false)

const astroNullTitle = listingQueryTitle({ slug: "astro", grade: null, inspectionDate: null })
assert.equal(astroNullTitle, "Astro Diner New York")
assert.ok(astroNullTitle != null && astroNullTitle.length <= TITLE_MAX, astroNullTitle ?? "")
assert.doesNotMatch(astroNullTitle ?? "", /Grade/)
const astroNullMeta = listingQueryDescription({
  slug: "astro",
  neighborhood: "Midtown East",
  borough: "Manhattan",
  grade: null,
  score: null,
  inspectionDate: null,
})
assert.equal(
  astroNullMeta,
  "Astro Diner New York in Midtown East, Manhattan. No NYC DOHMH grade is matched on this listing."
)
assert.ok((astroNullMeta ?? "").length <= 155, astroNullMeta ?? "")
assert.doesNotMatch(astroNullMeta ?? "", /Grade [ABC]/)
const astroGradedTitle = listingQueryTitle({ slug: "astro", grade: "A", inspectionDate: "1/27/2026" })
assert.equal(astroGradedTitle, "Astro Diner New York | Grade A, Jan 2026")
assert.ok((astroGradedTitle ?? "").length <= TITLE_MAX, astroGradedTitle ?? "")
const astroGradedMeta = listingQueryDescription({
  slug: "astro",
  neighborhood: "Midtown East",
  borough: "Manhattan",
  grade: "A",
  score: 12,
  inspectionDate: "1/27/2026",
})
assert.equal(
  astroGradedMeta,
  "Astro Diner New York in Midtown East, Manhattan. NYC DOHMH Grade A, score 12, inspected Jan 2026."
)
assert.ok((astroGradedMeta ?? "").length <= 155, astroGradedMeta ?? "")
assert.equal(listingQueryTitle({ slug: "astro", grade: "B", inspectionDate: "8/14/2024" }), "Astro Diner New York | Grade B, Aug 2024")
const coatzingoTitle = listingQueryTitle({ slug: "coatzingo", grade: "A", inspectionDate: "11/21/2025" })
assert.equal(coatzingoTitle, "Coatzingo Restaurant, 79-11 Roosevelt Ave | Grade A")
assert.equal((coatzingoTitle ?? "").length <= TITLE_MAX, true)
assert.equal(coatzingoTitle?.includes("\u2014"), false)
assert.equal(coatzingoTitle?.includes("\u2013"), false)
assert.equal(listingQueryTitle({ slug: "coatzingo", grade: "A", inspectionDate: "2025-11-21" }), coatzingoTitle)
const coatzingoMeta = listingQueryDescription({
  slug: "coatzingo",
  neighborhood: "Jackson Heights",
  borough: "Queens",
  grade: "A",
  score: 12,
  inspectionDate: "11/21/2025",
})
assert.equal(
  coatzingoMeta,
  "Coatzingo Restaurant, 79-11 Roosevelt Ave in Jackson Heights, Queens. NYC DOHMH Grade A, score 12, inspected Nov 2025."
)
assert.ok((coatzingoMeta ?? "").length <= DESCRIPTION_MAX, coatzingoMeta ?? "")
assert.equal(coatzingoMeta?.includes("\u2014"), false)
assert.equal(coatzingoMeta?.includes("\u2013"), false)
assert.equal(listingQueryTitle({ slug: "annapurna-bhavan", grade: "A", inspectionDate: "8/25/2026" }), null)
assert.equal(listingQueryTitle({ slug: "boon-dee-moo-ka-ta-thai-bbq", grade: "A", inspectionDate: "10/21/2024" }), null)
assert.equal(listingQueryTitle({ slug: "charcoal-grill-modern-buffet", grade: "C", inspectionDate: "8/17/2026" }), null)
assert.equal(listingQueryTitle({ slug: "overthrow-hospitality", grade: null, inspectionDate: null }), null)
assert.equal(listingQueryTitle({ slug: "akino", grade: null, inspectionDate: "3/5/2026" }), null)
assert.equal(listingQueryTitle({ slug: "tonys-di-napoli", grade: "A", inspectionDate: "9/21/2026" }), null)
assert.equal(listingQueryTitle({ slug: "nomad", grade: "A", inspectionDate: "9/30/2026" }), null)
assert.equal(listingQueryDescription({
  slug: "annapurna-bhavan",
  neighborhood: "Hell's Kitchen",
  borough: "Manhattan",
  grade: "A",
  score: 5,
  inspectionDate: "8/25/2026",
}), null)

assert.deepEqual(Object.keys(CTR_LISTING_PREFERENCE), [
  "charcoal-grill-modern-buffet",
  "overthrow-hospitality",
  "akino",
  "tonys-di-napoli",
  "nomad",
])
assert.equal(ctrListingPreference("annapurna-bhavan"), null)
assert.equal(ctrListingPreference("bonys-fidi-deli"), null)
assert.equal(ctrListingPreference("chelsea-square-diner"), null)
const charcoalTitle = ctrListingTitle({
  slug: "charcoal-grill-modern-buffet",
  name: "Charcoal Grill & Modern Buffet",
  hasHours: true,
  gradeBit: "Grade C",
  rating: 4.7,
  reviews: 593,
  inspectedOn: "Aug 17, 2026",
  score: 41,
})
assert.equal(charcoalTitle, null)
const overthrowTitle = ctrListingTitle({
  slug: "overthrow-hospitality",
  name: "Overthrow Hospitality",
  hasHours: false,
  gradeBit: null,
  rating: 5,
  reviews: 8,
  inspectedOn: null,
  score: null,
})
assert.equal(overthrowTitle, null)
assert.equal(
  ctrListingTitle({
    slug: "akino",
    name: "Akino",
    hasHours: true,
    gradeBit: "grade pending",
    rating: 4.3,
    reviews: 1627,
    inspectedOn: "Mar 5, 2026",
    score: 20,
  }),
  "Akino: Health Inspection Record and Reviews",
)
assert.equal(
  ctrListingTitle({
    slug: "tonys-di-napoli",
    name: "Tony's Di Napoli",
    hasHours: true,
    gradeBit: "Grade A",
    rating: 4.6,
    reviews: 3160,
    inspectedOn: "Sep 21, 2026",
    score: 13,
  }),
  "Tony's Di Napoli Reviews, Hours and Health Grade",
)
assert.equal(
  ctrListingTitle({
    slug: "nomad",
    name: "NOMAD",
    hasHours: true,
    gradeBit: "Grade A",
    rating: 4.9,
    reviews: 365,
    inspectedOn: "Sep 30, 2026",
    score: 11,
  }),
  "NOMAD: Health Inspection Record and Reviews",
)
assert.equal(
  ctrListingDescription({
    name: "Charcoal Grill & Modern Buffet",
    neighborhood: "Ozone Park",
    borough: "Queens",
    rating: 4.7,
    reviews: 593,
    inspectedOn: "Aug 17, 2026",
    score: 41,
    gradeBit: "Grade C",
  }),
  "4.7 stars from 593 Google reviews for Charcoal Grill & Modern Buffet in Ozone Park. Last inspected Aug 17, 2026, score 41 (Grade C).",
)
assert.equal(
  ctrListingDescription({
    name: "Overthrow Hospitality",
    neighborhood: "East Village",
    borough: "Manhattan",
    rating: 5,
    reviews: 8,
    inspectedOn: null,
    score: null,
    gradeBit: null,
  }),
  "5.0 stars from 8 Google reviews for Overthrow Hospitality in East Village. No inspection date or score is on file.",
)
assert.equal(
  ctrListingDescription({
    name: "Akino",
    neighborhood: "Elmhurst",
    borough: "Queens",
    rating: 4.3,
    reviews: 1627,
    inspectedOn: "Mar 5, 2026",
    score: 20,
    gradeBit: "grade pending",
  }),
  "4.3 stars from 1,627 Google reviews for Akino in Elmhurst. Last inspected Mar 5, 2026, score 20 (grade pending).",
)
assert.equal(
  ctrListingDescription({
    name: "Tony's Di Napoli",
    neighborhood: "Upper East Side",
    borough: "Manhattan",
    rating: 4.6,
    reviews: 3160,
    inspectedOn: "Sep 21, 2026",
    score: 13,
    gradeBit: "Grade A",
  }),
  "4.6 stars from 3,160 Google reviews for Tony's Di Napoli in Upper East Side. Last inspected Sep 21, 2026, score 13 (Grade A).",
)
assert.equal(
  ctrListingDescription({
    name: "NOMAD",
    neighborhood: "Tribeca",
    borough: "Manhattan",
    rating: 4.9,
    reviews: 365,
    inspectedOn: "Sep 30, 2026",
    score: 11,
    gradeBit: "Grade A",
  }),
  "4.9 stars from 365 Google reviews for NOMAD in Tribeca. Last inspected Sep 30, 2026, score 11 (Grade A).",
)
for (const text of [
  ctrListingDescription({
    name: "Akino",
    neighborhood: "Elmhurst",
    borough: "Queens",
    rating: 4.3,
    reviews: 1627,
    inspectedOn: "Mar 5, 2026",
    score: 20,
    gradeBit: "grade pending",
  }),
  "Tony's Di Napoli Reviews, Hours and Health Grade",
  "NOMAD: Health Inspection Record and Reviews",
]) {
  assert.equal(text.includes("\u2014"), false, text)
  assert.equal(text.includes([" ", "--", " "].join("")), false, text)
  assert.ok(text.length <= 155, text)
}

const listingDescription = {
  name: "Annapurna Bhavan",
  type: "Indian restaurant",
  address: "10 Main St",
  neighborhood: "Murray Hill",
  borough: "Manhattan",
  grade: "A",
  score: 9,
  inspectionDate: "11/15/2025",
  snapshot: listingSnapshot,
  tags: ["vegetarian"],
}
const reviewedDescription = restaurantListingDescription({
  ...listingDescription,
  rating: 4.5,
  reviews: 1515,
})
assert.ok(reviewedDescription.startsWith("Annapurna Bhavan in Murray Hill: NYC health inspection review"), reviewedDescription)
assert.ok(reviewedDescription.includes("Last inspected Nov 15, 2025"), reviewedDescription)
assert.ok(reviewedDescription.includes("score 9"), reviewedDescription)
assert.ok(reviewedDescription.includes("(Grade A)"), reviewedDescription)
assert.equal(
  reviewedDescription,
  "Annapurna Bhavan in Murray Hill: NYC health inspection review. Last inspected Nov 15, 2025, score 9 (Grade A). See violations and grade history."
)
assert.equal(reviewedDescription.includes("\u2014"), false)
assert.ok(reviewedDescription.length <= 155, `${reviewedDescription.length}: ${reviewedDescription}`)
const shortNameDescription = restaurantListingDescription({
  ...listingDescription,
  name: "Atla",
  rating: null,
  reviews: 0,
  tags: [],
})
assert.equal(
  shortNameDescription,
  "Atla in Murray Hill: NYC health inspection review. Last inspected Nov 15, 2025, score 9 (Grade A). See violations, grade history and nearby Grade A spots."
)
assert.equal(shortNameDescription.includes("\u2014"), false)
assert.ok(shortNameDescription.length <= 155, `${shortNameDescription.length}: ${shortNameDescription}`)
assert.ok(!reviewedDescription.toLowerCase().includes("google"), reviewedDescription)
assert.ok(!reviewedDescription.includes("stars"), reviewedDescription)

const plainDescription = restaurantListingDescription({
  ...listingDescription,
  rating: null,
  reviews: 0,
})
assert.equal(plainDescription, reviewedDescription)

const oneReview = restaurantListingDescription({
  ...listingDescription,
  rating: 1,
  reviews: 1,
  tags: [],
})
assert.ok(oneReview.startsWith("Annapurna Bhavan in Murray Hill:"), oneReview)
assert.ok(!oneReview.includes("star"), oneReview)

const missingInspection = restaurantListingDescription({
  ...listingDescription,
  grade: null,
  score: null,
  inspectionDate: null,
  rating: null,
  reviews: 0,
  tags: [],
})
const pendingDescription = restaurantListingDescription({
  ...listingDescription,
  grade: "A",
  score: 9,
  inspectionDate: "3/4/2024",
  latestInspectionDate: "9/22/2026",
  latestInspectionScore: 25,
  rating: null,
  reviews: 0,
})
assert.match(pendingDescription, /Last inspected Sep 22, 2026, score 25 \(grade pending\)/)
assert.equal(pendingDescription.includes("\u2014"), false)
assert.doesNotMatch(pendingDescription, /Grade A/)
assert.ok(pendingDescription.length <= 155, `${pendingDescription.length}: ${pendingDescription}`)

assert.ok(missingInspection.includes("No inspection date or score is on file."), missingInspection)
assert.ok(missingInspection.length <= 155, `${missingInspection.length}: ${missingInspection}`)
assert.doesNotMatch(missingInspection, /Grade [ABC]/)
for (const text of [reviewedDescription, shortNameDescription, plainDescription, oneReview, missingInspection, pendingDescription]) {
  assert.equal(text.includes("\u2014"), false, text)
}
const listingSentence = readFileSync(new URL("../lib/seo-titles.ts", import.meta.url), "utf8")
const sentenceStart = listingSentence.indexOf("function listingDescriptionSentence")
const sentenceEnd = listingSentence.indexOf("export function restaurantListingDescription")
assert.ok(sentenceStart > 0 && sentenceEnd > sentenceStart)
assert.equal(listingSentence.slice(sentenceStart, sentenceEnd).includes("\u2014"), false)

assert.equal(
  boroughHubTitle("Manhattan", 400, 2026),
  "Healthy Restaurants in Manhattan 2026 | 400 Grade A"
)
assert.equal(
  boroughHubTitle("Manhattan", 686, 2026, 1103, "Dec 2026"),
  "Healthy Restaurants in Manhattan: 686 Grade A of 1,103",
)
assert.equal(
  boroughHubTitle("Manhattan", 1, 2026, 2, "Dec 2026"),
  "Healthy Restaurants in Manhattan: 1 Grade A of 2 (Dec 2026)",
)
assert.equal(
  boroughHubTitle("Brooklyn", 200, 2026, 400, "Dec 2026"),
  "Healthy Restaurants in Brooklyn 2026 | 200 Grade A",
)
assert.equal(
  manhattanHubDescription(1103, 686),
  "Browse 1,103 Manhattan restaurants by official NYC Grade A, diet and neighborhood. 686 hold Grade A.",
)
assert.ok(manhattanHubDescription(1103, 686).length <= DESCRIPTION_MAX)
assert.equal(
  boroughHubTitle("Manhattan", 1, 2026),
  "Healthy Restaurants in Manhattan 2026 | 1 Grade A"
)
assert.equal(boroughHubTitle("Manhattan", 0, 2026), "Healthy Restaurants in Manhattan 2026")
assert.ok(!boroughHubTitle("Manhattan", 0, 2026).includes("Grade"))
assert.equal(
  boroughHubTitle("Brooklyn", 200, 2026),
  "Healthy Restaurants in Brooklyn 2026 | 200 Grade A"
)
assert.ok(boroughHubTitle("Manhattan", 300, 2026).startsWith("Healthy Restaurants in Manhattan"))
assert.ok(!boroughHubTitle("Manhattan", 300, 2026).toLowerCase().includes("healthy food"))
assert.ok(!boroughHubTitle("Queens", 80, 2026).startsWith("Healthy Food"))

for (const borough of ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"]) {
  for (const gradeA of [0, 1, 12, 400, 1929, 8835]) {
    const title = boroughHubTitle(borough, gradeA, 2026)
    assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
    assert.ok(title.startsWith("Healthy Restaurants in "), title)
    assert.ok(!/^healthy food/i.test(title), title)
    const place = borough === "Bronx" ? "the Bronx" : borough
    assert.ok(title.includes(place), title)
    if (gradeA > 0) {
      assert.ok(title.includes(`${gradeA.toLocaleString("en-US")} Grade A`), title)
    } else {
      assert.ok(!title.includes("Grade"), title)
    }
  }
}

const calorieParts = calorieMenuParts()
assert.equal(`${calorieParts.beforeLink}${calorieParts.linkText}${calorieParts.afterLink}`, NYC_CALORIE_MENU_ANSWER)
assert.equal(calorieParts.linkText, "calorie labeling guide")
assert.match(NYC_CALORIE_MENU_ANSWER, /15 or more locations nationally/)
assert.doesNotMatch(NYC_CALORIE_MENU_ANSWER, /\$/)

const lowCalorieFaqs = lowCalorieNearMeFaqs({
  count: 202,
  gradeA: 147,
  gradeB: 6,
  gradeC: 2,
  graded: 155,
  boroughs: [
    { name: "Manhattan", count: 103 },
    { name: "Brooklyn", count: 41 },
  ],
  neighborhoods: [
    { name: "Upper West Side", borough: "Manhattan", count: 12 },
    { name: "East Village", borough: "Manhattan", count: 12 },
  ],
  latestDate: "November 29, 2026",
})
assert.ok(lowCalorieFaqs.length >= 3 && lowCalorieFaqs.length <= 5, String(lowCalorieFaqs.length))
assert.equal(lowCalorieFaqs[3].answer, NYC_CALORIE_MENU_ANSWER)
assert.match(lowCalorieFaqs[0].question, /low calorie food near me/i)
assert.match(lowCalorieFaqs[0].answer, /Manhattan has 103/)
assert.match(lowCalorieFaqs[0].answer, /East Village in Manhattan and Upper West Side in Manhattan are tied/)
assert.match(lowCalorieFaqs[0].answer, /November 29, 2026/)
assert.match(lowCalorieFaqs[1].answer, /does not split the list by meal/)
assert.doesNotMatch(lowCalorieFaqs[1].answer, /lunch set is \d/)
assert.match(lowCalorieFaqs[2].answer, /147 of 155/)
assert.match(lowCalorieFaqs[4].answer, /does not rank taste/)
for (const faq of lowCalorieFaqs) {
  assert.equal(faq.question.trim(), faq.question)
  assert.equal(faq.answer.trim(), faq.answer)
  assert.doesNotMatch(faq.answer, /\$/)
  assert.doesNotMatch(faq.answer, /\d+ calories/)
}

const bronxTitle = boroughHubTitle("Bronx", 66, 2026)
assert.ok(bronxTitle.includes("the Bronx"), bronxTitle)
assert.ok(bronxTitle.length <= TITLE_MAX, bronxTitle)
assert.equal(gradeAHubTitle("Williamsburg", 36, "Nov 2026"), "Grade A Restaurants in Williamsburg (36, Nov 2026)")
assert.ok(gradeAHubTitle("Upper East Side", 27, "Nov 2026").length <= TITLE_MAX)
assert.equal(streetFromAddress("65 Bleecker St, New York, NY 10012"), "65 Bleecker St")
const puraCounts = new Map([["Pura Vida Miami", 2]])
assert.equal(displayListingName("Pura Vida Miami", "65 Bleecker St, New York, NY 10012", puraCounts), "Pura Vida Miami, 65 Bleecker St")
assert.equal(displayListingName("Pura Vida Miami", "98 Kenmare St, New York, NY 10012", puraCounts), "Pura Vida Miami, 98 Kenmare St")
assert.equal(displayListingName("Solo Cafe", "1 Main St, New York, NY 10001", puraCounts), "Solo Cafe")

const bestTitle = `NYC's Best-Rated Healthy Restaurants 2026: ${bestRatedData.summary.total} Spots`
const bestDescription = `${bestRatedData.summary.total.toLocaleString("en-US")} restaurants in this ranking are rated ${bestRatedData.algorithm.qualifyingRating} or higher from community reviews. Not the directory size. Grade A is a food-safety grade, not a health claim.`
const bestRatedPage = readFileSync(new URL("../app/data/best-rated-restaurants/page.tsx", import.meta.url), "utf8")
assert.match(bestRatedPage, /const PAGE_TITLE = `NYC's Best-Rated Healthy Restaurants 2026: \$\{bestRatedData\.summary\.total\} Spots`/)
assert.match(bestRatedPage, /Not the directory size/)
assert.ok(bestTitle.startsWith("NYC's Best-Rated Healthy Restaurants"))
assert.ok(bestTitle.length <= TITLE_MAX, `${bestTitle.length}: ${bestTitle}`)
assert.ok(bestDescription.startsWith(`${bestRatedData.summary.total.toLocaleString("en-US")} restaurants in this ranking are rated`))
assert.ok(bestDescription.length <= DESCRIPTION_MAX, `${bestDescription.length}: ${bestDescription}`)

const guidesPage = readFileSync(new URL("../app/guides/page.tsx", import.meta.url), "utf8")
const guidesDescription = guidesPage.match(/In-depth guides for health-conscious diners in NYC\.[^"]+/)?.[0] ?? ""
assert.ok(guidesDescription.startsWith("In-depth guides for health-conscious diners in NYC"))
assert.ok(guidesDescription.length <= DESCRIPTION_MAX, `${guidesDescription.length}: ${guidesDescription}`)

const ourData = readFileSync(new URL("../app/about/our-data/page.tsx", import.meta.url), "utf8")
assert.match(ourData, /How Eat Real Food NYC sources, verifies, and scores/)
for (const count of [2212, 9999]) {
  const description = `How Eat Real Food NYC sources, verifies, and scores ${count.toLocaleString("en-US")} published restaurants using NYC Health Department data and dietary tags.`
  assert.ok(description.length <= DESCRIPTION_MAX, `${description.length}: ${description}`)
}

const statenIslandTitle = statenIslandHealthyTitle(34, 73)
assert.equal(statenIslandTitle, "Healthy Restaurants in Staten Island: 34 NYC Grade A")
assert.ok(statenIslandTitle.length <= TITLE_MAX, statenIslandTitle)
assert.equal(statenIslandTitle.includes("\u2014"), false)
const statenIslandDescription = statenIslandHealthyDescription({ count: 73, gradeA: 34, dataMonth: "Dec 2026" })
assert.match(statenIslandDescription, /73 healthy restaurants in Staten Island/)
assert.match(statenIslandDescription, /34 hold an official NYC DOHMH Grade A/)
assert.ok(statenIslandDescription.length <= DESCRIPTION_MAX, `${statenIslandDescription.length}: ${statenIslandDescription}`)
assert.equal(statenIslandDescription.includes("\u2014"), false)

const halalTitle = halalHubTitle(239, 156)
assert.equal(halalTitle, "Halal Restaurants NYC: 156 of 239 Grade A")
assert.ok(halalTitle.length <= TITLE_MAX, halalTitle)
const halalDescription = halalHubDescription({
  count: 239,
  gradeA: 156,
  graded: 172,
  split: "Manhattan 85, Brooklyn 79, Queens 59, Bronx 8, Staten Island 8",
  dataMonth: "Dec 2026",
})
assert.match(halalDescription, /156 of 172 graded halal restaurants in NYC hold a NYC DOHMH Grade A/)
assert.match(halalDescription, /239 published listings/)
assert.ok(halalDescription.length <= DESCRIPTION_MAX, `${halalDescription.length}: ${halalDescription}`)
assert.equal(halalDescription.includes("\u2014"), false)

const sohoTitle = sohoHalalTitle(8, 6)
assert.equal(sohoTitle, "Halal Food in SoHo | 6 NYC Grade A")
assert.ok(sohoTitle.length <= TITLE_MAX, sohoTitle)
const sohoDescription = sohoHalalDescription({ count: 8, gradeA: 6 })
assert.match(sohoDescription, /Halal food in SoHo: 8 published halal restaurants/)
assert.match(sohoDescription, /6 hold a NYC DOHMH Grade A/)
assert.ok(sohoDescription.length <= DESCRIPTION_MAX, `${sohoDescription.length}: ${sohoDescription}`)
assert.equal(sohoDescription.includes("\u2014"), false)

const statenIslandPage = readFileSync(new URL("../app/nyc/[borough]/healthy-restaurants/page.tsx", import.meta.url), "utf8")
const halalPage = readFileSync(new URL("../app/healthy-restaurants/[diet-type]/page.tsx", import.meta.url), "utf8")
const sohoHub = readFileSync(new URL("../components/neighborhood-diet-hub.tsx", import.meta.url), "utf8")
const ownerCallout = readFileSync(new URL("../components/hub-owner-callout.tsx", import.meta.url), "utf8")
assert.match(statenIslandPage, /statenIslandHealthyTitle/)
assert.match(statenIslandPage, /Grade A restaurants in Staten Island/)
assert.match(statenIslandPage, /href="\/nyc\/staten-island\/grade-a-restaurants"/)
assert.match(statenIslandPage, /href="\/healthy-restaurants\/grade-a"/)
assert.match(statenIslandPage, /<HubOwnerCallout place="Staten Island" \/>/)
assert.match(halalPage, /halalHubTitle/)
assert.match(halalPage, /href="\/nyc\/manhattan\/soho\/halal-restaurants"/)
assert.match(halalPage, /halal food in SoHo/)
assert.match(halalPage, /<HubOwnerCallout place="NYC halal" \/>/)
assert.match(sohoHub, /sohoHalalTitle/)
assert.match(sohoHub, /<HubOwnerCallout place="SoHo" \/>/)
assert.match(ownerCallout, /Own a Grade A restaurant here\?/)
assert.match(ownerCallout, /href="\/partner-with-us"/)
assert.match(ownerCallout, /href="\/badge"/)
assert.match(ownerCallout, /FIRST_TEN_HEADING/)
assert.match(ownerCallout, /30-day refundable first month/)
assert.match(ownerCallout, /12-month price lock/)
assert.equal(ownerCallout.includes("\u2014"), false)
assert.equal(ownerCallout.includes("\u2013"), false)

console.log("seo title tests passed")
for (const guide of GUIDES) {
  console.log(`${renderedTitleLength(guide.metaTitle).toString().padStart(2)}  ${withBrand(guide.metaTitle)}`)
}
