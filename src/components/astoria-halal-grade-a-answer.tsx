import Link from "next/link"
import { DOHMH_DATASET } from "@/config/data-product"
import {
  ASTORIA_HALAL_QUESTION,
  astoriaHalalGradeACount,
  astoriaHalalGradeANamedListings,
  isAstoriaHalalAnswerScope,
  type AstoriaHalalListing,
} from "@/lib/astoria-halal-answer"

export default function AstoriaHalalGradeAAnswer({
  boroughName,
  neighborhoodName,
  tag,
  path,
  listings,
  nameCounts,
  dataDate,
}: {
  boroughName: string
  neighborhoodName: string
  tag: string
  path: string
  listings: AstoriaHalalListing[]
  nameCounts: ReadonlyMap<string, number>
  dataDate: string | null
}) {
  if (!isAstoriaHalalAnswerScope({ boroughName, neighborhoodName, tag, path })) return null

  const published = listings.length
  const gradeA = astoriaHalalGradeACount(listings)
  const named = astoriaHalalGradeANamedListings(listings, nameCounts)
  const dated = dataDate ? ` Data as of ${dataDate}.` : ""

  return (
    <section
      className="border-b"
      style={{ borderBottomColor: "var(--hairline)", backgroundColor: "var(--color-cream)" }}
      aria-labelledby="astoria-halal-grade-a-answer"
    >
      <div className="mx-auto max-w-7xl px-6 py-8">
        <h2 id="astoria-halal-grade-a-answer" className="h2-serif">
          {ASTORIA_HALAL_QUESTION}
        </h2>
        <p className="dek mt-3" style={{ maxWidth: "62ch" }}>
          {gradeA.toLocaleString("en-US")} of {published.toLocaleString("en-US")} published halal
          restaurants in Astoria have a matched NYC DOHMH Grade A.{dated} The letter is the current
          matched city inspection grade. Source:{" "}
          <a
            href={DOHMH_DATASET.url}
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
            rel="noopener"
          >
            NYC Open Data {DOHMH_DATASET.id}
          </a>
          .
        </p>
        {named.length > 0 ? (
          <ul className="mt-4 space-y-2" style={{ maxWidth: "62ch" }}>
            {named.map((listing) => (
              <li key={listing.slug} className="text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
                <Link
                  href={listing.href}
                  className="font-medium underline underline-offset-4"
                  style={{ color: "var(--color-jade)" }}
                >
                  {listing.name}
                </Link>
                {` holds Grade A, inspected ${listing.inspectionDate}, CAMIS ${listing.camis}.`}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-muted)", maxWidth: "62ch" }}>
            No published Grade A listing on this page has a matched CAMIS and inspection date to name here.
          </p>
        )}
      </div>
    </section>
  )
}
