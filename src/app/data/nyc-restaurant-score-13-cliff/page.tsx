import type { Metadata } from "next"
import Link from "next/link"
import { getCanonicalUrl } from "@/config/seo"
import { CopyCitation } from "@/components/copy-citation"
import { OriginalResearch, researchJsonLd } from "@/components/original-research"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import score from "@/data/score-13-cliff.json"
import {
  ACCESS_DATE_GUIDANCE,
  MIN_COMPARABLE_INSPECTIONS,
  SCORE_CLIFF_COLUMNS,
  SCORE_CLIFF_CSV_PATH,
  SCORE_CLIFF_TITLE,
  SOURCE_DATASET_NAME,
  apaCitation,
  bibtexCitation,
  comparableYears,
  inspectionsAt,
  methodologyQuery,
} from "@/lib/score-cliff-export"

const PATH = "/data/nyc-restaurant-score-13-cliff"
const CSV = SCORE_CLIFF_CSV_PATH
const TITLE = SCORE_CLIFF_TITLE
const at = (points: number) => score.histogram.find((row) => row.score === points)?.n ?? 0
const DESCRIPTION = `Record date ${score.recordDateLabel}: ${score.n.toLocaleString("en-US")} unique 2026 initial inspections. ${at(12).toLocaleString("en-US")} scored 12, ${at(13).toLocaleString("en-US")} scored 13, ${at(14).toLocaleString("en-US")} scored 14, and ${at(15).toLocaleString("en-US")} scored 15. NYC Open Data ${score.datasetId}.`

export const metadata: Metadata = {
  title: "NYC inspection score 13 cliff",
  description: DESCRIPTION,
  alternates: { canonical: getCanonicalUrl(PATH) },
  robots: { index: true, follow: true },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "article", url: `https://www.eatrealfoodnyc.com${PATH}` },
}

export default function ScoreCliffPage() {
  const years = comparableYears(score.byYear)
  const firstYear = years[0]?.year
  const temporalCoverage = firstYear
    ? `${firstYear}-01-01/${score.byYear.inspectionMax.slice(0, 10)}`
    : `${score.year}-01-01/${score.inspectionMax.slice(0, 10)}`
  const apa = apaCitation(score.computedOn)
  const bibtex = bibtexCitation(score)
  const samePull = score.byYear.pulledOn === score.computedOn
  return (
    <OriginalResearch
      path={PATH}
      crumb="Score 13 cliff"
      title={TITLE}
      jsonLd={researchJsonLd({
        path: PATH,
        title: TITLE,
        description: `${DESCRIPTION} The CSV repeats that score distribution and adds the same count by calendar year from the active file pulled ${score.byYear.pulledOn}.`,
        datePublished: score.computedOn,
        dateModified: score.byYear.pulledOn,
        csvPath: CSV,
        datasetUrl: score.datasetUrl,
        datasetId: score.datasetId,
        includeDatePublished: true,
        temporalCoverage,
        spatialCoverage: { "@type": "Place", name: "New York City" },
        distributionName: "Score distribution of NYC cycle initial inspections",
        variableMeasured: [
          {
            "@type": "PropertyValue",
            name: "Inspection score",
            description: "NYC DOHMH sanitary inspection score, in points, on a cycle initial inspection.",
          },
          {
            "@type": "PropertyValue",
            name: "Inspections",
            description: "Count of unique CAMIS and inspection date pairs with a score.",
          },
        ],
      })}
    >
      <p className="text-sm" style={{ color: "var(--color-muted)" }}>
        Computed {score.computedOn}, America/New_York. NYC Open Data dataset {score.datasetId}, record date {score.recordDateLabel}, stored as {score.recordDate}. The dataset’s rowsUpdatedAt was {score.rowsUpdatedAt}. The newest inspection_date in the file is {score.inspectionMaxLabel}. The file had {score.fileRows.toLocaleString("en-US")} rows.
      </p>
      <h2 className="h2-serif mt-8">What the 2026 initial inspections show</h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          This histogram counts unique combinations of CAMIS, inspection date, and inspection type where the type is {score.inspectionType}, the inspection date is in 2026, and a score is present. That is {score.n.toLocaleString("en-US")} inspections. {at(12).toLocaleString("en-US")} of them scored 12 and {at(13).toLocaleString("en-US")} scored 13. The next two scores are much smaller: {at(14).toLocaleString("en-US")} at 14 and {at(15).toLocaleString("en-US")} at 15. The count rises again at 16, to {at(16).toLocaleString("en-US")}.
        </p>
        <p>
          A score of 0 to 13 is the Grade A band. A score of 14 is the first point of the B band. The table is the count at each score from 0 through 30. {score.above30.toLocaleString("en-US")} inspections scored above 30. {FOOD_SAFETY_SENTENCE} The table describes the counts. It does not say why a score is more or less common. One kitchen at the last point of the A band is Awash in Cobble Hill, listed with the other Ethiopian establishments on{" "}
          <Link href="/guides/ethiopian-restaurants-nyc" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            Ethiopian restaurants NYC
          </Link>
          .
        </p>
      </div>
      <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Score histogram for 2026 cycle initial inspections, 0 through 30</caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Score</th>
              <th scope="col" className="px-3 py-2 font-medium">Inspections</th>
            </tr>
          </thead>
          <tbody>
            {score.histogram.map((row) => (
              <tr key={row.score} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-2 tabular">{row.score}</td>
                <td className="px-3 py-2 tabular">{row.n.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="h2-serif mt-12">Year-by-year counts in the active file</h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          These counts are not a revision of the histogram above. The histogram was computed {score.computedOn} from the file with record date {score.recordDateLabel}, inspections through {score.inspectionMaxLabel}. This table was pulled {score.byYear.pulledOn}. {samePull ? "That is the same pull as the histogram." : "It is a later read of the active file."} The record date on this read is {score.byYear.recordDateLabel} ({score.byYear.recordDate}). The dataset’s rowsUpdatedAt was {score.byYear.rowsUpdatedAt}. The newest inspection_date in that file is {score.byYear.inspectionMaxLabel}.
        </p>
        <p>
          A year is in the table when the active file has at least {MIN_COMPARABLE_INSPECTIONS.toLocaleString("en-US")} unique cycle initial inspections for it. Years under that count stay in the CSV with coverage sparse. The active file drops establishments that are no longer active, so a sparse year is not a census of that year. The {score.year} row in this table runs through {score.byYear.inspectionMaxLabel}. It is not the histogram above: the city file revises rows in place. The table describes the counts.
        </p>
      </div>
      <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Cycle initial inspections by year for scores 12 through 16, active file pulled {score.byYear.pulledOn}</caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Year</th>
              <th scope="col" className="px-3 py-2 font-medium">Inspections</th>
              <th scope="col" className="px-3 py-2 font-medium">12</th>
              <th scope="col" className="px-3 py-2 font-medium">13</th>
              <th scope="col" className="px-3 py-2 font-medium">14</th>
              <th scope="col" className="px-3 py-2 font-medium">15</th>
              <th scope="col" className="px-3 py-2 font-medium">16</th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year.year} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-2 tabular">{year.year}</td>
                <td className="px-3 py-2 tabular">{year.n.toLocaleString("en-US")}</td>
                {[12, 13, 14, 15, 16].map((points) => (
                  <td key={points} className="px-3 py-2 tabular">{inspectionsAt(year.histogram, points).toLocaleString("en-US")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="download" className="h2-serif mt-12 scroll-mt-24">Download</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <a href={CSV} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>Download the aggregate CSV</a>
        . Source: NYC Department of Health and Mental Hygiene, {SOURCE_DATASET_NAME}, on NYC Open Data, dataset {score.datasetId}. The dated extract was computed {score.computedOn} (record date {score.recordDateLabel}, inspections through {score.inspectionMaxLabel}). The year rows were pulled {score.byYear.pulledOn} (record date {score.byYear.recordDateLabel}, inspections through {score.byYear.inspectionMaxLabel}). It is licensed <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>CC BY 4.0</a>. Attribute the NYC Department of Health and Mental Hygiene for the inspection file, and Eat Real Food NYC for this aggregation. The city file has its own terms. {FOOD_SAFETY_SENTENCE}
      </p>

      <h2 id="data-dictionary" className="h2-serif mt-12 scroll-mt-24">Data dictionary</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Each row carries the source and the pull date for its series. Sum inspections inside one series. The dated_extract rows are the histogram above. The active_file rows are the year counts, including the sparse years that are not in the table.
      </p>
      <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Data dictionary for the score 13 cliff CSV</caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Column</th>
              <th scope="col" className="px-3 py-2 font-medium">Definition</th>
            </tr>
          </thead>
          <tbody>
            {SCORE_CLIFF_COLUMNS.map((column) => (
              <tr key={column.name} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-2 align-top font-medium">{column.name}</td>
                <td className="px-3 py-2">{column.definition}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="how-to-cite" className="h2-serif mt-12 scroll-mt-24">How to cite</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Author: Eat Real Food NYC. Year: 2026. {ACCESS_DATE_GUIDANCE}
      </p>
      <h3 className="mt-6 text-base font-semibold" style={{ color: "var(--color-forest)" }}>APA</h3>
      <pre className="mt-3 overflow-x-auto border p-4 text-sm leading-relaxed whitespace-pre-wrap" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>{apa}</pre>
      <CopyCitation text={apa} label="Copy APA" />
      <h3 className="mt-6 text-base font-semibold" style={{ color: "var(--color-forest)" }}>BibTeX</h3>
      <pre className="mt-3 overflow-x-auto border p-4 text-sm leading-relaxed whitespace-pre-wrap" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>{bibtex}</pre>
      <CopyCitation text={bibtex} label="Copy BibTeX" />

      <details id="methodology" className="mt-12 border-t pt-6" style={{ borderColor: "var(--hairline)" }}>
        <summary className="h2-serif cursor-pointer">Methodology & query</summary>
        <div className="mt-4 space-y-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
          <p>
            Source file: {SOURCE_DATASET_NAME}, NYC Open Data dataset {score.datasetId}. An inspection is one unique (CAMIS, inspection_date, inspection_type) with inspection_type equal to {score.inspectionType}, a non-null score, and, for the histogram, an inspection_date in {score.year}. Violation rows that share CAMIS and inspection_date are one inspection. {score.splitScores === 0 ? `No inspection in the ${score.computedOn} pull had two scores.` : `${score.splitScores.toLocaleString("en-US")} inspections in that pull had two scores. The higher score was kept.`} {score.byYear.splitScores === 0 ? `No inspection in the ${score.byYear.pulledOn} year pull had two scores.` : `${score.byYear.splitScores.toLocaleString("en-US")} inspections in the year pull had two scores. The higher score was kept.`} Scores above 30 are one row in the CSV. They are outside the 0–30 table.
          </p>
          <p>
            The SoQL below is the query <code>src/scripts/pull-inspection-series.ts</code> sends to the Socrata endpoint. The histogram query is limited to 2026. The year query is the same grouping with no year filter. Both page through $limit 50000.
          </p>
          <p>
            Related analysis:{" "}
            <a
              href="https://islam-abed.pages.dev/projects/nyc-restaurant-inspections-excel.html"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
              style={{ color: "var(--color-jade)" }}
            >
              Islam Sayed&apos;s NYC Restaurant Inspections Excel project
            </a>{" "}
            takes a similar one-row-per-inspection approach to collapsing the DOHMH violation file before analyzing inspection scores.
          </p>
        </div>
        <pre className="mt-4 overflow-x-auto border p-4 text-xs leading-relaxed whitespace-pre-wrap" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>{methodologyQuery()}</pre>
      </details>
    </OriginalResearch>
  )
}
