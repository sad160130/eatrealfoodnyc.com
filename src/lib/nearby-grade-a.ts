import { cache } from "react"
import { prisma } from "@/lib/db"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { inspectionCorrectionFor } from "@/lib/inspection-correction"
import { PUBLISHED_LISTING_WHERE } from "@/lib/directory-stats"
import { parseInspectionDate } from "@/lib/inspection-dates"
import { parseDietaryTags } from "@/lib/utils"
import { isClosedNoReopen, loadClosedNoReopenIndex } from "@/lib/closure-status-load"

const KM_PER_DEG_LAT = 111
const MILES_PER_KM = 0.621371
const NEARBY_MAX = 6
const NEARBY_MIN = 4

function shownNearbyGrade(row: {
  slug?: string | null
  name?: string | null
  borough?: string | null
  address?: string | null
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
  inspection_camis?: string | null
  inspection_attribution?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
}) {
  if (inspectionCorrectionFor(row.slug)?.notYetInspected) {
    return { grade: null, score: null, inspectionDate: null, gradeA: 0 }
  }
  const current = currentInspectionStatus(row)
  const storedIso = parseInspectionDate(row.inspection_date)?.toISOString().slice(0, 10) ?? null
  const shifted = current.dateIso != null && current.dateIso !== storedIso
  const grade = current.status === "A" || current.status === "B" || current.status === "C"
    ? current.status
    : current.status === "grade pending"
      ? "Z"
      : row.inspection_grade
  return {
    grade,
    score: current.score,
    inspectionDate: current.dateIso ?? row.inspection_date,
    gradeA: current.status === "A" ? 1 : 0,
  }
}

function haversineMiles(aLat: number, aLng: number, bLat: number, bLng: number) {
  const dLat = ((bLat - aLat) * Math.PI) / 180
  const dLng = ((bLng - aLng) * Math.PI) / 180
  const lat1 = (aLat * Math.PI) / 180
  const lat2 = (bLat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h)) * MILES_PER_KM
}

export interface NearbyGradeA {
  slug: string
  name: string
  miles: number
  score: number | null
  inspectionDate: string | null
  tags: string[]
  rating: number | null
  grade: string | null
}

type NearbyCandidate = NearbyGradeA & { shared: number; sameNeighborhood: number; gradeA: number }

function rankNearby(rows: NearbyCandidate[]): NearbyGradeA[] {
  return [...rows]
    .sort((a, b) =>
      b.sameNeighborhood - a.sameNeighborhood
      || b.gradeA - a.gradeA
      || b.shared - a.shared
      || a.miles - b.miles
      || (b.rating ?? -1) - (a.rating ?? -1)
      || a.slug.localeCompare(b.slug)
    )
    .slice(0, NEARBY_MAX)
    .map(({ shared: _shared, sameNeighborhood: _same, gradeA: _gradeA, ...row }) => row)
}

export const nearbyGradeA = cache(async function nearbyGradeA(input: {
  id: number
  latitude: number | null
  longitude: number | null
  neighborhood: string | null
  borough: string | null
  dietaryTags: string | null
}): Promise<NearbyGradeA[]> {
  if (input.latitude == null || input.longitude == null) return fallback(input)
  await loadClosedNoReopenIndex()
  const tags = new Set(parseDietaryTags(input.dietaryTags))
  const hood = (input.neighborhood ?? "").trim().toLowerCase()
  const box = async (miles: number): Promise<NearbyCandidate[]> => {
    const lat = miles / (KM_PER_DEG_LAT * MILES_PER_KM)
    const lng = lat / Math.cos((input.latitude! * Math.PI) / 180)
    const rows = await prisma.restaurant.findMany({
      where: {
        ...PUBLISHED_LISTING_WHERE,
        id: { not: input.id },
        latitude: { gte: input.latitude! - lat, lte: input.latitude! + lat },
        longitude: { gte: input.longitude! - lng, lte: input.longitude! + lng },
      },
      select: {
        slug: true,
        name: true,
        neighborhood: true,
        latitude: true,
        longitude: true,
        inspection_grade: true,
        inspection_score: true,
        inspection_date: true,
        inspection_camis: true,
        inspection_attribution: true,
        latest_inspection_date: true,
        latest_inspection_score: true,
        address: true,
        borough: true,
        dietary_tags: true,
        rating: true,
      },
    })
    return rows
      .filter((row) => row.latitude != null && row.longitude != null)
      .filter((row) => !isClosedNoReopen(row.inspection_camis))
      .map((row) => {
        const sharedTags = parseDietaryTags(row.dietary_tags).filter((tag) => tags.has(tag))
        const shown = shownNearbyGrade(row)
        return {
          slug: row.slug,
          name: row.name,
          miles: haversineMiles(input.latitude!, input.longitude!, row.latitude!, row.longitude!),
          score: shown.score,
          inspectionDate: shown.inspectionDate,
          tags: sharedTags,
          rating: row.rating,
          grade: shown.grade,
          shared: sharedTags.length,
          sameNeighborhood: (row.neighborhood ?? "").trim().toLowerCase() === hood && hood ? 1 : 0,
          gradeA: shown.gradeA,
        }
      })
      .filter((row) => row.miles <= miles)
  }
  let found: NearbyCandidate[] = []
  for (const miles of [0.75, 1.5, 3]) {
    found = await box(miles)
    if (found.length >= NEARBY_MIN) break
  }
  const ranked = rankNearby(found)
  if (ranked.length >= NEARBY_MIN) return ranked
  const backup = await fallback(input)
  const seen = new Set(ranked.map((row) => row.slug))
  return [...ranked, ...backup.filter((row) => !seen.has(row.slug))].slice(0, NEARBY_MAX)
})

async function fallback(input: {
  id: number
  neighborhood: string | null
  borough: string | null
  dietaryTags?: string | null
}): Promise<NearbyGradeA[]> {
  if (!input.neighborhood || !input.borough) return []
  await loadClosedNoReopenIndex()
  const tags = new Set(parseDietaryTags(input.dietaryTags ?? null))
  const rows = await prisma.restaurant.findMany({
    where: {
      ...PUBLISHED_LISTING_WHERE,
      id: { not: input.id },
      neighborhood: input.neighborhood,
      borough: input.borough,
    },
    orderBy: [{ rating: "desc" }, { reviews: "desc" }],
    take: NEARBY_MAX,
    select: {
      slug: true,
      name: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      inspection_attribution: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      address: true,
      borough: true,
      dietary_tags: true,
      rating: true,
    },
  })
  return rows.filter((row) => !isClosedNoReopen(row.inspection_camis)).map((row) => {
    const shown = shownNearbyGrade(row)
    return {
      slug: row.slug,
      name: row.name,
      miles: 0,
      score: shown.score,
      inspectionDate: shown.inspectionDate,
      tags: parseDietaryTags(row.dietary_tags).filter((tag) => tags.has(tag)).slice(0, 3),
      rating: row.rating,
      grade: shown.grade,
    }
  })
}
