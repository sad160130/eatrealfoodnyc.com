import { FOOD_SAFETY_SENTENCE } from "./nta-grade-share"
import { spokenBorough } from "./utils"

function spokenPlace(place: string, borough?: string): string {
  return borough ? `${place}, ${spokenBorough(borough)}` : spokenBorough(place)
}

export type HubFaq = { question: string; answer: string }

function n(value: number) {
  return value.toLocaleString("en-US")
}

/** Present-tense verb for a count. One holds; any other count holds the plural. */
export function pluralVerb(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural
}

function share(part: number, whole: number) {
  if (whole <= 0) return null
  return `${Math.round((part / whole) * 100)}%`
}

export function placeIntro(input: {
  place: string
  borough?: string
  count: number
  gradeA: number
  gradeB: number
  gradeC: number
  latestMonth: string | null
  diets: Array<{ label: string; count: number }>
  neighborhoodCount?: number
}): string[] {
  const where = spokenPlace(input.place, input.borough)
  const graded = input.gradeA + input.gradeB + input.gradeC
  const paragraphs: string[] = []
  const first: string[] = []
  if (input.count < 5) {
    first.push(`${where} has ${n(input.count)} published ${input.count === 1 ? "listing" : "listings"} in this directory. The set is small, and the page stays in the index because the count comes from published rows.`)
  } else {
    first.push(`${where} has ${n(input.count)} published healthy restaurants in this directory.`)
  }
  if (graded > 0) {
    const aShare = share(input.gradeA, graded)
    first.push(`${n(input.gradeA)} of ${n(graded)} with an A, B, or C ${pluralVerb(input.gradeA, "holds", "hold")} Grade A${aShare ? ` (${aShare})` : ""}. ${n(input.gradeB)} ${pluralVerb(input.gradeB, "holds", "hold")} Grade B and ${n(input.gradeC)} ${pluralVerb(input.gradeC, "holds", "hold")} Grade C.`)
  } else {
    first.push("None of these published listings has a matched A, B, or C.")
  }
  if (input.latestMonth) first.push(`The newest inspection date on file is ${input.latestMonth}.`)
  if (input.neighborhoodCount && input.neighborhoodCount > 0) {
    first.push(`The listings sit in ${n(input.neighborhoodCount)} ${input.neighborhoodCount === 1 ? "neighborhood" : "neighborhoods"}.`)
  }
  paragraphs.push(first.join(" "))

  const diets = input.diets.filter((diet) => diet.count >= 3).slice(0, 3)
  if (diets.length > 0) {
    paragraphs.push(`Tags with at least 3 listings: ${diets.map((diet) => `${n(diet.count)} ${diet.label.toLowerCase()}`).join(", ")}. A tag is applied only when the restaurant identifies that way or has substantial menu coverage.`)
  }
  return paragraphs
}

export function placeFaqs(input: {
  place: string
  borough?: string
  count: number
  gradeA: number
  graded: number
  topNeighborhood?: { name: string; count: number } | null
  diets: Array<{ label: string; count: number }>
}): HubFaq[] {
  const where = spokenPlace(input.place, input.borough)
  const faqs: HubFaq[] = [
    {
      question: `How many healthy restaurants are listed in ${where}?`,
      answer: `${n(input.count)} published restaurants are listed in ${where}.`,
    },
  ]
  if (input.graded > 0 && input.gradeA > 0) {
    const aShare = share(input.gradeA, input.graded)
    faqs.push({
      question: `How many restaurants in ${where} hold Grade A?`,
      answer: `${n(input.gradeA)} of ${n(input.graded)} listings with an A, B, or C ${pluralVerb(input.gradeA, "holds", "hold")} Grade A${aShare ? ` (${aShare} of graded listings)` : ""}. Listings without a letter are not counted as Grade A.`,
    })
  }
  if (input.topNeighborhood && input.topNeighborhood.count > 0) {
    faqs.push({
      question: `Which ${input.place} neighborhood has the most published listings?`,
      answer: `${input.topNeighborhood.name} has ${n(input.topNeighborhood.count)} published listings, the most of any neighborhood in ${where} in this directory.`,
    })
  }
  for (const diet of input.diets.filter((diet) => diet.count > 0).slice(0, 3)) {
    faqs.push({
      question: `How many ${diet.label.toLowerCase()} restaurants are listed in ${where}?`,
      answer: `${n(diet.count)} published ${diet.count === 1 ? "listing carries" : "listings carry"} the ${diet.label.toLowerCase()} tag in ${where}.`,
    })
  }
  return faqs
}

export function dietIntro(input: {
  label: string
  place: string
  count: number
  gradeA: number
  graded: number
}): string {
  const name = input.label.toLowerCase()
  const size = input.count < 5
    ? `This directory lists ${n(input.count)} ${name} ${input.count === 1 ? "restaurant" : "restaurants"} in ${input.place}. That is a small published set, and the page stays indexed because the count is computed from those rows.`
    : `This directory lists ${n(input.count)} ${name} restaurants in ${input.place}.`
  const grades = input.graded > 0
    ? ` ${n(input.gradeA)} of ${n(input.graded)} with an A, B, or C ${pluralVerb(input.gradeA, "holds", "hold")} Grade A.`
    : " None of them has a matched A, B, or C."
  return `${size}${grades} A missing grade is not counted as Grade A.`
}

/** NYC Health Department calorie labeling guide (verified April 2018 FAQ). */
export const NYC_CALORIE_LABELING_URL =
  "https://www.nyc.gov/assets/doh/downloads/pdf/permit/cal-label-faq.pdf"

/**
 * Health Code §81.50: a covered establishment includes a food service
 * establishment in a chain with 15 or more locations nationally, doing
 * business under the same name and offering substantially the same menu
 * items. Menus and menu boards must show the calories in each standard item.
 * The Health Department FAQ states the same 15-location threshold.
 */
export const NYC_CALORIE_POSTING_FACT =
  "NYC Health Code Article 81.50 requires a food service establishment in a chain of 15 or more locations nationally, under the same name and with substantially the same menu items, to post the number of calories for each standard menu item on menus and menu boards."

export const NYC_CALORIE_MENU_ANSWER =
  `${NYC_CALORIE_POSTING_FACT} The NYC Health Department states the same 15-location threshold in its calorie labeling guide. This page does not list calorie numbers for any restaurant.`

export function calorieMenuParts(): { beforeLink: string; linkText: string; afterLink: string } {
  const linkText = "calorie labeling guide"
  const marker = `its ${linkText}`
  const at = NYC_CALORIE_MENU_ANSWER.indexOf(marker)
  return {
    beforeLink: NYC_CALORIE_MENU_ANSWER.slice(0, at + "its ".length),
    linkText,
    afterLink: NYC_CALORIE_MENU_ANSWER.slice(at + marker.length),
  }
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ""
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
}

function lowCalorieGradeSentence(input: { count: number; gradeA: number; gradeB: number; gradeC: number; graded: number }): string {
  if (input.graded <= 0) {
    return `None of the ${n(input.count)} published low-calorie restaurants has a matched NYC DOHMH letter grade. A missing letter is not Grade A.`
  }
  return `${n(input.gradeA)} of ${n(input.graded)} graded low-calorie restaurants ${pluralVerb(input.gradeA, "holds", "hold")} a NYC DOHMH Grade A. ${n(input.gradeB)} ${pluralVerb(input.gradeB, "holds", "hold")} Grade B and ${n(input.gradeC)} ${pluralVerb(input.gradeC, "holds", "hold")} Grade C. A listing with no letter is not Grade A.`
}

export function lowCalorieNearMeFaqs(input: {
  count: number
  gradeA: number
  gradeB: number
  gradeC: number
  graded: number
  boroughs: Array<{ name: string; count: number }>
  neighborhoods: Array<{ name: string; borough: string; count: number }>
  latestDate: string | null
}): HubFaq[] {
  const noun = input.count === 1 ? "restaurant" : "restaurants"
  const listed = `${n(input.count)} published low-calorie ${noun} in NYC`
  const boroughs = [...input.boroughs].filter((row) => row.count > 0).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  const neighborhoods = [...input.neighborhoods].filter((row) => row.count > 0).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name) || a.borough.localeCompare(b.borough))
  const placeBits: string[] = []
  if (boroughs.length > 0) {
    const top = boroughs[0].count
    const leaders = boroughs.filter((row) => row.count === top).map((row) => row.name)
    placeBits.push(
      leaders.length === 1
        ? `${leaders[0]} has ${n(top)}, the most of any borough in this set.`
        : `${joinNames(leaders)} are tied for the most of any borough, with ${n(top)} each.`
    )
  }
  if (neighborhoods.length > 0) {
    const top = neighborhoods[0].count
    const leaders = neighborhoods.filter((row) => row.count === top)
    placeBits.push(
      leaders.length === 1
        ? `${leaders[0].name} in ${leaders[0].borough} has ${n(top)} published low-calorie listings, the most of any neighborhood in this set.`
        : `${joinNames(leaders.map((row) => `${row.name} in ${row.borough}`))} are tied for the most of any neighborhood, with ${n(top)} published low-calorie listings each.`
    )
  }
  if (input.latestDate) {
    placeBits.push(`The newest matched NYC DOHMH inspection date in this set is ${input.latestDate}.`)
  }
  const places = placeBits.join(" ")
  const grades = lowCalorieGradeSentence(input)
  return [
    {
      question: "Where can I find low calorie food near me in NYC?",
      answer: `Pick a borough or neighborhood on this page. It lists ${listed}. ${places}`.replace(/\s+/g, " ").trim(),
    },
    {
      question: "Where can I find a low calorie lunch near me in NYC?",
      answer: `This page does not split the list by meal, so it does not count a separate lunch set. It lists ${listed}. ${places}`.replace(/\s+/g, " ").trim(),
    },
    {
      question: "Are low calorie restaurants in NYC Grade A?",
      answer: grades,
    },
    {
      question: "Which NYC restaurants post calories on the menu?",
      answer: NYC_CALORIE_MENU_ANSWER,
    },
    {
      question: "What are the best low calorie restaurants in NYC?",
      answer: input.graded > 0
        ? `This page does not rank taste. It lists ${listed}. ${n(input.gradeA)} of ${n(input.graded)} with a letter grade ${pluralVerb(input.gradeA, "holds", "hold")} a NYC DOHMH Grade A.`
        : `This page does not rank taste. It lists ${listed}. None has a matched NYC DOHMH letter grade.`,
    },
  ]
}

export function dietFaqs(input: {
  label: string
  place: string
  count: number
  gradeA: number
  graded: number
  topBorough?: { name: string; count: number } | null
  topNeighborhood?: { name: string; borough: string; count: number } | null
  policy: string
}): HubFaq[] {
  const name = input.label.toLowerCase()
  const faqs: HubFaq[] = [
    {
      question: `How many ${name} restaurants are listed in ${input.place}?`,
      answer: `${n(input.count)} ${name} restaurants are published in ${input.place}. ${input.graded > 0 ? `${n(input.gradeA)} of ${n(input.graded)} with a letter grade ${pluralVerb(input.gradeA, "holds", "hold")} Grade A.` : "None has a matched A, B, or C."}`,
    },
  ]
  if (input.topBorough && input.topBorough.count > 0) {
    faqs.push({
      question: `Which borough has the most listed ${name} restaurants?`,
      answer: `${input.topBorough.name} has ${n(input.topBorough.count)}, the most of the five boroughs in this directory.`,
    })
  }
  if (input.topNeighborhood && input.topNeighborhood.count > 0) {
    faqs.push({
      question: `Which neighborhood has the most listed ${name} restaurants?`,
      answer: `${input.topNeighborhood.name} in ${input.topNeighborhood.borough} has ${n(input.topNeighborhood.count)} published ${name} listings, the most of any neighborhood in this set.`,
    })
  }
  faqs.push({
    question: `What does the ${name} tag mean?`,
    answer: input.policy,
  })
  return faqs
}

/** Kosher diet hub only. Questions stay on grades so the guide owns the citywide count. */
export function kosherGradeFaqs(input: {
  count: number
  gradeA: number
  gradeB: number
  gradeC: number
  graded: number
}): HubFaq[] {
  const split = input.graded > 0
    ? `${n(input.gradeA)} of ${n(input.graded)} graded published listings hold a NYC DOHMH Grade A. ${n(input.gradeB)} hold Grade B and ${n(input.gradeC)} hold Grade C.`
    : `None of the ${n(input.count)} published listings has a matched NYC DOHMH letter grade.`
  return [
    {
      question: "How are kosher restaurant health grades split in NYC?",
      answer: `${split} ${FOOD_SAFETY_SENTENCE}`,
    },
    {
      question: "What does the kosher tag mean on the health grades page?",
      answer: "A kosher tag means the restaurant identifies as kosher or has substantial kosher menu coverage. It is not a certification this directory issues. This page is the NYC DOHMH grade breakdown for that published set.",
    },
  ]
}
