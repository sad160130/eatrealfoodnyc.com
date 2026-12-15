import { formatInspectionMonth } from "./seo-titles"
import { parseInspectionDate } from "./inspection-dates"
import { isHostKitchenPermit } from "./host-kitchen"
import { currentInspectionStatus } from "./current-inspection-status"
import { inspectionCorrectionFor, notYetInspectedStatus } from "./inspection-correction"
import { officialGradeFacts, officialListingOpening } from "./official-grade"

export function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function finish(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim()
  return cleaned.endsWith(".") ? cleaned : `${cleaned}.`
}

/** Keep a factual sentence inside 25–45 words by adding or dropping optional clauses. */
export function fitCapsule(required: string, optional: string[]): string {
  let text = finish(required)
  for (const clause of optional) {
    if (wordCount(text) >= 25) break
    const next = finish(`${text.replace(/\.$/, "")}. ${clause.replace(/\.$/, "")}`)
    if (wordCount(next) <= 45) text = next
  }
  while (wordCount(text) > 45 && text.includes(". ")) {
    text = finish(text.slice(0, text.lastIndexOf(". ")))
  }
  return text
}

export function restaurantCapsule(input: {
  name: string
  neighborhood: string | null
  borough: string | null
  grade: string | null
  statusLabel?: string | null
  score: number | null
  inspectionDate: string | null
  tags: string[]
  address: string | null
  type: string | null
  slug?: string | null
  inspectionAttribution?: string | null
  inspectionCamis?: string | null
  inspectionPermitDba?: string | null
  latestInspectionDate?: string | null
  latestInspectionScore?: number | null
}) {
  const place = [input.neighborhood, input.borough].filter(Boolean).join(", ") || "New York City"
  const correction = inspectionCorrectionFor(input.slug)
  if (correction?.notYetInspected) return notYetInspectedStatus(input.name, correction.camis)
  const current = currentInspectionStatus({
    inspection_grade: input.grade,
    inspection_score: input.score,
    inspection_date: input.inspectionDate,
    inspection_camis: input.inspectionCamis,
    latest_inspection_date: input.latestInspectionDate,
    latest_inspection_score: input.latestInspectionScore,
  })
  const month = current.status === "A" || current.status === "B" || current.status === "C"
    ? formatInspectionMonth(current.dateIso)
    : formatInspectionMonth(input.inspectionDate)
  const grade = current.status === "A" || current.status === "B" || current.status === "C"
    ? current.status
    : input.grade?.trim() || null
  if (current.pendingNewer && current.dateLabel && current.score != null) {
    const cuisine = input.type?.trim().replace(/\s+restaurant$/i, "") ?? ""
    const address = input.address?.trim() ?? ""
    const status = `has a newer city inspection: ${current.dateLabel}, ${current.score} points, grade pending re-inspection`
    if (cuisine && address) {
      const article = /^[aeiou]/i.test(cuisine) ? "an" : "a"
      return `${input.name}, ${article} ${cuisine.toLowerCase()} restaurant at ${address} in ${place}, ${status}.`
    }
    if (cuisine) {
      const article = /^[aeiou]/i.test(cuisine) ? "an" : "a"
      return `${input.name}, ${article} ${cuisine.toLowerCase()} restaurant in ${place}, ${status}.`
    }
    if (address) return `${input.name} at ${address} in ${place} ${status}.`
    return fitCapsule(`${input.name} in ${place} ${status}`, [])
  }
  const official = current.status === "A" || current.status === "B" || current.status === "C"
    ? officialGradeFacts({
        grade: current.status,
        camis: input.inspectionCamis,
        attribution: input.inspectionAttribution,
        score: current.score,
        inspectionDate: current.dateIso,
      })
    : null
  if (official) {
    return officialListingOpening({
      name: input.name,
      place,
      type: input.type,
      address: input.address,
      facts: official,
    })
  }
  const shownScore = current.status === "A" || current.status === "B" || current.status === "C" ? current.score : input.score
  if (isHostKitchenPermit(input.inspectionAttribution) && grade && input.inspectionCamis) {
    const dba = input.inspectionPermitDba?.trim() || "the host kitchen"
    const score = shownScore != null ? `, score ${shownScore}` : ""
    const dated = month ? `, ${month}` : ""
    return fitCapsule(
      `${input.name} in ${place} is inspected under ${dba}'s host kitchen permit, CAMIS ${input.inspectionCamis}, which holds NYC DOHMH Grade ${grade}${score}${dated}`,
      []
    )
  }
  let required: string
  if (grade && shownScore != null && month) {
    required = `${input.name} in ${place} holds NYC DOHMH Grade ${grade} (score ${shownScore}, inspected ${month})`
  } else if (grade && month) {
    required = `${input.name} in ${place} holds NYC DOHMH Grade ${grade}, inspected ${month}`
  } else if (grade && shownScore != null) {
    required = `${input.name} in ${place} holds NYC DOHMH Grade ${grade}, score ${shownScore}`
  } else if (grade) {
    required = `${input.name} in ${place} holds NYC DOHMH Grade ${grade}`
  } else if (input.statusLabel) {
    required = `${input.name} in ${place} is listed as ${input.statusLabel} by NYC DOHMH`
  } else {
    required = `${input.name} in ${place} has no NYC DOHMH grade matched on this listing`
  }
  const optional: string[] = []
  if (input.tags.length > 0) optional.push(`It is tagged ${input.tags.slice(0, 3).join(", ")}`)
  if (input.address) optional.push(`The address on file is ${input.address}`)
  if (input.type) optional.push(`The listed cuisine is ${input.type}`)
  if (!grade && input.score == null && !month) {
    optional.push("No inspection score or inspection date is stored either")
  }
  return fitCapsule(required, optional)
}

export function neighborhoodCapsule(input: {
  neighborhood: string
  count: number
  graded: number
  gradeA: number
  latestMonth: string | null
  tagged: number
}) {
  const asOf = input.latestMonth ? ` Data as of ${input.latestMonth}` : ""
  const required = input.graded > 0
    ? `Of ${input.graded} graded restaurants in ${input.neighborhood}, ${input.gradeA} hold NYC DOHMH Grade A.${asOf}`
    : `${input.neighborhood} has ${input.count} published restaurants in this directory. None has a matched NYC DOHMH grade`
  const optional = [
    `${input.count} restaurants are published here in total`,
    input.tagged > 0 ? `${input.tagged} of those listings carry at least one dietary tag` : "None of the published listings carries a dietary tag",
  ]
  return fitCapsule(required, optional)
}

export function dietCapsule(input: {
  label: string
  count: number
  gradeA: number
  gradeB: number
  gradeC: number
  latestMonth: string | null
}) {
  const graded = input.gradeA + input.gradeB + input.gradeC
  const asOf = input.latestMonth ? ` Data as of ${input.latestMonth}` : ""
  const required = graded > 0
    ? `${input.count} ${input.label.toLowerCase()} restaurants are published in NYC. ${graded} have a NYC DOHMH letter grade: ${input.gradeA} A, ${input.gradeB} B, and ${input.gradeC} C.${asOf}`
    : `${input.count} ${input.label.toLowerCase()} restaurants are published in NYC. None has a matched NYC DOHMH letter grade`
  return fitCapsule(required, [
    "A letter is shown only when a DOHMH record is matched to the listing",
  ])
}

export function inspectionFact(raw: string | null) {
  const date = parseInspectionDate(raw)
  return date ? date.toISOString().slice(0, 10) : null
}

export interface GradeACapsuleListing {
  name: string
  /** Long inspection date of the current Grade A visit, e.g. "March 4, 2026". */
  inspectedOn: string
}

export const GRADE_A_CAPSULE_MIN_WORDS = 40
export const GRADE_A_CAPSULE_MAX_WORDS = 60
export const GRADE_A_CAPSULE_MIN_LISTINGS = 3
export const GRADE_A_CAPSULE_MAX_LISTINGS = 5

function joinList(items: string[]) {
  if (items.length <= 1) return items.join("")
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`
}

/**
 * Answer capsule for the top of a neighborhood hub. It names the first three
 * to five current Grade A listings in hub order, each with its grade and the
 * date of that inspection, and ends with a "Data as of" sentence. It aims for
 * 40 to 60 words. Returns null when fewer than three current Grade A listings
 * are given, so the caller can fall back to the count capsule.
 */
export function gradeACapsule(input: {
  neighborhood: string
  listings: GradeACapsuleListing[]
  graded: number
  gradeA: number
  dataAsOf: string | null
}): string | null {
  const usable = input.listings.filter((row) => row.name.trim() && row.inspectedOn.trim())
  if (usable.length < GRADE_A_CAPSULE_MIN_LISTINGS) return null

  const asOf = input.dataAsOf ? `Data as of ${input.dataAsOf}.` : ""
  const optional = [
    input.graded > 0
      ? `${input.gradeA} of ${input.graded} graded restaurants in ${input.neighborhood} hold Grade A.`
      : "",
    "Grades come from NYC DOHMH inspection records.",
  ].filter(Boolean)

  const build = (count: number, extras: string[]) => {
    const named = usable
      .slice(0, count)
      .map((row) => `${row.name.trim()} (Grade A, inspected ${row.inspectedOn.trim()})`)
    const lead = `Current NYC DOHMH Grade A picks in ${input.neighborhood} include ${joinList(named)}.`
    return [lead, ...extras, asOf].filter(Boolean).join(" ")
  }

  const maxCount = Math.min(GRADE_A_CAPSULE_MAX_LISTINGS, usable.length)
  let count = maxCount
  while (count > GRADE_A_CAPSULE_MIN_LISTINGS && wordCount(build(count, [])) > GRADE_A_CAPSULE_MAX_WORDS) {
    count -= 1
  }
  let extras: string[] = []
  for (const clause of optional) {
    if (wordCount(build(count, extras)) >= GRADE_A_CAPSULE_MIN_WORDS) break
    const next = [...extras, clause]
    if (wordCount(build(count, next)) <= GRADE_A_CAPSULE_MAX_WORDS) extras = next
  }
  return build(count, extras)
}
