import { prisma } from "@/lib/db"
import { closedSlugs } from "@/config/listing-overrides"
import { PUBLISHED_LISTING_WHERE } from "@/lib/site-stats"
import {
  normalizeGradeLookupQuery,
  presentGradeLookupResult,
  type GradeLookupResult,
} from "@/lib/grade-lookup"

const LOOKUP_LIMIT = 12

export async function lookupPublishedGrades(rawQuery: string): Promise<GradeLookupResult[]> {
  const q = normalizeGradeLookupQuery(rawQuery)
  if (q.length < 2) return []
  const closed = closedSlugs()
  const rows = await prisma.restaurant.findMany({
    where: {
      ...PUBLISHED_LISTING_WHERE,
      name: { contains: q, mode: "insensitive" },
      ...(closed.length > 0 ? { slug: { notIn: closed } } : {}),
    },
    select: {
      slug: true,
      name: true,
      neighborhood: true,
      borough: true,
      address: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      is_published: true,
    },
    orderBy: [{ name: "asc" }, { slug: "asc" }],
    take: LOOKUP_LIMIT,
  })
  return rows
    .map((row) => presentGradeLookupResult(row))
    .filter((row): row is GradeLookupResult => row != null)
}
