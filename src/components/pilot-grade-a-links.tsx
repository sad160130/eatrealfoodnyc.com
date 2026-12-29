import Link from "next/link"
import {
  latestInspectionLabel,
  loadPilotListings,
  pilotHubHeading,
  pilotHubIntro,
  pilotLinksAllowedOnPath,
  pilotListingAnchor,
  selectPilotListings,
  type PilotHubScope,
} from "@/lib/pilot-internal-links"

export default async function PilotGradeALinks(scope: PilotHubScope) {
  if (!pilotLinksAllowedOnPath(scope.path)) return null

  const listings = selectPilotListings(await loadPilotListings(), scope)
  if (listings.length === 0) return null

  const heading = pilotHubHeading(scope)
  const intro = pilotHubIntro(scope, listings)

  return (
    <section
      className="border-b"
      style={{ borderBottomColor: "var(--hairline)", backgroundColor: "var(--color-cream)" }}
      aria-labelledby="pilot-grade-a-links"
    >
      <div className="mx-auto max-w-7xl px-6 py-10">
        <p className="eyebrow">Directory update</p>
        <h2 id="pilot-grade-a-links" className="h2-serif mt-2">
          {heading}
        </h2>
        <p className="dek mt-3" style={{ maxWidth: "62ch" }}>
          {intro}
        </p>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => {
            const inspected = latestInspectionLabel(listing)
            const cuisine = listing.type?.trim() || null
            return (
              <li
                key={listing.slug}
                className="border px-4 py-3"
                style={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "var(--hairline)",
                  borderRadius: "4px",
                }}
              >
                <Link
                  href={`/restaurants/${listing.slug}`}
                  className="font-medium underline underline-offset-4"
                  style={{ color: "var(--color-jade)" }}
                >
                  {pilotListingAnchor(listing)}
                </Link>
                <p className="mt-1 text-sm" style={{ color: "var(--color-muted)" }}>
                  <span className="eyebrow mr-1.5" style={{ color: "var(--color-jade)" }}>
                    A
                  </span>
                  Grade A
                  {listing.neighborhood ? ` · ${listing.neighborhood}` : ""}
                  {cuisine ? ` · ${cuisine}` : ""}
                  {inspected ? ` · NYC DOHMH inspection ${inspected}` : ""}
                </p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
