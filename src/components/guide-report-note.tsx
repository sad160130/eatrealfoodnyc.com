import Link from "next/link"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"

/**
 * One in-body sentence pointing a guide at the inspection report.
 * The lead-in is the guide's own context. The food-safety sentence stays.
 * Omit `recordDate` to keep the fall 2026 extract date. Pass null when the
 * live record date is not on file. Do not pass the build clock.
 */
export default function GuideReportNote({
  children,
  recordDate,
}: {
  children: string
  recordDate?: string | null
}) {
  const date = recordDate === undefined ? "November 13, 2026" : recordDate?.trim() || "not on file"
  return (
    <p className="mb-8 text-lg leading-relaxed text-gray-700">
      {children}{" "}
      <Link href="/data/nyc-restaurant-health-grade-report" className="font-semibold text-jade hover:text-forest">
        NYC restaurant inspection report
      </Link>
      . {FOOD_SAFETY_SENTENCE} Figures are from NYC Open Data dataset 43nn-pn8j, record date {date}.
    </p>
  )
}
