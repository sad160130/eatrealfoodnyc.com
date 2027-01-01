import { kosherCertification, KOSHER_CERTIFIED_SLUGS } from "@/data/kosher-certifications"
import { parseDietaryTags } from "@/lib/utils"

export { kosherCertification, KOSHER_CERTIFIED_SLUGS }
export type { KosherCertification } from "@/data/kosher-certifications"

export const KOSHER_COMPASS_NYC_URL = "https://kosher-compass.com/en/cities/new-york/"

/**
 * Parsed dietary tags for display, hubs, search, and schema.
 * The stored kosher tag stays in the database. A listing keeps it only
 * when a named certifier is on file for that slug.
 */
export function effectiveDietaryTags(slug: string, dietaryTags: string | null): string[] {
  const tags = parseDietaryTags(dietaryTags)
  if (kosherCertification(slug)) return tags
  return tags.filter((tag) => tag !== "kosher")
}

export function effectiveDietaryTagsString(slug: string, dietaryTags: string | null): string | null {
  const tags = effectiveDietaryTags(slug, dietaryTags)
  return tags.length > 0 ? tags.join("|") : null
}

export function listingHasEffectiveTag(
  slug: string,
  dietaryTags: string | null,
  tag: string
): boolean {
  return effectiveDietaryTags(slug, dietaryTags).includes(tag)
}

export function filterRowsByEffectiveTag<T extends { slug: string; dietary_tags?: string | null }>(
  rows: readonly T[],
  tag: string
): T[] {
  return rows.filter((row) => listingHasEffectiveTag(row.slug, row.dietary_tags ?? null, tag))
}

export function withEffectiveDietaryTags<T extends { slug: string; dietary_tags?: string | null }>(
  row: T
): T {
  return { ...row, dietary_tags: effectiveDietaryTagsString(row.slug, row.dietary_tags ?? null) }
}

export function kosherFaqAnswer(name: string, agency: string): string {
  return `Yes. ${name} is certified kosher by ${agency}. Certification can change, so check the current certificate at the restaurant.`
}
