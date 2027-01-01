/**
 * Data rules for two cluster guides:
 *   /guides/high-protein-meals-nyc
 *   /guides/healthy-office-catering-nyc
 *
 * Pure functions only. The pages load rows from the database (published,
 * operational, current Grade A) and pass them in, so the rules can be tested
 * without a database. No database writes happen anywhere in this module.
 *
 * The restaurants table has no protein or catering flag. "Protein-forward"
 * is read from the listing's Google Maps type (steak house, seafood, poke and
 * so on) or a keto or paleo dietary tag. Office catering lists are Grade A
 * restaurants in a fixed set of business districts. Neither list is a menu
 * review, and nothing here says a restaurant caters or quotes a price.
 */
import { isCurrentGradeA } from "@/lib/latest-city-inspection"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { effectiveDietaryTags } from "@/lib/kosher-tag"

export interface ClusterGuideRow {
  name: string
  slug: string
  type: string | null
  borough: string | null
  neighborhood: string | null
  rating: number | null
  reviews: number | null
  dietary_tags: string | null
  inspection_grade: string | null
  inspection_date: string | null
  inspection_score: number | null
  inspection_camis: string | null
  latest_inspection_date: string | null
  latest_inspection_score: number | null
}

export interface ClusterGuideListing {
  name: string
  slug: string
  type: string | null
  borough: string
  neighborhood: string | null
  rating: number | null
  reviews: number | null
  tags: string[]
  /** Date of the current Grade A inspection, e.g. "March 4, 2026". */
  inspectedOn: string
  inspectedIso: string
}

export const PROTEIN_GUIDE_PATH = "/guides/high-protein-meals-nyc"
export const OFFICE_CATERING_GUIDE_PATH = "/guides/healthy-office-catering-nyc"

/** Listing types read as protein-forward. Matched case-insensitively against `type`. */
export const PROTEIN_TYPE_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: "Steak house", pattern: /\bsteak/i },
  { label: "Seafood", pattern: /\bseafood\b/i },
  { label: "Fish", pattern: /\bfish\b/i },
  { label: "Poke", pattern: /\bpok[eé]\b/i },
  { label: "Chicken and rotisserie", pattern: /\b(chicken|rotisserie)\b/i },
  { label: "Barbecue", pattern: /\b(barbecue|bbq)\b/i },
  { label: "Kebab and shawarma", pattern: /\b(kebab|kabob|shawarma|gyro)\b/i },
  { label: "Grill", pattern: /\bgrill\b/i },
  { label: "Churrascaria", pattern: /\bchurrasc/i },
]

/** Fried or wing-first types are left out even when they match a protein word. */
export const PROTEIN_TYPE_EXCLUSIONS = /\b(fried chicken|chicken wings?|wings|fish (and|&) chips|fast food)\b/i

/** Existing dietary tags that count as protein-forward on their own. */
export const PROTEIN_TAGS = ["keto", "paleo"] as const

export const PROTEIN_RULE =
  "A listing counts as protein-forward when its Google Maps type is a steak house, seafood, fish, poke, chicken or rotisserie, barbecue, kebab or shawarma, grill, or churrascaria restaurant, or when it carries the keto or paleo tag. Fried chicken, wing, and fish and chips shops are left out."

/** Business districts the office catering guide lists, in display order. */
export const OFFICE_DISTRICTS: ReadonlyArray<{ borough: string; neighborhood: string }> = [
  { borough: "Manhattan", neighborhood: "Midtown" },
  { borough: "Manhattan", neighborhood: "Midtown East" },
  { borough: "Manhattan", neighborhood: "Financial District" },
  { borough: "Manhattan", neighborhood: "Flatiron District" },
  { borough: "Manhattan", neighborhood: "Hudson Yards" },
  { borough: "Manhattan", neighborhood: "Chelsea" },
  { borough: "Queens", neighborhood: "Long Island City" },
  { borough: "Brooklyn", neighborhood: "Downtown Brooklyn" },
]

export const OFFICE_DIET_TAGS = ["vegan", "vegetarian", "gluten-free", "halal", "kosher", "dairy-free"] as const

export const BOROUGH_ORDER = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"] as const

export function proteinTypeLabel(row: Pick<ClusterGuideRow, "type" | "dietary_tags"> & { slug?: string }): string | null {
  const type = row.type?.trim() ?? ""
  if (type && !PROTEIN_TYPE_EXCLUSIONS.test(type)) {
    for (const entry of PROTEIN_TYPE_PATTERNS) {
      if (entry.pattern.test(type)) return entry.label
    }
  }
  const tags = effectiveDietaryTags(row.slug ?? "", row.dietary_tags)
  for (const tag of PROTEIN_TAGS) {
    if (tags.includes(tag)) return tag === "keto" ? "Keto tag" : "Paleo tag"
  }
  return null
}

export function isProteinForward(row: Pick<ClusterGuideRow, "type" | "dietary_tags"> & { slug?: string }): boolean {
  return proteinTypeLabel(row) !== null
}

function compareListings(a: ClusterGuideListing, b: ClusterGuideListing): number {
  const rating = (b.rating ?? 0) - (a.rating ?? 0)
  if (rating !== 0) return rating
  const reviews = (b.reviews ?? 0) - (a.reviews ?? 0)
  if (reviews !== 0) return reviews
  return a.slug.localeCompare(b.slug)
}

/** Current Grade A rows with a borough and an inspection date, as listings. */
export function toGradeAListings(rows: ClusterGuideRow[]): ClusterGuideListing[] {
  const out: ClusterGuideListing[] = []
  for (const row of rows) {
    if (!isCurrentGradeA(row)) continue
    const borough = row.borough?.trim()
    if (!borough) continue
    const status = currentInspectionStatus(row)
    if (!status.dateLong || !status.dateIso) continue
    out.push({
      name: row.name,
      slug: row.slug,
      type: row.type,
      borough,
      neighborhood: row.neighborhood?.trim() || null,
      rating: row.rating,
      reviews: row.reviews,
      tags: effectiveDietaryTags(row.slug, row.dietary_tags),
      inspectedOn: status.dateLong,
      inspectedIso: status.dateIso,
    })
  }
  return out.sort(compareListings)
}

export interface BoroughGroup {
  borough: string
  total: number
  shown: ClusterGuideListing[]
}

function groupByBorough(listings: ClusterGuideListing[], perBorough: number): BoroughGroup[] {
  return BOROUGH_ORDER.map((borough) => {
    const rows = listings.filter((row) => row.borough === borough)
    return { borough, total: rows.length, shown: rows.slice(0, perBorough) }
  })
}

export interface ProteinGuideData {
  total: number
  byType: Array<{ label: string; count: number }>
  boroughs: BoroughGroup[]
  /** First 10 of the citywide order, for the ItemList. */
  top: ClusterGuideListing[]
}

export const PROTEIN_PER_BOROUGH = 8

export function buildProteinGuideData(rows: ClusterGuideRow[]): ProteinGuideData {
  const labels = new Map<string, string>()
  for (const row of rows) {
    const label = proteinTypeLabel(row)
    if (label) labels.set(row.slug, label)
  }
  const listings = toGradeAListings(rows.filter((row) => labels.has(row.slug)))
  const counts = new Map<string, number>()
  for (const row of listings) {
    const label = labels.get(row.slug) as string
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const byType = PROTEIN_TYPE_PATTERNS.map((entry) => ({ label: entry.label, count: counts.get(entry.label) ?? 0 }))
    .concat([{ label: "Keto tag", count: counts.get("Keto tag") ?? 0 }, { label: "Paleo tag", count: counts.get("Paleo tag") ?? 0 }])
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  return {
    total: listings.length,
    byType,
    boroughs: groupByBorough(listings, PROTEIN_PER_BOROUGH),
    top: listings.slice(0, 10),
  }
}

export interface OfficeDistrict {
  borough: string
  neighborhood: string
  total: number
  shown: ClusterGuideListing[]
  dietCounts: Array<{ tag: string; count: number }>
}

export interface OfficeCateringData {
  total: number
  districts: OfficeDistrict[]
  top: ClusterGuideListing[]
}

export const OFFICE_PER_DISTRICT = 6

export function buildOfficeCateringData(rows: ClusterGuideRow[]): OfficeCateringData {
  const listings = toGradeAListings(rows)
  const districts = OFFICE_DISTRICTS.map((district) => {
    const inDistrict = listings.filter(
      (row) => row.borough === district.borough && row.neighborhood === district.neighborhood
    )
    return {
      ...district,
      total: inDistrict.length,
      shown: inDistrict.slice(0, OFFICE_PER_DISTRICT),
      dietCounts: OFFICE_DIET_TAGS.map((tag) => ({
        tag,
        count: inDistrict.filter((row) => row.tags.includes(tag)).length,
      })),
    }
  })
  const shown = districts.flatMap((district) => district.shown).sort(compareListings)
  return {
    total: districts.reduce((sum, district) => sum + district.total, 0),
    districts,
    top: shown.slice(0, 10),
  }
}

export function countPhrase(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}
