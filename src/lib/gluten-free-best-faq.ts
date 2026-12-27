import { normalizeDisplayDashes } from "@/lib/display-dashes"

/** Locked AI Answer Watch question. Exact wording, gluten-free hub only. */
export const GLUTEN_FREE_BEST_QUESTION = "Best gluten-free restaurants in NYC"

/** How many Grade A names from the rendered gluten-free cards go in the answer. */
export const GLUTEN_FREE_BEST_PICK_LIMIT = 3

export const GLUTEN_FREE_BEST_DATASET = "NYC DOHMH dataset 43nn-pn8j"

export const GLUTEN_FREE_BEST_GRADE_SENTENCE =
  "Grade A is an official NYC DOHMH food-safety inspection letter, not a taste ranking."

export interface GlutenFreeBestFaqInput {
  /** Published gluten-free listings. Same count the hub already prints. */
  count: number
  /** Current Grade A count from the hub grade stats. */
  gradeA: number
  /** Listings with an A, B, or C. Same graded total the hub already prints. */
  graded: number
  /**
   * Display names of Grade A cards already rendered on the page, in that
   * order. The answer keeps the first few.
   */
  names: readonly string[]
}

function n(value: number): string {
  return value.toLocaleString("en-US")
}

function whole(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.trunc(value))
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ""
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
}

/** First few Grade A display names, with em and en dashes removed. */
export function glutenFreeBestNames(names: readonly string[]): string[] {
  const cleaned: string[] = []
  const seen = new Set<string>()
  for (const name of names) {
    const text = normalizeDisplayDashes(name).replace(/\s+/g, " ").trim()
    if (!text || seen.has(text)) continue
    seen.add(text)
    cleaned.push(text)
    if (cleaned.length >= GLUTEN_FREE_BEST_PICK_LIMIT) break
  }
  return cleaned
}

function figures(count: number, gradeA: number, graded: number): string {
  const listed = `${n(count)} gluten-free ${count === 1 ? "restaurant is" : "restaurants are"} listed`
  const source = `(${GLUTEN_FREE_BEST_DATASET})`
  if (gradeA <= 0) {
    const none = graded > 0
      ? `None of ${n(graded)} with a letter grade holds Grade A`
      : "None has a matched NYC DOHMH letter grade"
    return `${listed}. ${none} ${source}.`
  }
  const verb = gradeA === 1 ? "holds" : "hold"
  const ofGraded = graded >= gradeA ? ` of ${n(graded)} with a letter grade` : ""
  return `${listed}, and ${n(gradeA)}${ofGraded} ${verb} Grade A ${source}.`
}

/**
 * Plain text for the visible FAQ and the FAQPage acceptedAnswer.
 * Counts come from the caller so they stay the hub's live figures.
 */
export function glutenFreeBestAnswer(input: GlutenFreeBestFaqInput): string {
  const count = whole(input.count)
  const gradeA = whole(input.gradeA)
  const graded = whole(input.graded)
  const picks = gradeA > 0 ? glutenFreeBestNames(input.names) : []
  const named = picks.length > 0 ? ` Grade A listings on this page include ${joinNames(picks)}.` : ""
  return normalizeDisplayDashes(
    `Best gluten-free restaurants in NYC: ${figures(count, gradeA, graded)}${named} ${GLUTEN_FREE_BEST_GRADE_SENTENCE}`
  )
}

export function glutenFreeBestFaq(input: GlutenFreeBestFaqInput): { question: string; answer: string } {
  return {
    question: GLUTEN_FREE_BEST_QUESTION,
    answer: glutenFreeBestAnswer(input),
  }
}
