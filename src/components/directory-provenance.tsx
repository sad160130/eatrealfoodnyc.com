import Link from "next/link"
import { formatLongDate } from "@/lib/inspection-dates"
import { loadInspectionRefreshDate } from "@/lib/inspection-refresh"
import { DOHMH_DATASET_ID, DOHMH_DATASET_URL } from "@/lib/restaurant-closures"

export default async function DirectoryProvenance({
  retrievedAt,
  correctionHref = "/contact",
}: {
  retrievedAt?: Date | string | null
  correctionHref?: "/contact" | "/claim"
}) {
  let syncDate: Date | null = null
  if (retrievedAt instanceof Date) {
    syncDate = retrievedAt
  } else if (typeof retrievedAt === "string" && retrievedAt.trim()) {
    const parsed = new Date(retrievedAt)
    syncDate = Number.isNaN(parsed.getTime()) ? null : parsed
  } else {
    try {
      syncDate = await loadInspectionRefreshDate()
    } catch {
      syncDate = null
    }
  }

  return (
    <aside
      className="mt-8 border-t pt-6 text-sm"
      style={{ borderTopColor: "var(--hairline)", color: "var(--color-muted)", maxWidth: "62ch" }}
      aria-label="Directory data provenance"
    >
      <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
        Data provenance
      </p>
      <dl className="mt-3 space-y-2 leading-relaxed">
        <div>
          <dt className="inline font-medium" style={{ color: "var(--color-text)" }}>
            Source:{" "}
          </dt>
          <dd className="inline">
            NYC DOHMH Restaurant Inspection Results, dataset{" "}
            <a
              href={DOHMH_DATASET_URL}
              className="underline underline-offset-2"
              style={{ color: "var(--color-jade)" }}
              rel="noopener noreferrer"
              target="_blank"
            >
              {DOHMH_DATASET_ID}
            </a>
          </dd>
        </div>
        <div>
          <dt className="inline font-medium" style={{ color: "var(--color-text)" }}>
            License:{" "}
          </dt>
          <dd className="inline">NYC Open Data public record</dd>
        </div>
        <div>
          <dt className="inline font-medium" style={{ color: "var(--color-text)" }}>
            Retrieval/Sync date:{" "}
          </dt>
          <dd className="inline">
            {syncDate ? (
              <time dateTime={syncDate.toISOString().slice(0, 10)}>{formatLongDate(syncDate)}</time>
            ) : (
              "No inspection sync date is stored"
            )}
          </dd>
        </div>
        <div>
          <dt className="inline font-medium" style={{ color: "var(--color-text)" }}>
            Correction:{" "}
          </dt>
          <dd className="inline">
            <Link
              href={correctionHref}
              className="underline underline-offset-2"
              style={{ color: "var(--color-jade)" }}
            >
              Report an issue
            </Link>
          </dd>
        </div>
      </dl>
    </aside>
  )
}
