import Link from "next/link"
import { DOHMH_DATASET } from "@/config/data-product"
import {
  queensDietHrefCount,
  queensGradeAHrefCount,
  queensHubLinksAllowed,
  queensNeighborhoodPageRows,
  type QueensHubListing,
} from "@/lib/queens-hub-links"

export default function QueensNeighborhoodPages({
  path,
  listings,
  dataDate,
}: {
  path: string
  listings: QueensHubListing[]
  dataDate: string | null
}) {
  if (!queensHubLinksAllowed(path)) return null
  const rows = queensNeighborhoodPageRows(listings)
  if (rows.length === 0) return null

  const gradeAPages = queensGradeAHrefCount(rows)
  const dietPages = queensDietHrefCount(rows)
  const dated = dataDate ? ` Data as of ${dataDate}.` : ""

  return (
    <section
      className="border-b"
      style={{ borderBottomColor: "var(--hairline)", backgroundColor: "var(--color-cream)" }}
      aria-labelledby="queens-neighborhood-pages"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <p className="eyebrow">Queens neighborhood pages</p>
        <h2 id="queens-neighborhood-pages" className="h2-serif mt-2">
          Grade A and diet pages in Queens neighborhoods
        </h2>
        <p className="dek mt-3" style={{ maxWidth: "62ch" }}>
          {gradeAPages.toLocaleString("en-US")} Queens neighborhood Grade A pages and{" "}
          {dietPages.toLocaleString("en-US")} Queens neighborhood diet pages are listed below.
          Each Grade A count is the published listings in that neighborhood whose current matched
          NYC DOHMH grade is A.{dated} Source:{" "}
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
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <caption className="sr-only">
              Queens neighborhoods with an existing Grade A page or diet page
            </caption>
            <thead>
              <tr className="border-b text-left" style={{ borderBottomColor: "var(--hairline-strong)" }}>
                <th className="py-2 pr-4 font-semibold" style={{ color: "var(--color-forest)" }}>
                  Neighborhood
                </th>
                <th className="py-2 pr-4 font-semibold" style={{ color: "var(--color-forest)" }}>
                  Grade A
                </th>
                <th className="py-2 font-semibold" style={{ color: "var(--color-forest)" }}>
                  Diet pages
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.neighborhood} className="border-b align-top" style={{ borderBottomColor: "var(--hairline)" }}>
                  <td className="py-3 pr-4" style={{ color: "var(--color-forest)" }}>
                    {row.neighborhood}
                  </td>
                  <td className="py-3 pr-4">
                    {row.gradeAHref ? (
                      <Link
                        href={row.gradeAHref}
                        className="underline underline-offset-4"
                        style={{ color: "var(--color-jade)" }}
                      >
                        Grade A restaurants in {row.neighborhood}
                      </Link>
                    ) : (
                      <span style={{ color: "var(--color-muted)" }}>No Grade A page</span>
                    )}
                    <span className="tabular ml-2" style={{ color: "var(--color-muted)" }}>
                      {row.gradeACount.toLocaleString("en-US")}
                    </span>
                  </td>
                  <td className="py-3">
                    {row.dietLinks.length === 0 ? (
                      <span style={{ color: "var(--color-muted)" }}>None</span>
                    ) : (
                      <ul className="space-y-1" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                        {row.dietLinks.map((link) => (
                          <li key={link.href}>
                            <Link
                              href={link.href}
                              className="underline underline-offset-4"
                              style={{ color: "var(--color-jade)" }}
                            >
                              {link.label} restaurants in {row.neighborhood}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
