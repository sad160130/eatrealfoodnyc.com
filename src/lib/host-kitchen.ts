import permit from "@/data/heavy-plate-host-permit.json"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { letterGrade } from "@/lib/seo-titles"

export const HOST_KITCHEN_ATTRIBUTION = "inspected_under_host_kitchen_permit"
export const HOST_KITCHEN_CARD_NOTE = "inspected under host kitchen permit"

const MENU_URL = "https://www.wonder.com/order/upper-west-side/the-heavy-plate-midtown-east"
const INSTAGRAM_URL = "https://www.instagram.com/theheavy.plate/"

export function isHostKitchenPermit(value: string | null | undefined): boolean {
  return value === HOST_KITCHEN_ATTRIBUTION
}

function longDate(iso: string): string {
  const parsed = parseInspectionDate(iso)
  return parsed ? formatLongDate(parsed) : iso
}

export const HEAVY_PLATE = {
  name: "The Heavy Plate",
  slug: "the-heavy-plate-midtown-east",
  address: "800 Third Avenue, New York, NY 10022",
  street: "800 Third Avenue",
  city: "New York",
  state: "NY",
  borough: "Manhattan",
  neighborhood: "Midtown East",
  latitude: permit.latitude,
  longitude: permit.longitude,
  website: MENU_URL,
  instagram: INSTAGRAM_URL,
  email: "theheavyplate5@gmail.com",
  inspection_grade: permit.grade,
  inspection_score: permit.score,
  inspection_date: "10/2/2025",
  inspection_camis: permit.camis,
  inspection_permit_dba: permit.dba,
  inspection_attribution: HOST_KITCHEN_ATTRIBUTION,
  business_status: "OPERATIONAL",
} as const

export interface HostKitchenNote {
  inspectionType: string
  permitCuisine: string
  ntaCode: string
  ntaLabel: string
  recordDateLabel: string
  datasetUrl: string
  violations: Array<{ code: string; critical: string; summary: string }>
  inspectionIso: string
}

export function hostKitchenNote(slug: string): HostKitchenNote | null {
  if (slug !== HEAVY_PLATE.slug) return null
  return {
    inspectionType: permit.inspectionType,
    permitCuisine: permit.cuisineDescription,
    ntaCode: permit.nta,
    ntaLabel: "Turtle Bay-East Midtown",
    recordDateLabel: longDate(permit.recordDate),
    datasetUrl: permit.datasetUrl,
    violations: permit.violations,
    inspectionIso: permit.inspectionDate,
  }
}

export function heavyPlateAbout(): string {
  const when = longDate(permit.inspectionDate)
  const gradeWhen = longDate(permit.gradeDate)
  return [
    "The Heavy Plate is a Wonder delivery and pickup brand.",
    "It is not in the city's inspection file under its own name.",
    `Food is cooked at Wonder's Midtown East kitchen, ${HEAVY_PLATE.address}, which is inspected under Wonder's permit, CAMIS ${permit.camis}.`,
    `That permit currently holds NYC DOHMH Grade ${permit.grade}, score ${permit.score}, from a ${permit.inspectionType} on ${when} (grade date ${gradeWhen}).`,
    "That is also the latest inspection of any type in the file for this CAMIS.",
    "The Heavy Plate describes the food as hearty grain bowls and loaded burritos, available through Wonder.",
  ].join(" ")
}

export function hostKitchenGradeValue(gradeTitle: string): string {
  return `${gradeTitle} (inspected under host kitchen permit)`
}

export function hostKitchenFaqs(input: {
  name: string
  grade: string | null
  score: number | null
  inspectionDate: string | null
  address: string | null
  camis: string | null
  permitDba: string | null
  menuUrl: string | null
  instagramUrl: string | null
}): Array<{ question: string; answer: string }> {
  const grade = letterGrade(input.grade)
  const when = input.inspectionDate ? longDate(input.inspectionDate) : null
  const note = hostKitchenNote(HEAVY_PLATE.slug)
  const camis = input.camis ?? HEAVY_PLATE.inspection_camis
  const dba = input.permitDba ?? HEAVY_PLATE.inspection_permit_dba
  const address = input.address ?? HEAVY_PLATE.address
  const type = note?.inspectionType
  const score = input.score
  const band = score == null ? null : score <= 13 ? "A" : score <= 27 ? "B" : "C"
  return [
    {
      question: "What is the grade?",
      answer: grade
        ? `Wonder's permit, CAMIS ${camis}, currently holds NYC DOHMH Grade ${grade}${score != null ? `, score ${score}` : ""}${type ? `, from a ${type}` : ""}${when ? ` on ${when}` : ""}. ${input.name} does not hold that grade under its own name.`
        : `No letter grade is stored for the host permit.`,
    },
    {
      question: "Whose permit is it?",
      answer: `The grade is on ${dba}'s permit, CAMIS ${camis}, at ${address}. ${input.name} is inspected under that host kitchen permit. It has no CAMIS of its own in dataset 43nn-pn8j.`,
    },
    {
      question: "Where do they cook?",
      answer: `Food is cooked at Wonder's Midtown East kitchen, ${address}.`,
    },
    {
      question: "How do I order?",
      answer: [
        input.menuUrl ? `Order from the Wonder menu at ${input.menuUrl}.` : null,
        input.instagramUrl ? `Instagram is ${input.instagramUrl}.` : null,
      ]
        .filter(Boolean)
        .join(" "),
    },
    {
      question: "When was the kitchen last inspected?",
      answer: when
        ? `${when}. That is the latest inspection of any type in the file for CAMIS ${camis}, and it is also the grade date.`
        : `No inspection date is stored for CAMIS ${camis}.`,
    },
    {
      question: `What does a score of ${score ?? "the stored score"} mean?`,
      answer:
        score != null && band
          ? `${score} is in the ${band} band. A covers 0–13 points, B 14–27, and C 28 or more. The score is on Wonder's permit, not a separate ${input.name} inspection.`
          : `No inspection score is stored on the host permit.`,
    },
  ]
}
