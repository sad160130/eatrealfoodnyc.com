import type { Metadata } from "next"
import Link from "next/link"
import { OriginalResearch, ResearchDownload, researchJsonLd } from "@/components/original-research"
import { pageMeta } from "@/lib/page-meta"
import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import {
  PEST_CSV,
  PEST_H1,
  PEST_PATH,
  PEST_TITLE,
  pestAnswerLead,
  pestCite,
  pestDescription,
  pestFaqs,
  ratsMiceSentence,
  report,
} from "@/lib/pest-report"

const fmt = (value: number) => value.toLocaleString("en-US")

const SORT_SCRIPT = `(function(){
  var table=document.getElementById("pest-nta-table");
  var sort=document.getElementById("pest-nta-sort");
  var borough=document.getElementById("pest-nta-borough");
  if(!table||!sort||!borough||!table.tBodies[0]) return;
  var tbody=table.tBodies[0];
  var rows=Array.prototype.slice.call(tbody.rows);
  function num(row,name){return Number(row.getAttribute(name))||0}
  function apply(){
    var spec=sort.value.split(":");
    var key=spec[0];
    var dir=spec[1];
    var place=borough.value;
    var ordered=rows.slice().sort(function(a,b){
      var cmp=key==="name"||key==="borough"
        ? String(a.getAttribute("data-"+key)).localeCompare(String(b.getAttribute("data-"+key)))
        : num(a,"data-"+key)-num(b,"data-"+key);
      if(cmp===0) cmp=String(a.getAttribute("data-name")).localeCompare(String(b.getAttribute("data-name")));
      return dir==="asc"?cmp:-cmp;
    });
    ordered.forEach(function(row){
      row.hidden=!!place&&row.getAttribute("data-borough")!==place;
      tbody.appendChild(row);
    });
  }
  sort.addEventListener("change", apply);
  borough.addEventListener("change", apply);
})();`

const FILLS: Record<string, { fill: string; opacity: number }> = {
  muted: { fill: "#F8F6F1", opacity: 1 },
  lt20: { fill: "#1B3A2D", opacity: 0.18 },
  p20: { fill: "#1B3A2D", opacity: 0.34 },
  p30: { fill: "#1B3A2D", opacity: 0.52 },
  p40: { fill: "#1B3A2D", opacity: 0.74 },
  p50: { fill: "#1B3A2D", opacity: 1 },
}

const KEY = [
  { bucket: "lt20", label: "Under 20%" },
  { bucket: "p20", label: "20–29%" },
  { bucket: "p30", label: "30–39%" },
  { bucket: "p40", label: "40–49%" },
  { bucket: "p50", label: "50% or more" },
  { bucket: "muted", label: "Under 40 inspected" },
]

export const metadata: Metadata = {
  ...pageMeta({
    path: PEST_PATH,
    title: PEST_TITLE,
    description: pestDescription(),
    type: "article",
    brand: false,
  }),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
}

function pathTitle(path: (typeof report.map.paths)[number]): string {
  if (path.bucket === "muted") {
    return `${path.ntaname}, ${path.borough}: ${fmt(path.inspected)} inspected restaurants, below the ${report.minNta}-restaurant cutoff`
  }
  return `${path.ntaname}, ${path.borough}: ${path.share}% (${fmt(path.anyPest)} of ${fmt(path.inspected)}) cited for a pest`
}

function NeighborhoodName({ name, hubPath }: { name: string; hubPath: string | null }) {
  if (!hubPath) return name
  return (
    <Link href={hubPath} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
      {name}
    </Link>
  )
}

export default function PestReportPage() {
  const city = report.citywide
  const faqs = pestFaqs()
  const top = report.neighborhoods[0]
  const bottom = report.neighborhoods[report.neighborhoods.length - 1]
  const gradeA = report.grades.find((row) => row.grade === "A")!
  return (
    <OriginalResearch
      path={PEST_PATH}
      crumb="Pest report"
      title={PEST_H1}
      lead={
        <p className="mt-5 border px-5 py-4 text-base leading-relaxed" style={{ borderColor: "var(--hairline-strong)", backgroundColor: "#fff" }}>
          {pestAnswerLead()} Source: NYC DOHMH, Open Data{" "}
          <a href={report.datasetUrl} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            {report.datasetId}
          </a>
          .
        </p>
      }
      jsonLd={[
        ...researchJsonLd({
          path: PEST_PATH,
          title: PEST_H1,
          description: pestDescription(),
          datePublished: report.recordDay,
          dateModified: report.recordDay,
          csvPath: PEST_CSV,
          datasetUrl: report.datasetUrl,
          datasetId: report.datasetId,
        }),
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        },
      ]}
    >
      <p className="text-sm" style={{ color: "var(--color-muted)" }}>
        Computed {report.computedOn}, America/New_York. NYC Open Data dataset {report.datasetId}, record date {report.recordDateLabel}, stored as {report.recordDate}. The dataset’s rowsUpdatedAt was {report.rowsUpdatedAt}. The newest inspection_date in the file is {report.inspectionMaxLabel}. The file had {fmt(report.fileRows)} rows. Neighborhood boundaries are 2020 NTAs, dataset {report.ntaDatasetId}.
      </p>

      <h2 className="h2-serif mt-8">The 12-month counts</h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [`${city.share}%`, "cited for any pest"],
          [`${city.miceShare}%`, "cited for mice"],
          [`${city.ratsShare}%`, "cited for rats"],
          [`${gradeA.share}%`, "of Grade A restaurants cited"],
        ].map(([value, label]) => (
          <div key={label} className="border px-3 py-3" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
            <dt className="text-xs" style={{ color: "var(--color-muted)" }}>{label}</dt>
            <dd className="tabular mt-1 text-2xl font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>{value}</dd>
          </div>
        ))}
      </dl>

      <h2 id="map" className="h2-serif mt-12 scroll-mt-24">Where the citations are</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Each neighborhood is a 2020 Neighborhood Tabulation Area. The color is the share of restaurants inspected in this window that were cited for mice, rats, roaches, or filth flies. {top.ntaname}, {top.borough}, is the highest share at {top.share}% ({fmt(top.anyPest)} of {fmt(top.inspected)}). {bottom.ntaname}, {bottom.borough}, is the lowest at {bottom.share}% ({fmt(bottom.anyPest)} of {fmt(bottom.inspected)}).
      </p>
      <figure className="mt-6 border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <svg
          role="img"
          aria-labelledby="pest-map-title pest-map-desc"
          viewBox={report.map.viewBox}
          className="h-auto w-full"
        >
          <title id="pest-map-title">NYC restaurant pest citations by 2020 neighborhood</title>
          <desc id="pest-map-desc">
            Choropleth of 2020 Neighborhood Tabulation Areas. {top.ntaname} has the highest share of restaurants cited for a pest, {top.share} percent. Record date {report.recordDateLabel}. Inspections from December 1, 2025 through November 30, 2026.
          </desc>
          {report.map.paths.map((path) => {
            const fill = FILLS[path.bucket] ?? FILLS.muted
            return (
              <path
                key={path.nta2020}
                d={path.d}
                fill={fill.fill}
                fillOpacity={fill.opacity}
                stroke="#1B3A2D"
                strokeOpacity={path.bucket === "muted" ? 0.4 : 0.28}
                strokeWidth={0.6}
              >
                <title>{pathTitle(path)}</title>
              </path>
            )
          })}
        </svg>
        <figcaption className="border-t px-4 py-3 text-sm leading-relaxed" style={{ borderColor: "var(--hairline)", color: "var(--color-forest)" }}>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {KEY.map((item) => {
              const fill = FILLS[item.bucket]
              return (
                <li key={item.bucket} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3 w-5 border"
                    style={{
                      backgroundColor: fill.fill,
                      opacity: fill.opacity,
                      borderColor: "rgba(27, 58, 45, 0.45)",
                    }}
                  />
                  {item.label}
                </li>
              )
            })}
          </ul>
          <p className="mt-2">
            Share of inspected restaurants cited for mice, rats, roaches, or filth flies. Cream neighborhoods had fewer than {report.minNta} inspected restaurants and are not ranked. Record date {report.recordDateLabel}. Window: December 1, 2025 through November 30, 2026. Sources: NYC DOHMH {report.datasetId} and 2020 NTAs {report.ntaDatasetId}.
          </p>
        </figcaption>
      </figure>

      <h2 id="boroughs" className="h2-serif mt-12 scroll-mt-24">Boroughs</h2>
      <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Pest citations by borough for restaurants inspected from December 1, 2025 through November 30, 2026</caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Borough</th>
              <th scope="col" className="px-3 py-2 font-medium">Inspected</th>
              <th scope="col" className="px-3 py-2 font-medium">Any pest</th>
              <th scope="col" className="px-3 py-2 font-medium">Share</th>
              <th scope="col" className="px-3 py-2 font-medium">Rats</th>
              <th scope="col" className="px-3 py-2 font-medium">Mice</th>
            </tr>
          </thead>
          <tbody>
            {report.boroughs.map((row) => (
              <tr key={row.name} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <th scope="row" className="px-3 py-2 font-medium">{row.name}</th>
                <td className="px-3 py-2 tabular">{fmt(row.inspected)}</td>
                <td className="px-3 py-2 tabular">{fmt(row.anyPest)}</td>
                <td className="px-3 py-2 tabular">{row.share}%</td>
                <td className="px-3 py-2 tabular">{fmt(row.rats)} ({row.ratsShare}%)</td>
                <td className="px-3 py-2 tabular">{fmt(row.mice)} ({row.miceShare}%)</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="neighborhoods" className="h2-serif mt-12 scroll-mt-24">Neighborhood ranking</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          {fmt(report.neighborhoods.length)} neighborhoods had at least {report.minNta} inspected restaurants. The table is ordered by the share cited for any pest. {top.ntaname} is first. Where this directory has a matching neighborhood page, the name links to it.
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <label className="flex items-center gap-2">
          Sort
          <select id="pest-nta-sort" defaultValue="share:desc" className="border bg-white px-2 py-1" style={{ borderColor: "var(--hairline)" }}>
            <option value="share:desc">Pest share, high to low</option>
            <option value="share:asc">Pest share, low to high</option>
            <option value="ratshare:desc">Rat share, high to low</option>
            <option value="mouseshare:desc">Mouse share, high to low</option>
            <option value="name:asc">Name</option>
            <option value="borough:asc">Borough</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          Borough
          <select id="pest-nta-borough" defaultValue="" className="border bg-white px-2 py-1" style={{ borderColor: "var(--hairline)" }}>
            <option value="">All boroughs</option>
            {report.boroughs.map((row) => (
              <option key={row.name} value={row.name}>{row.name}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table id="pest-nta-table" className="w-full text-left text-sm">
          <caption className="sr-only">Neighborhoods with at least {report.minNta} inspected restaurants, ordered by the share cited for any pest</caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Neighborhood</th>
              <th scope="col" className="px-3 py-2 font-medium">Borough</th>
              <th scope="col" className="px-3 py-2 font-medium">Inspected</th>
              <th scope="col" className="px-3 py-2 font-medium">Any pest</th>
              <th scope="col" className="px-3 py-2 font-medium">Share</th>
              <th scope="col" className="px-3 py-2 font-medium">Rats</th>
              <th scope="col" className="px-3 py-2 font-medium">Mice</th>
              <th scope="col" className="px-3 py-2 font-medium">Roaches</th>
              <th scope="col" className="px-3 py-2 font-medium">Flies</th>
            </tr>
          </thead>
          <tbody>
            {report.neighborhoods.map((row) => (
              <tr
                key={row.nta2020}
                className="border-t"
                style={{ borderColor: "var(--hairline)" }}
                data-name={row.ntaname}
                data-borough={row.borough}
                data-share={row.share}
                data-ratshare={((row.rats / row.inspected) * 100).toFixed(4)}
                data-mouseshare={((row.mice / row.inspected) * 100).toFixed(4)}
              >
                <th scope="row" className="px-3 py-2 font-medium">
                  <NeighborhoodName name={row.ntaname} hubPath={row.hubPath} />
                </th>
                <td className="px-3 py-2">{row.borough}</td>
                <td className="px-3 py-2 tabular">{fmt(row.inspected)}</td>
                <td className="px-3 py-2 tabular">{fmt(row.anyPest)}</td>
                <td className="px-3 py-2 tabular">{row.share}%</td>
                <td className="px-3 py-2 tabular">{fmt(row.rats)}</td>
                <td className="px-3 py-2 tabular">{fmt(row.mice)}</td>
                <td className="px-3 py-2 tabular">{fmt(row.roaches)}</td>
                <td className="px-3 py-2 tabular">{fmt(row.flies)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SORT_SCRIPT }} />

      <h2 id="grades" className="h2-serif mt-12 scroll-mt-24">Grade A ≠ pest-free</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        The letter reflects the score on the latest graded inspection in the 12 months, while a pest citation can come from any inspection in that window. {FOOD_SAFETY_SENTENCE}
      </p>
      <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Pest citations among Grade A, Grade B, and Grade C restaurants</caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Grade</th>
              <th scope="col" className="px-3 py-2 font-medium">Restaurants</th>
              <th scope="col" className="px-3 py-2 font-medium">Any pest</th>
              <th scope="col" className="px-3 py-2 font-medium">Share</th>
              <th scope="col" className="px-3 py-2 font-medium">Mice</th>
            </tr>
          </thead>
          <tbody>
            {report.grades.map((row) => (
              <tr key={row.grade} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <th scope="row" className="px-3 py-2 font-medium">{row.grade}</th>
                <td className="px-3 py-2 tabular">{fmt(row.restaurants)}</td>
                <td className="px-3 py-2 tabular">{fmt(row.anyPest)}</td>
                <td className="px-3 py-2 tabular">{row.share}%</td>
                <td className="px-3 py-2 tabular">{fmt(row.mice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="rats-and-mice" className="h2-serif mt-12 scroll-mt-24">Rats and mice</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        {ratsMiceSentence()} The two lists are the ten neighborhoods with the highest share of each citation, among neighborhoods with at least {report.minNta} inspected restaurants.
      </p>
      <div className="mt-4 grid gap-4">
        <RankTable title="Highest rat share" rows={report.topRats} pest="Rats" />
        <RankTable title="Highest mouse share" rows={report.topMice} pest="Mice" />
      </div>

      <h2 id="closures" className="h2-serif mt-12 scroll-mt-24">Closures and pests</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        DOHMH closed or re-closed {fmt(report.closures.restaurants)} restaurants in this window. {fmt(report.closures.withPest)} of them ({report.closures.share}%) also had a pest citation. The closure and reopening record is on{" "}
        <Link href="/data/nyc-restaurant-closures" className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          NYC restaurant closures
        </Link>
        .
      </p>

      <h2 id="methodology" className="h2-serif mt-12 scroll-mt-24">Methodology and limits</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        <p>
          Source file: DOHMH New York City Restaurant Inspection Results, Socrata id {report.datasetId}, record date {report.recordDateLabel} ({report.recordDate}). The window is inspections dated December 1, 2025 through November 30, 2026. The January 1, 1900 placeholder falls outside that window and is not counted. A restaurant is one CAMIS. It counts once for a pest if any inspection in the window cited that code: 04K rats, 04L mice, 04M live roaches, 04N filth flies. In this extract those codes carry the pest descriptions, one description per code.
        </p>
        <p>
          The grade letter is the latest inspection in the window with a grade of A, B, or C. A later visit that has no letter does not erase that letter. {fmt(city.inspected - report.grades.reduce((sum, row) => sum + row.restaurants, 0))} inspected restaurants have no A, B, or C in the window.
        </p>
        <p>
          Neighborhoods are 2020 Neighborhood Tabulation Areas from NYC Open Data {report.ntaDatasetId}. Each restaurant with usable coordinates is placed by point-in-polygon. A neighborhood is ranked when at least {report.minNta} inspected restaurants fall inside it. {fmt(city.qualifyingNtas)} neighborhoods qualify. {fmt(city.unplaced)} establishments had no usable coordinates or a point outside every 2020 NTA. They stay in the citywide total and, when the borough code is a borough, in the borough table. They are not on the map and not in the ranking. {fmt(city.missingBorough)} restaurants have borough code 0. They are in the citywide total only.
        </p>
        <p>
          The open-data file is the active extract on the record date. A restaurant that left the active file is absent, so this is not a complete history of every closure. A cited violation can be contested later. The file records the citation, not the outcome of a hearing. The map polygons are simplified for display. The counts are not.
        </p>
      </div>

      <h2 id="faq" className="h2-serif mt-12 scroll-mt-24">Questions</h2>
      <div className="mt-4 divide-y" style={{ borderColor: "var(--hairline)" }}>
        {faqs.map((faq) => (
          <details key={faq.question} className="border-t py-3" style={{ borderColor: "var(--hairline)" }}>
            <summary className="cursor-pointer text-base font-semibold">{faq.question}</summary>
            <p className="mt-2 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>{faq.answer}</p>
          </details>
        ))}
      </div>

      <p className="mt-8">
        <a
          href={PEST_CSV}
          className="inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
        >
          Download the CSV
        </a>
      </p>
      <ResearchDownload csvPath={PEST_CSV} datasetId={report.datasetId} cite={pestCite()} />
    </OriginalResearch>
  )
}

function RankTable({
  title,
  rows,
  pest,
}: {
  title: string
  pest: string
  rows: Array<{ nta2020: string; ntaname: string; borough: string; inspected: number; count: number; share: string; hubPath: string | null }>
}) {
  return (
    <div className="overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="px-3 py-2 text-left text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>{title}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">Neighborhood</th>
            <th scope="col" className="px-3 py-2 font-medium">Borough</th>
            <th scope="col" className="px-3 py-2 font-medium">Inspected</th>
            <th scope="col" className="px-3 py-2 font-medium">{pest}</th>
            <th scope="col" className="px-3 py-2 font-medium">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.nta2020} className="border-t" style={{ borderColor: "var(--hairline)" }}>
              <th scope="row" className="px-3 py-2 font-medium">
                <NeighborhoodName name={row.ntaname} hubPath={row.hubPath} />
              </th>
              <td className="px-3 py-2">{row.borough}</td>
              <td className="px-3 py-2 tabular">{fmt(row.inspected)}</td>
              <td className="px-3 py-2 tabular">{fmt(row.count)}</td>
              <td className="px-3 py-2 tabular">{row.share}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
