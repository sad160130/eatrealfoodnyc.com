/**
 * Hero copy for /catering.
 *
 * Counts come from getDirectorySnapshot(), which reads loadLiveSiteStats().
 * That is the same Grade A count as the homepage (gradeAListings). Do not
 * hardcode a number: the holiday page can show an older ISR render of this
 * same helper, and its borough list drops rows with no borough.
 *
 * Nothing here books a restaurant, quotes a price, or promises a reply time.
 * The payment disclosure is one sentence, rendered once above the form.
 */

export const CATERING_FORM_ID = "catering-request"

export const CATERING_HERO_HEADING = "Office and holiday party food from a Grade A kitchen"

export const CATERING_HERO_CTA_LABEL = "Send a free catering request"

export const CATERING_FORM_DISCLOSURE =
  "The request is free. This form does not take payment or list prices. We save it and may share it with restaurants. A restaurant decides whether it caters."

export interface CateringHeroCopyInput {
  /** Published operational listings. Same field as the homepage. */
  published: number
  /** Published listings whose matched grade is current Grade A. */
  gradeA: number
}

export interface CateringHeroCopy {
  heading: string
  subhead: string
  ctaLabel: string
  disclosure: string
}

function count(value: number): string {
  return value.toLocaleString("en-US")
}

function whole(value: number): number {
  return Number.isInteger(value) && value > 0 ? value : 0
}

/**
 * Dream outcome in the heading. Proof and the one-form effort in the subhead.
 * A zero Grade A count does not claim one exists. A missing published count
 * does not invent one. The disclosure is separate so the hero does not repeat it.
 */
export function cateringHeroCopy(input: CateringHeroCopyInput): CateringHeroCopy {
  const published = whole(input.published)
  const gradeA = whole(input.gradeA)
  const effort = "One short form sends the date, the headcount, and the neighborhood."
  let subhead = `${effort} A NYC Department of Health grade is shown when an inspection record is matched.`
  if (gradeA > 0 && published > 0) {
    subhead = `${count(gradeA)} of ${count(published)} published listings hold a NYC Department of Health Grade A. ${effort}`
  } else if (published > 0) {
    subhead = `${count(published)} published listings. A NYC Department of Health grade is shown when an inspection record is matched. ${effort}`
  }
  return {
    heading: CATERING_HERO_HEADING,
    subhead,
    ctaLabel: CATERING_HERO_CTA_LABEL,
    disclosure: CATERING_FORM_DISCLOSURE,
  }
}
