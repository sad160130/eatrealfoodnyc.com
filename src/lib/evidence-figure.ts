/**
 * First-hand research screenshots (a DOHMH record, a menu, an open data page).
 * The caption says what the screenshot shows, where it came from, and the day
 * it was captured. It is never presented as anything else.
 */

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

export interface EvidenceFigureData {
  /** Site path of a WebP under /public, for example /evidence/record.webp. */
  src: string
  alt: string
  /** What the screenshot shows, as one sentence without the source or date. */
  caption: string
  /** The page the screenshot was taken from. */
  sourceUrl: string
  /** Capture day, YYYY-MM-DD. */
  capturedOn: string
}

/** "2026-12-15" -> "December 15, 2026". Throws on anything that is not a calendar day. */
export function formatCaptureDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) throw new Error(`capturedOn must be YYYY-MM-DD, got "${iso}"`)
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) throw new Error(`capturedOn is not a calendar day: "${iso}"`)
  return `${MONTHS[month - 1]} ${day}, ${m[1]}`
}

/** Link text for the source: the host name without www. */
export function sourceLabel(sourceUrl: string): string {
  return new URL(sourceUrl).hostname.replace(/^www\./, "")
}

/** The caption sentence without a trailing period, so the figcaption adds exactly one. */
export function captionLead(caption: string): string {
  return caption.trim().replace(/[.\s]+$/, "")
}

export function absoluteImageUrl(src: string): string {
  return /^https?:\/\//.test(src) ? src : `${SITE_URL}${src.startsWith("/") ? "" : "/"}${src}`
}

export function buildEvidenceImageObject(data: EvidenceFigureData) {
  const captured = formatCaptureDate(data.capturedOn)
  return {
    "@context": "https://schema.org",
    "@type": "ImageObject",
    contentUrl: absoluteImageUrl(data.src),
    caption: `${captionLead(data.caption)}. Source: ${data.sourceUrl}. Captured ${captured}.`,
    creditText: "Eat Real Food NYC",
  }
}
