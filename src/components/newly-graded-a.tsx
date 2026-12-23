import Link from "next/link"
import { loadNewlyGradedA } from "@/lib/newly-graded-a-query"
import type { NewlyGradedASelection } from "@/lib/newly-graded-a"

export function NewlyGradedAList({ selection }: { selection: NewlyGradedASelection }) {
  if (selection.listings.length === 0) return null
  return (
    <section aria-labelledby="newly-graded-a" className="mt-10">
      <h2 id="newly-graded-a" className="h2-serif">{selection.heading}</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        {selection.note}
      </p>
      <ul className="mt-4 divide-y border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        {selection.listings.map((listing) => (
          <li key={listing.slug} className="px-4 py-3 text-sm leading-relaxed">
            <Link
              href={`/restaurants/${listing.slug}`}
              className="font-semibold underline underline-offset-4"
              style={{ color: "var(--color-jade)" }}
            >
              {listing.name}
            </Link>
            <span style={{ color: "var(--color-muted)" }}>
              {listing.neighborhood ? ` · ${listing.neighborhood}` : ""}
              {listing.borough ? `, ${listing.borough}` : ""}
              {` · Grade A`}
              {listing.score != null ? ` · score ${listing.score}` : ""}
              {` · inspected ${listing.inspectionDateLabel}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default async function NewlyGradedASection() {
  let selection: NewlyGradedASelection
  try {
    selection = await loadNewlyGradedA()
  } catch {
    return null
  }
  return <NewlyGradedAList selection={selection} />
}
