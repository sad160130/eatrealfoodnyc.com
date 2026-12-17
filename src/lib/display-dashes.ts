/**
 * Visible copy on diet and allergy listing pages. Stored names, slugs, and
 * CAMIS stay as they are. CTR test pages keep the original characters.
 */

const RANGE = /(\d)\s*[\u2013\u2014]\s*(\d)/g
const DASH = /\s*[\u2013\u2014]\s*/g

/** Numeric ranges become "0 to 13". Other em or en dashes become " - ". */
export function normalizeDisplayDashes(text: string): string {
  return text.replace(RANGE, "$1 to $2").replace(DASH, " - ")
}

/** The Grade Pending placard. A lone en dash does not fit a letter plaque. */
export const PENDING_PLAQUE = "N/A"

export function visiblePlaque(plaque: string): string {
  if (plaque === "\u2013" || plaque === "\u2014") return PENDING_PLAQUE
  return plaque
}
