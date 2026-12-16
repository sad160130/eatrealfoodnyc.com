import extract from "@/data/williamsburg-grade-a-city-file.json"
import type { GradeAFaqListing } from "@/lib/grade-a-faq"
import { dohmhSourceUrl } from "@/lib/dohmh-source-url"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"

const DATASET = "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
const ABCEATS = "https://a816-health.nyc.gov/ABCEatsRestaurants"

/**
 * Printed on public/images/infographics/williamsburg-grade-a-2026-11-30.webp.
 * BK73 and BK72 Grade A numerators match the November 27 city-file extract.
 * The 159 in BK90 are why 561 is larger than that extract's 402.
 */
export const WILLIAMSBURG_GRAPHIC = {
  gradeA: 561,
  letterGraded: 610,
  share: "92.0%",
  citywideSharePrinted: "90.4%",
  fileLabel: "November 30, 2026",
  inspectionsThrough: "November 25, 2026",
  parts: [
    { code: "BK73", name: "North Side-South Side", gradeA: 398, letterGraded: 426 },
    { code: "BK90", name: "East Williamsburg", gradeA: 159, letterGraded: 177 },
    { code: "BK72", name: "Williamsburg", gradeA: 4, letterGraded: 7 },
  ],
} as const

export function williamsburgCityFileFaqListings(): GradeAFaqListing[] {
  return extract.restaurants.map((row) => {
    const inspected = parseInspectionDate(row.inspectionDate)
    return {
      name: row.name,
      path: null,
      inspectionDate: inspected ? formatLongDate(inspected) : null,
    }
  })
}

export function williamsburgCityFileFaqs(published: { count: number; asOf: string | null }) {
  const publishedCount = published.count.toLocaleString("en-US")
  const cityCount = extract.gradeA.toLocaleString("en-US")
  const graphicCount = WILLIAMSBURG_GRAPHIC.gradeA.toLocaleString("en-US")
  const graphicLetter = WILLIAMSBURG_GRAPHIC.letterGraded.toLocaleString("en-US")
  const asOf = published.asOf
    ? `, and the newest inspection date or record edit among those listings is ${published.asOf}`
    : ""
  return [
    {
      question: "Does this Williamsburg table include East Williamsburg?",
      answer: "No. East Williamsburg is 2010 NTA BK90 and is not in this extract. The table is BK73, North Side-South Side, and BK72, the NTA named Williamsburg.",
    },
    {
      question: "Is the city-file count the same as the published listings?",
      answer: `No. ${publishedCount} is the published operational restaurants in this directory for the neighborhood named Williamsburg${asOf}. ${cityCount} is the latest Grade A count in 2010 NTAs BK72 and BK73 in the NYC DOHMH file updated ${extract.recordDateLabel}. The graphic's ${graphicCount} of ${graphicLetter} is letter-graded restaurants in BK72, BK73, and East Williamsburg (BK90) in the ${WILLIAMSBURG_GRAPHIC.fileLabel} file. Those are three different sets.`,
    },
  ]
}

export function WilliamsburgCityFile({
  publishedCount,
  publishedAsOf,
}: {
  publishedCount: number
  publishedAsOf: string | null
}) {
  const publishedLabel = publishedCount.toLocaleString("en-US")
  const cityLabel = extract.gradeA.toLocaleString("en-US")
  const graphicLabel = WILLIAMSBURG_GRAPHIC.gradeA.toLocaleString("en-US")
  const graphicLetter = WILLIAMSBURG_GRAPHIC.letterGraded.toLocaleString("en-US")
  const east = WILLIAMSBURG_GRAPHIC.parts.find((part) => part.code === "BK90")
  const publishedDate = publishedAsOf
    ? ` The newest inspection date or record edit among those listings is ${publishedAsOf}.`
    : ""
  return (
    <div className="mt-6 max-w-3xl text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
      <p>
        Three Grade A counts appear on this page. Each one is a different set.
      </p>
      <p className="mt-3">
        {publishedLabel} is published operational restaurants in this directory for the neighborhood named Williamsburg.{publishedDate} The page title, the directory table, and the restaurant cards use this count. It is not every restaurant in Williamsburg with a Grade A.
      </p>
      <p className="mt-3">
        In the NYC Department of Health and Mental Hygiene inspection file, dataset 43nn-pn8j, updated {extract.recordDateLabel}, {cityLabel} restaurants in the 2010 Williamsburg areas have a latest grade of A.
        That is {extract.ntaCounts[0].gradeA.toLocaleString("en-US")} in {extract.ntaCounts[0].name} ({extract.ntaCounts[0].code}) and {extract.ntaCounts[1].gradeA.toLocaleString("en-US")} in the NTA named {extract.ntaCounts[1].name} ({extract.ntaCounts[1].code}).
        East Williamsburg (BK90) is not included. The long table below is that city file, not the published listings.
      </p>
      <p className="mt-3">
        The graphic says {graphicLabel} of {graphicLetter} letter-graded restaurants hold Grade A. It includes East Williamsburg along with BK72 and BK73, from the {WILLIAMSBURG_GRAPHIC.fileLabel} file. The note under the graphic shows how {graphicLabel} relates to the {cityLabel}.
      </p>

      <h2 className="h2-serif mt-10">What the city file counts</h2>
      <p className="mt-3">
        {extract.method} The file’s rowsUpdatedAt is {extract.rowsUpdatedAt}. The query was {extract.query}.
      </p>

      <h2 className="h2-serif mt-10">Which 2010 areas are in this table</h2>
      <p className="mt-3">
        North Side-South Side is the 2010 name this site uses for much of everyday Williamsburg. The NTA whose 2010 name is Williamsburg is included too. East Williamsburg is not.
      </p>

      <figure className="mx-auto mt-8 max-w-md">
        <img
          src="/images/infographics/williamsburg-grade-a-2026-11-30.webp"
          alt={`${WILLIAMSBURG_GRAPHIC.fileLabel} graphic: ${graphicLabel} of ${graphicLetter} letter-graded restaurants in BK73, BK90 (East Williamsburg), and BK72 hold Grade A. The BK73 and BK72 Grade A counts match the ${cityLabel} in the BK72 and BK73 table. The graphic also prints a ${WILLIAMSBURG_GRAPHIC.citywideSharePrinted} citywide comparison and 4 steps to verify a grade.`}
          width={1200}
          height={2150}
          loading="lazy"
          className="h-auto w-full rounded-lg border"
          style={{ borderColor: "var(--hairline)" }}
        />
        <figcaption className="mt-3 space-y-2 text-sm" style={{ color: "var(--color-muted)" }}>
          <p>
            The graphic says {graphicLabel} of {graphicLetter} letter-graded restaurants hold Grade A ({WILLIAMSBURG_GRAPHIC.share}) in the {WILLIAMSBURG_GRAPHIC.fileLabel} NYC DOHMH file, inspections through {WILLIAMSBURG_GRAPHIC.inspectionsThrough}.
            It draws {WILLIAMSBURG_GRAPHIC.parts.map((part) => {
              const area = part.code === "BK72" ? `the NTA named ${part.name}` : part.name
              return `${part.gradeA.toLocaleString("en-US")} of ${part.letterGraded.toLocaleString("en-US")} in ${area} (${part.code})`
            }).join("; ")}.
            The BK73 and BK72 Grade A counts on the graphic are the same {cityLabel} as the {extract.recordDateLabel} table. The other {east ? east.gradeA.toLocaleString("en-US") : ""} are East Williamsburg, which that table leaves out.
            This is not the published-listing count of {publishedLabel}.
          </p>
          <p>The graphic also prints {WILLIAMSBURG_GRAPHIC.citywideSharePrinted} as a citywide comparison. That percentage is not a Williamsburg restaurant count.</p>
          <p>The directory table below shows the published Eat Real Food NYC subset, not every restaurant in that city file.</p>
          <p>Williamsburg Grade A breakdown and 4-step verification guide. Source: NYC DOHMH dataset 43nn-pn8j, pulled Nov 30, 2026 (inspections through Nov 25, 2026).</p>
        </figcaption>
      </figure>

      <h2 className="h2-serif mt-10">Grade A restaurants in the Williamsburg city file</h2>
      <p className="mt-3">
        {cityLabel} restaurants in BK72 and BK73 with a latest grade of A on {extract.recordDateLabel}, sorted by name. Each name links to that CAMIS in dataset 43nn-pn8j. This table is not the published-listing count and it does not include East Williamsburg.
      </p>
      <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="px-3 py-3 text-left">
            Latest Grade A in BK72 and BK73, dataset 43nn-pn8j, {extract.recordDateLabel}. {cityLabel} rows. This is not the published-listing count of {publishedLabel} and not the graphic’s {graphicLabel}.
          </caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Name</th>
              <th scope="col" className="px-3 py-2 font-medium">Address</th>
              <th scope="col" className="px-3 py-2 font-medium">NTA</th>
              <th scope="col" className="px-3 py-2 font-medium">Score</th>
              <th scope="col" className="px-3 py-2 font-medium">Inspection date</th>
            </tr>
          </thead>
          <tbody>
            {extract.restaurants.map((row) => {
              const inspected = parseInspectionDate(row.inspectionDate)
              return (
                <tr key={row.camis} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                  <td className="px-3 py-2">
                    <a href={dohmhSourceUrl({ name: row.name, camis: row.camis })} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                      {row.name}
                    </a>
                  </td>
                  <td className="px-3 py-2">{row.address}</td>
                  <td className="px-3 py-2">{row.ntaName} ({row.nta})</td>
                  <td className="px-3 py-2 tabular">{row.score ?? "None"}</td>
                  <td className="px-3 py-2">{inspected ? formatLongDate(inspected) : row.inspectionDate}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h2 className="h2-serif mt-10">How this differs from the directory listings</h2>
      <p className="mt-3">
        {publishedLabel} is the published operational restaurants in the neighborhood named Williamsburg.{publishedDate} The city-file table is {cityLabel} latest Grade A rows in BK72 and BK73 on {extract.recordDateLabel}. The graphic is {graphicLabel} of {graphicLetter} letter-graded restaurants in BK72, BK73, and East Williamsburg (BK90) on {WILLIAMSBURG_GRAPHIC.fileLabel}. None of these counts is every restaurant in Williamsburg with a Grade A.
      </p>

      <h2 className="h2-serif mt-10">How to check one record</h2>
      <p className="mt-3">
        Search <a href={ABCEATS} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>ABCEats</a> by name or address.
        The same rows are in <a href={DATASET} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>dataset 43nn-pn8j</a>.
        A published listing on this site shows a matched grade only when that restaurant is in the directory.
      </p>

      <h2 className="h2-serif mt-10">How this compares with other city-file directories</h2>
      <p className="mt-3">
        Panko Alerts, NYC Restaurant File, and nycrestaurantinspections.com also answer Williamsburg Grade A questions from dataset 43nn-pn8j.
        This table is Eat Real Food NYC’s dated extract of that file for BK72 and BK73.
        It does not replace their pages, and it is not a claim that this directory publishes every restaurant in the city file.
      </p>

      <h2 className="h2-serif mt-10">Sources</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li><a href={DATASET} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>NYC Open Data, DOHMH New York City Restaurant Inspection Results, dataset 43nn-pn8j</a></li>
        <li><a href={ABCEATS} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>ABCEats restaurant inspection search</a></li>
        <li><a href="https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>NYC Health, Letter Grading for Restaurants</a></li>
        <li><a href="https://www.eatrealfoodnyc.com/about/our-data" className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>Eat Real Food NYC, Our Data</a></li>
      </ol>

    </div>
  )
}
