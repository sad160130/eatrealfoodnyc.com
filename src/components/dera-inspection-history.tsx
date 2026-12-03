import Link from "next/link"
import YoutubeShortEmbed from "@/components/youtube-short-embed"
import {
  DERA_ANSWER,
  DERA_GRADE_SENTENCE,
  DERA_INSPECTIONS,
  DERA_LISTING_CAMIS,
  DERA_RECORD_DATE_LABEL,
  DERA_SHORT_CAPTION,
  DERA_SHORT_CONTENT_URL,
  DERA_SHORT_DESCRIPTION,
  isDeraInspectionListing,
} from "@/data/dera-inspection-history"

const linkStyle = {
  color: "var(--color-jade)",
  textDecoration: "underline",
  textUnderlineOffset: "2px",
} as const

/**
 * Dera's inspection history. Renders only when the listing slug and the
 * matched CAMIS are both Dera's. The table is server HTML.
 */
export default function DeraInspectionHistory({
  slug,
  camis,
  restaurantName,
  inspectionDate,
}: {
  slug: string
  camis: string | null | undefined
  restaurantName: string
  inspectionDate: string | null
}) {
  if (!isDeraInspectionListing({ slug, inspection_camis: camis })) return null

  return (
    <section aria-labelledby="dera-inspection-history">
      <p className="eyebrow">Inspection history</p>
      <h2 id="dera-inspection-history" className="h2-serif mt-2">
        Dera&apos;s NYC inspection history: how it got its Grade A
      </h2>
      <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
        {DERA_ANSWER}
      </p>
      <div className="mt-5 overflow-x-auto border" style={{ borderColor: "var(--hairline)" }}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Dera Restaurant NYC DOHMH inspections from dataset 43nn-pn8j, record date {DERA_RECORD_DATE_LABEL}. CAMIS {DERA_LISTING_CAMIS}.
          </caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Date</th>
              <th scope="col" className="px-3 py-2 font-medium">Inspection</th>
              <th scope="col" className="px-3 py-2 font-medium">Score</th>
              <th scope="col" className="px-3 py-2 font-medium">Grade</th>
              <th scope="col" className="px-3 py-2 font-medium">Violation codes</th>
            </tr>
          </thead>
          <tbody>
            {DERA_INSPECTIONS.map((row) => (
              <tr key={row.date} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-3 tabular">
                  <time dateTime={row.date}>{row.date}</time>
                </td>
                <td className="px-3 py-3">{row.inspection}</td>
                <td className="px-3 py-3 tabular">{row.score}</td>
                <td className="px-3 py-3">{row.grade}</td>
                <td className="px-3 py-3 tabular">Codes: {row.codes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)", maxWidth: "62ch" }}>
        Source: NYC Open Data 43nn-pn8j. Record date {DERA_RECORD_DATE_LABEL}. CAMIS {DERA_LISTING_CAMIS}.
      </p>
      <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
        {DERA_GRADE_SENTENCE}{" "}
        <Link href="/guides/nyc-health-grades-explained" style={linkStyle}>
          NYC health grades explained
        </Link>
        .
      </p>
      <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "62ch" }}>
        <Link href="/nyc/queens/jackson-heights/healthy-restaurants" style={linkStyle}>
          Healthy restaurants in Jackson Heights
        </Link>
        {" · "}
        <Link href="/healthy-restaurants/halal" style={linkStyle}>
          Halal restaurants
        </Link>
        {" · "}
        <Link href="/data/nyc-restaurant-score-13-cliff" style={linkStyle}>
          The score 13 cliff
        </Link>
        .
      </p>
      <div className="mt-8">
        <YoutubeShortEmbed
          slug={slug}
          restaurantName={restaurantName}
          inspectionDate={inspectionDate}
          caption={DERA_SHORT_CAPTION}
          description={DERA_SHORT_DESCRIPTION}
          contentUrl={DERA_SHORT_CONTENT_URL}
        />
      </div>
    </section>
  )
}
