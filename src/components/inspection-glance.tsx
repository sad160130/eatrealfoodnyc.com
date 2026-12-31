import Link from "next/link"
import OfficialGradeLink from "@/components/official-grade-link"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { violationCounts, type InspectionGlance, type ViolationLine } from "@/lib/inspection-glance"

/**
 * Server-rendered answer block. Every figure comes from InspectionGlance,
 * which is built from the stored listing and, when a CAMIS read succeeds,
 * NYC Open Data 43nn-pn8j.
 */
export default function InspectionGlanceBlock({
  glance,
  name,
  camis,
  violationLines = [],
  recordDate = null,
  historyTruncated = false,
  enriched = false,
  inspectionType = null,
  gradeDateLabel = null,
  factSentence = null,
  dataAsOf = null,
  cityFileRead = false,
}: {
  glance: InspectionGlance
  name: string
  camis?: string | null
  violationLines?: ViolationLine[]
  recordDate?: string | null
  historyTruncated?: boolean
  enriched?: boolean
  inspectionType?: string | null
  gradeDateLabel?: string | null
  factSentence?: string | null
  dataAsOf?: string | null
  cityFileRead?: boolean
}) {
  const counts = violationCounts(violationLines)
  const shownLines = enriched ? violationLines : violationLines.slice(0, 25)
  const asOf = dataAsOf ?? recordDate
  return (
    <section
      className="mt-8 border-t pt-6"
      style={{ borderTopColor: "var(--hairline)", maxWidth: "65ch" }}
      aria-labelledby="inspection-review-glance"
    >
      <p className="eyebrow">NYC DOHMH</p>
      <h2 id="inspection-review-glance" className="h2-serif mt-2">
        Inspection review at a glance
      </h2>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="eyebrow">Current grade</dt>
          <dd>{glance.statusLabel}</dd>
        </div>
        <div>
          <dt className="eyebrow">Latest score</dt>
          <dd className="tabular">{glance.score ?? "Not on file"}</dd>
        </div>
        {enriched ? (
          <div>
            <dt className="eyebrow">Grade date</dt>
            <dd className="tabular">{gradeDateLabel ?? "Not on file"}</dd>
          </div>
        ) : null}
        <div>
          <dt className="eyebrow">Latest inspection</dt>
          <dd className="tabular">{glance.dateLabel ?? "Not on file"}</dd>
        </div>
        {enriched ? (
          <div>
            <dt className="eyebrow">Inspection type</dt>
            <dd>{inspectionType ?? "Not on file"}</dd>
          </div>
        ) : null}
        <div>
          <dt className="eyebrow">Inspections on record</dt>
          <dd className="tabular">{glance.inspectionCountLabel}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="eyebrow">Versus previous inspection</dt>
          <dd>{glance.trendLabel}</dd>
        </div>
      </dl>
      <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
        {glance.summary}
      </p>
      {enriched && factSentence ? (
        <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
          {factSentence}
        </p>
      ) : null}
      {glance.statusLabel === "Grade pending" ? (
        <p className="mt-3 text-sm">
          <Link
            href="/guides/what-does-grade-pending-mean"
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            What does Grade Pending mean?
          </Link>
        </p>
      ) : null}
      {glance.latestViolations != null ? (
        <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
          Violations on that inspection:{" "}
          <span className="tabular font-semibold">{glance.latestViolations}</span>.
          {counts.total > 0 ? (
            <>
              {" "}
              The city file lists {counts.critical} critical and {counts.notCritical} not critical
              {counts.other > 0 ? `, plus ${counts.other} other` : ""}.
            </>
          ) : null}
        </p>
      ) : enriched && cityFileRead && glance.dateLabel ? (
        <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
          The city file lists no violation rows on that inspection.
        </p>
      ) : null}
      {shownLines.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-base" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
            Violation categories on the latest inspection
          </h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm" style={{ color: "var(--color-text)" }}>
            {shownLines.map((line, index) => (
              <li key={`${line.code}-${index}`}>
                <span className="tabular">{line.code}</span> {line.critical}
                {line.summary ? `: ${line.summary}` : ""}
              </li>
            ))}
          </ul>
          {!enriched && violationLines.length > shownLines.length ? (
            <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
              The city file lists {violationLines.length} violation rows on that visit. The first {shownLines.length} are above.
            </p>
          ) : null}
          <p className="mt-2 text-sm" style={{ color: "var(--color-muted)" }}>
            Source: NYC Open Data 43nn-pn8j{recordDate ? `, record date ${recordDate}` : ""}.
            {enriched && asOf ? ` Data as of ${asOf}.` : ""}
          </p>
        </div>
      ) : enriched ? (
        <p className="mt-4 text-sm" style={{ color: "var(--color-muted)" }}>
          Source: NYC Open Data 43nn-pn8j{recordDate ? `, record date ${recordDate}` : ""}.
          {asOf ? ` Data as of ${asOf}.` : ""}
        </p>
      ) : null}
      {glance.history.length > 0 ? (
        <div className="mt-5">
          <h3 className="text-base" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
            Grade history
          </h3>
          <table className="mt-2 w-full text-sm" style={{ color: "var(--color-text)" }}>
            <caption className="sr-only">Every inspection date on file for this CAMIS</caption>
            <thead>
              <tr className="text-left">
                <th className="py-1 pr-3 font-medium">Date</th>
                <th className="py-1 pr-3 font-medium">Score</th>
                <th className="py-1 pr-3 font-medium">Grade</th>
                <th className="py-1 font-medium">Violations</th>
              </tr>
            </thead>
            <tbody>
              {glance.history.map((row) => {
                const parsed = parseInspectionDate(row.dateIso)
                return (
                  <tr key={row.dateIso} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                    <td className="py-1 pr-3 tabular">
                      <time dateTime={row.dateIso}>{parsed ? formatLongDate(parsed) : row.dateIso}</time>
                    </td>
                    <td className="py-1 pr-3 tabular">{row.score ?? "None"}</td>
                    <td className="py-1 pr-3">{row.gradeLabel}</td>
                    <td className="py-1 tabular">{row.violations}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {historyTruncated ? (
            <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
              The city file has more inspection dates than this table shows.
            </p>
          ) : null}
        </div>
      ) : null}
      <p className="mt-4 text-sm">
        <OfficialGradeLink
          name={name}
          camis={camis}
          label="Violations and full grade history, NYC Open Data 43nn-pn8j"
        />
      </p>
    </section>
  )
}
