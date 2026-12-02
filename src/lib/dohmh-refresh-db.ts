import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import type { InspectionWrite } from "@/lib/dohmh-grade"
import type { LatestInspectionWrite } from "@/lib/latest-city-inspection"

/** One statement per batch. A replay changes zero rows when the values already match. */
const WRITE_BATCH_SIZE = 50

/**
 * Updates grade, score, inspection date, and the CAMIS those values came from.
 * Leaves `updated_at` alone: that column is the publish clock, not the inspection date.
 * Does not set host-kitchen attribution.
 */
export async function applyInspectionWrites(writes: InspectionWrite[]): Promise<number> {
  let written = 0
  for (let offset = 0; offset < writes.length; offset += WRITE_BATCH_SIZE) {
    const batch = writes.slice(offset, offset + WRITE_BATCH_SIZE)
    const values = Prisma.join(
      batch.map(
        (write) =>
          Prisma.sql`(${write.id}::int, ${write.toGrade}::text, ${write.toScore}::int, ${write.toDate}::text, ${write.camis}::text)`
      )
    )
    written += await prisma.$executeRaw`
      UPDATE restaurants AS r
      SET
        inspection_grade = v.grade,
        inspection_score = v.score,
        inspection_date = v.inspection_date,
        inspection_camis = v.camis
      FROM (VALUES ${values}) AS v(id, grade, score, inspection_date, camis)
      WHERE r.id = v.id
        AND (
          r.inspection_grade IS DISTINCT FROM v.grade
          OR r.inspection_score IS DISTINCT FROM v.score
          OR r.inspection_date IS DISTINCT FROM v.inspection_date
          OR r.inspection_camis IS DISTINCT FROM v.camis
        )
    `
  }
  return written
}

/**
 * Stores a newer ungraded inspection, or clears one after a graded visit.
 * Does not write inspection_grade, inspection_score, or inspection_date.
 */
export async function applyLatestInspectionWrites(writes: LatestInspectionWrite[]): Promise<number> {
  let written = 0
  for (let offset = 0; offset < writes.length; offset += WRITE_BATCH_SIZE) {
    const batch = writes.slice(offset, offset + WRITE_BATCH_SIZE)
    const values = Prisma.join(
      batch.map(
        (write) =>
          Prisma.sql`(${write.id}::int, ${write.date}::text, ${write.score}::int, ${write.inspectionType}::text)`
      )
    )
    written += await prisma.$executeRaw`
      UPDATE restaurants AS r
      SET
        latest_inspection_date = v.latest_date,
        latest_inspection_score = v.latest_score,
        latest_inspection_type = v.latest_type
      FROM (VALUES ${values}) AS v(id, latest_date, latest_score, latest_type)
      WHERE r.id = v.id
        AND (
          r.latest_inspection_date IS DISTINCT FROM v.latest_date
          OR r.latest_inspection_score IS DISTINCT FROM v.latest_score
          OR r.latest_inspection_type IS DISTINCT FROM v.latest_type
        )
    `
  }
  return written
}
