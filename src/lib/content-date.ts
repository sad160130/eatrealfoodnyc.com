/**
 * Calendar day of the last text or data revision.
 * Sitemap lastmod and JSON-LD dateModified both read this. A deploy, a
 * rebuild, and another page's inspection do not move it.
 */
export function guideContentDate(guide: {
  publishedDate: string
  updatedDate?: string | null
}): string {
  const updated = guide.updatedDate?.trim()
  return updated || guide.publishedDate
}

/** YYYY-MM-DD, or null when the value is not a calendar day. */
export function calendarDay(value: string | Date | null | undefined): string | null {
  if (value == null) return null
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    return value.toISOString().slice(0, 10)
  }
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim())
  return match ? match[1] : null
}

export function freshnessAgrees(
  lastmod: string | Date | null | undefined,
  dateModified: string | Date | null | undefined
): boolean {
  const left = calendarDay(lastmod)
  const right = calendarDay(dateModified)
  return left !== null && left === right
}
