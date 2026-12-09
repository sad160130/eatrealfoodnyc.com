import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ScoreCliffPage, { metadata } from "../app/data/nyc-restaurant-score-13-cliff/page"
import score from "../data/score-13-cliff.json"
import {
  ACCESS_DATE_GUIDANCE,
  MIN_COMPARABLE_INSPECTIONS,
  SCORE_CLIFF_COLUMNS,
  SCORE_CLIFF_URL,
  apaCitation,
  bibtexCitation,
  buildScoreCliffCsv,
  byYearWhere,
  comparableYears,
  histogramWhere,
  methodologyQuery,
} from "../lib/score-cliff-export"
import { DESCRIPTION_MAX, TITLE_MAX } from "../lib/seo-titles"
import { extractJsonLd, validateJsonLd } from "../lib/validate-jsonld"

assert.equal(typeof metadata.description, "string")
assert.ok(String(metadata.description).startsWith("Record date "))
assert.ok(String(metadata.description).length <= DESCRIPTION_MAX, String(metadata.description).length)
assert.equal(score.n, 14731)
assert.equal(score.computedOn, "2026-11-25")
assert.equal(score.histogram.length, 31)
assert.equal(score.histogram.find((row) => row.score === 12)?.n, 1904)
assert.equal(score.histogram.find((row) => row.score === 13)?.n, 1545)
assert.equal(score.histogram.find((row) => row.score === 14)?.n, 71)
assert.equal(score.histogram.find((row) => row.score === 15)?.n, 54)
assert.equal(score.histogram.find((row) => row.score === 16)?.n, 121)
assert.equal(score.histogram.reduce((sum, row) => sum + row.n, 0) + score.above30, score.n)
assert.equal(score.splitScores, 0)

assert.equal(score.byYear.pulledOn, "2026-12-05")
assert.equal(score.byYear.recordDate, "2026-12-04T06:00:26.000")
assert.equal(score.byYear.inspectionMax.slice(0, 10), "2026-12-02")
assert.equal(score.byYear.splitScores, 0)
assert.equal(score.byYear.fileRows, 294754)
for (const year of score.byYear.years) {
  assert.equal(year.histogram.length, 31, String(year.year))
  assert.equal(year.histogram[0].score, 0)
  assert.equal(year.histogram[30].score, 30)
  const sum = year.histogram.reduce((total, row) => total + row.n, 0) + year.above30
  assert.equal(sum, year.n, String(year.year))
}

const comparable = comparableYears(score.byYear)
assert.deepEqual(comparable.map((year) => year.year), [2024, 2025, 2026])
for (const year of comparable) {
  const at = (points: number) => year.histogram.find((row) => row.score === points)?.n ?? 0
  assert.ok(at(13) > at(14), `${year.year} should have more 13s than 14s`)
}
assert.ok(score.byYear.years.some((year) => year.year === 2023 && year.n < MIN_COMPARABLE_INSPECTIONS))

const csv = readFileSync(new URL("../../public/data/nyc-restaurant-score-13-cliff.csv", import.meta.url), "utf8")
assert.equal(csv, buildScoreCliffCsv(score))
assert.equal(csv.split("\n")[0], SCORE_CLIFF_COLUMNS.map((column) => column.name).join(","))
assert.match(csv, /dated_extract,2026,13,1545,.*43nn-pn8j,DOHMH New York City Restaurant Inspection Results,2026-11-24T06:00:34\.000,2026-11-25,2026-11-23,primary/)
assert.match(csv, /active_file,2024,13,1294,.*2026-12-05,2026-12-02,comparable/)
assert.match(csv, /active_file,2025,14,54,.*comparable/)
assert.match(csv, /active_file,2026,13,1582,.*comparable/)
assert.match(csv, /active_file,2023,13,524,.*sparse/)
assert.equal(csv.endsWith("\n"), true)

const pull = readFileSync(new URL("./pull-inspection-series.ts", import.meta.url), "utf8")
assert.match(pull, /histogramWhere\(\)/)
assert.match(pull, /byYearWhere\(\)/)
assert.match(pull, /buildScoreCliffCsv\(score\)/)
assert.match(histogramWhere(), /inspection_date >= '2026-01-01T00:00:00\.000'/)
assert.match(histogramWhere(), /inspection_date < '2027-01-01T00:00:00\.000'/)
assert.match(byYearWhere(), /score IS NOT NULL/)
assert.equal(byYearWhere().includes("2026-01-01"), false)

const title = metadata.title
assert.equal(typeof title === "string" ? title.length <= TITLE_MAX : false, true)
assert.equal(metadata.alternates?.canonical, SCORE_CLIFF_URL)

const html = renderToStaticMarkup(React.createElement(ScoreCliffPage))
assert.equal((html.match(/<h1/g) ?? []).length, 1)
assert.match(html, /1,904/)
assert.match(html, /1,545/)
assert.match(html, /1,582/)
assert.match(html, /These counts are not a revision of the histogram above/)
assert.match(html, /Data dictionary/)
assert.match(html, /How to cite/)
assert.match(html, /Copy APA/)
assert.match(html, /Copy BibTeX/)
assert.match(html, /Methodology &amp; query/)
assert.match(html, /CC BY 4\.0/)
assert.match(html, /Grade A is a food-safety grade, not a health claim/)
assert.match(html, /href="\/data\/nyc-restaurant-score-13-cliff\.csv"/)
assert.match(html, new RegExp(ACCESS_DATE_GUIDANCE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
assert.match(html, /Eat Real Food NYC\. \(2026, November 25\)\. The score 13 cliff in 2026 NYC initial inspections\. https:\/\/www\.eatrealfoodnyc\.com\/data\/nyc-restaurant-score-13-cliff/)
assert.match(html, /@misc\{eatrealfoodnyc2026score13cliff,/)
assert.match(html, /author = \{\{Eat Real Food NYC\}\}/)
assert.match(html, /year = \{2026\}/)
assert.match(html, /Add the date you accessed this page/)
assert.match(html, /\$select=camis,inspection_date,score/)
assert.match(html, /\$group=camis,inspection_date,score/)
assert.match(html, /2026-01-01T00:00:00\.000/)
assert.match(html, /2027-01-01T00:00:00\.000/)
assert.match(html, /no year filter/)
assert.equal(methodologyQuery().includes(histogramWhere()), true)
assert.equal(html.includes("use client"), false)
assert.equal(apaCitation(score.computedOn).startsWith("Eat Real Food NYC. (2026, November 25)."), true)
assert.match(bibtexCitation(score), /dataset 43nn-pn8j/)

const nodes = extractJsonLd(html)
assert.deepEqual(validateJsonLd(nodes, ["Article", "Dataset", "BreadcrumbList"]), [])
const dataset = nodes.find((node) => node["@type"] === "Dataset")
assert.ok(dataset)
assert.equal(dataset.license, "https://creativecommons.org/licenses/by/4.0/")
assert.equal(dataset.temporalCoverage, "2024-01-01/2026-12-02")
assert.equal(dataset.datePublished, "2026-11-25")
assert.equal(dataset.dateModified, "2026-12-05")
const creator = dataset.creator as { "@type": string; name: string }
assert.equal(creator["@type"], "Organization")
assert.equal(creator.name, "Eat Real Food NYC")
const place = dataset.spatialCoverage as { "@type": string; name: string }
assert.equal(place["@type"], "Place")
assert.equal(place.name, "New York City")
const distribution = dataset.distribution as { "@type": string; encodingFormat: string; contentUrl: string }
assert.equal(distribution["@type"], "DataDownload")
assert.equal(distribution.encodingFormat, "text/csv")
assert.equal(distribution.contentUrl, "https://www.eatrealfoodnyc.com/data/nyc-restaurant-score-13-cliff.csv")
const basedOn = dataset.isBasedOn as { name: string; identifier: string; url: string }
assert.equal(basedOn.identifier, "43nn-pn8j")
assert.match(basedOn.name, /DOHMH New York City Restaurant Inspection Results/)
assert.match(basedOn.url, /43nn-pn8j/)
assert.match(String(dataset.description), /1,545/)

const pageSource = readFileSync(new URL("../app/data/nyc-restaurant-score-13-cliff/page.tsx", import.meta.url), "utf8")
assert.equal(pageSource.includes("use client"), false)
assert.match(pageSource, /FOOD_SAFETY_SENTENCE/)

console.log("score cliff citation tests passed")
