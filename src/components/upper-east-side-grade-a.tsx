import type { ReactNode } from "react"
import Link from "next/link"
import { DOHMH_DATASET } from "@/config/data-product"
import { currentInspectionStatus } from "@/lib/current-inspection-status"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { displayListingName } from "@/lib/listing-display-name"

export const UPPER_EAST_SIDE_GRADE_A_PATH = "/nyc/manhattan/upper-east-side/grade-a-restaurants"

export const GRADE_A_POINTS_DEFINITION =
  "NYC DOHMH Grade A means 0 to 13 violation points on the latest graded inspection."

export interface UpperEastSideGradeARow {
  slug: string
  name: string
  address: string | null
  inspection_grade?: string | null
  inspection_score?: number | null
  inspection_date?: string | null
  inspection_camis?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
}

export function isUpperEastSideGradeAScope(scope: {
  boroughName?: string
  neighborhoodName?: string
  page: number
}): boolean {
  return (
    scope.page === 1 &&
    scope.boroughName === "Manhattan" &&
    scope.neighborhoodName === "Upper East Side"
  )
}

export function upperEastSideGradeAFaqs(count: number, asOf: string | null) {
  const dated = asOf
    ? ` The newest inspection date or record edit among those listings is ${asOf}.`
    : ""
  return [
    {
      question: "What does a NYC DOHMH Grade A mean?",
      answer: `${GRADE_A_POINTS_DEFINITION} The letter is issued by the NYC Department of Health and Mental Hygiene. Grade A is a food-safety grade, not a health claim. The source file is NYC Open Data dataset ${DOHMH_DATASET.id}.`,
    },
    {
      question: "How many Grade A restaurants are in Upper East Side?",
      answer: `${count.toLocaleString("en-US")} published operational restaurants in this directory, in Upper East Side, have a matched NYC Department of Health and Mental Hygiene Grade A.${dated} That count is not every restaurant in Upper East Side with a Grade A.`,
    },
  ]
}

function scoreLabel(score: number | null): string {
  return score == null ? "None" : String(score)
}

function dateLabel(row: UpperEastSideGradeARow): string {
  const current = currentInspectionStatus(row)
  const inspected = current.date ?? parseInspectionDate(row.inspection_date)
  if (inspected) return formatLongDate(inspected)
  return row.inspection_date?.trim() || "No inspection date on file"
}

export default function UpperEastSideGradeAAnswer({
  count,
  asOf,
  listings,
  nameCounts,
  afterIntro,
}: {
  count: number
  asOf: string | null
  listings: UpperEastSideGradeARow[]
  nameCounts: ReadonlyMap<string, number>
  afterIntro?: ReactNode
}) {
  const countLabel = count.toLocaleString("en-US")
  const dated = asOf
    ? ` The newest inspection date or record edit among those listings is ${asOf}.`
    : ""
  const rows = [...listings].sort((a, b) => {
    const left = displayListingName(a.name, a.address, nameCounts)
    const right = displayListingName(b.name, b.address, nameCounts)
    return left.localeCompare(right, "en", { sensitivity: "base" })
  })

  return (
    <div className="mt-6 max-w-3xl text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
      <p>
        Upper East Side has {countLabel} published restaurants in this directory whose matched NYC Department of Health and Mental Hygiene grade is A.{dated} {GRADE_A_POINTS_DEFINITION} Grade A is a food-safety grade, not a health claim. That count is the published directory set, not every restaurant in Upper East Side with a Grade A.
      </p>
      <p className="mt-3">
        The source file is{" "}
        <a
          href={DOHMH_DATASET.url}
          className="underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          NYC Open Data dataset {DOHMH_DATASET.id}
        </a>
        , DOHMH New York City Restaurant Inspection Results.
      </p>
      {afterIntro}

      <h2 className="h2-serif mt-10">Upper East Side Grade A comparison</h2>
      <p className="mt-3">
        Published Grade A listings in Upper East Side, with the matched score and latest inspection date. Names are alphabetical. This table is not a ranking and it is not every restaurant in Upper East Side with a Grade A.
      </p>
      <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="px-3 py-3 text-left">
            {countLabel} published Grade A listings in Upper East Side. Score is the matched NYC DOHMH violation-point total.
          </caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Restaurant</th>
              <th scope="col" className="px-3 py-2 font-medium">Address</th>
              <th scope="col" className="px-3 py-2 font-medium">Grade A score</th>
              <th scope="col" className="px-3 py-2 font-medium">Latest inspection date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const current = currentInspectionStatus(row)
              return (
                <tr key={row.slug} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                  <td className="px-3 py-2">
                    <Link
                      href={`/restaurants/${row.slug}`}
                      className="underline underline-offset-4"
                      style={{ color: "var(--color-jade)" }}
                    >
                      {displayListingName(row.name, row.address, nameCounts)}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{row.address?.trim() || "No address on file"}</td>
                  <td className="px-3 py-2 tabular">{scoreLabel(current.score)}</td>
                  <td className="px-3 py-2">{dateLabel(row)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
