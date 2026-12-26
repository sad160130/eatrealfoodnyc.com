import Link from "next/link"
import {
  gradeACuisineHeading,
  gradeACuisinePath,
  gradeACuisineStartersForScope,
} from "@/lib/grade-a-cuisine"

export default function GradeACuisineLinks({
  borough,
  neighborhood,
  citywide = false,
}: {
  borough?: string | null
  neighborhood?: string | null
  citywide?: boolean
}) {
  const starters = gradeACuisineStartersForScope({ borough, neighborhood, citywide })
  if (starters.length === 0) return null
  return (
    <div className="mt-12">
      <h2 className="h2-serif">Grade A by cuisine and neighborhood</h2>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-text)", maxWidth: "62ch" }}>
        These lists keep published listings whose stored type matches the cuisine and whose matched NYC DOHMH grade is A.
      </p>
      <ul className="mt-4 flex flex-wrap gap-3">
        {starters.map((starter) => (
          <li key={gradeACuisinePath(starter)}>
            <Link
              href={gradeACuisinePath(starter)}
              className="underline underline-offset-4"
              style={{ color: "var(--color-jade)" }}
            >
              {gradeACuisineHeading(starter)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
