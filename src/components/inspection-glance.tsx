import OfficialGradeLink from "@/components/official-grade-link"
import type { InspectionGlance } from "@/lib/inspection-glance"

/**
 * Server-rendered answer block. Every figure comes from InspectionGlance,
 * which is built from the stored listing and, when a CAMIS read succeeds,
 * NYC Open Data 43nn-pn8j.
 */
export default function InspectionGlanceBlock({
  glance,
  name,
  camis,
}: {
  glance: InspectionGlance
  name: string
  camis?: string | null
}) {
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
        <div>
          <dt className="eyebrow">Latest inspection</dt>
          <dd className="tabular">{glance.dateLabel ?? "Not on file"}</dd>
        </div>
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
      {glance.latestViolations != null ? (
        <p className="mt-2 text-sm" style={{ color: "var(--color-text)" }}>
          Violations on that inspection:{" "}
          <span className="tabular font-semibold">{glance.latestViolations}</span>.
        </p>
      ) : null}
      {glance.history.length > 0 ? (
        <div className="mt-5">
          <h3 className="text-base" style={{ fontFamily: "Georgia, serif", color: "var(--color-forest)" }}>
            Grade history
          </h3>
          <ol className="mt-2 space-y-1 text-sm" style={{ color: "var(--color-text)" }}>
            {glance.history.map((row) => (
              <li key={row.dateIso}>{row.line}</li>
            ))}
          </ol>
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
