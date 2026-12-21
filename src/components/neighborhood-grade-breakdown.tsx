import {
  neighborhoodGradeSummary,
  publishedShare,
  type NeighborhoodGradeBreakdown,
} from "@/lib/neighborhood-grade-breakdown"

function n(value: number): string {
  return value.toLocaleString("en-US")
}

export default function NeighborhoodGradeBreakdownTable({
  neighborhood,
  breakdown,
}: {
  neighborhood: string
  breakdown: NeighborhoodGradeBreakdown
}) {
  const rows: Array<{ label: string; count: number }> = [
    { label: "Grade A", count: breakdown.gradeA },
    { label: "Grade B", count: breakdown.gradeB },
    { label: "Grade C", count: breakdown.gradeC },
    { label: "Grade Pending", count: breakdown.gradePending },
    { label: "No matched letter", count: breakdown.noLetter },
    { label: "Total published", count: breakdown.total },
  ]
  return (
    <section className="mt-10" aria-labelledby="neighborhood-grade-breakdown">
      <h2 id="neighborhood-grade-breakdown" className="h2-serif">
        NYC DOHMH grades in {neighborhood}
      </h2>
      <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
        {neighborhoodGradeSummary(neighborhood, breakdown)}
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm" style={{ borderCollapse: "collapse" }}>
          <caption className="sr-only">
            NYC DOHMH grade breakdown for published restaurants in {neighborhood}
          </caption>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--hairline)" }}>
              <th scope="col" className="py-2 pr-4 font-semibold" style={{ color: "var(--color-forest)" }}>
                Grade
              </th>
              <th scope="col" className="py-2 pr-4 font-semibold tabular" style={{ color: "var(--color-forest)" }}>
                Published listings
              </th>
              <th scope="col" className="py-2 font-semibold tabular" style={{ color: "var(--color-forest)" }}>
                Share of published
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} style={{ borderBottom: "1px solid var(--hairline)" }}>
                <th scope="row" className="py-2 pr-4 font-normal" style={{ color: "var(--color-text)" }}>
                  {row.label}
                </th>
                <td className="py-2 pr-4 tabular">{n(row.count)}</td>
                <td className="py-2 tabular">{publishedShare(row.count, breakdown.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
        NYC DOHMH inspection letters on this page are matched from NYC Open Data. Grade A is under 14 points. Grade B is 14 to 27 points. Grade C is 28 or more. Grade Pending is not a letter grade.
      </p>
    </section>
  )
}
