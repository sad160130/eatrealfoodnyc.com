import Link from "next/link"
import FAQSchema from "@/components/faq-schema"
import extract from "@/data/williamsburg-grade-a-city-file.json"
import { dohmhSourceUrl } from "@/lib/dohmh-source-url"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"

const DATASET = "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
const ABCEATS = "https://a816-health.nyc.gov/ABCEatsRestaurants"

const faqs = [
  {
    question: "Which NYC restaurants have an A grade in Williamsburg?",
    answer: `In the NYC DOHMH inspection file updated ${extract.recordDateLabel}, ${extract.gradeA.toLocaleString("en-US")} restaurants in 2010 NTAs BK72 and BK73 have a latest grade of A. The city-file table on this page lists them. The restaurant cards are published listings in this directory, not that city file.`,
  },
  {
    question: "Does this Williamsburg table include East Williamsburg?",
    answer: "No. East Williamsburg is 2010 NTA BK90 and is not in this extract. The table is BK73, North Side-South Side, and BK72, the NTA named Williamsburg.",
  },
  {
    question: "Is the city-file count the same as the published listings?",
    answer: `No. ${extract.gradeA.toLocaleString("en-US")} is the latest Grade A count in those two NTAs on ${extract.recordDateLabel}. The published-listing count on this page is a separate directory set and is labeled as published listings.`,
  },
]

export function WilliamsburgCityFile() {
  return (
    <div className="mt-6 max-w-3xl text-base leading-relaxed" style={{ color: "var(--color-text)" }}>
      <FAQSchema faqs={faqs} />
      <p>
        In the NYC Department of Health and Mental Hygiene inspection file, dataset 43nn-pn8j, updated {extract.recordDateLabel}, {extract.gradeA.toLocaleString("en-US")} restaurants in the 2010 Williamsburg areas have a latest grade of A.
        That is {extract.ntaCounts[0].gradeA.toLocaleString("en-US")} in {extract.ntaCounts[0].name} ({extract.ntaCounts[0].code}) and {extract.ntaCounts[1].gradeA.toLocaleString("en-US")} in the NTA named {extract.ntaCounts[1].name} ({extract.ntaCounts[1].code}).
        The table below is that city file. The cards on this page are published listings in this directory, not the complete city list.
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
          alt="Williamsburg NYC Grade A restaurant inspection breakdown: 561 of 610 letter-graded restaurants (92.0%) hold Grade A vs 90.4% NYC citywide, with 4 steps to verify grades"
          width={1200}
          height={2150}
          loading="lazy"
          className="h-auto w-full rounded-lg border"
          style={{ borderColor: "var(--hairline)" }}
        />
        <figcaption className="mt-3 space-y-2 text-sm" style={{ color: "var(--color-muted)" }}>
          <p>561 of 610 letter-graded restaurants hold Grade A — 92.0% vs. 90.4% citywide in the Nov 30 NYC DOHMH file.</p>
          <p>The directory table below shows the published Eat Real Food NYC subset, not every restaurant in that city file.</p>
          <p>Williamsburg Grade A breakdown and 4-step verification guide. Source: NYC DOHMH dataset 43nn-pn8j, pulled Nov 30, 2026 (inspections through Nov 25, 2026).</p>
        </figcaption>
      </figure>

      <h2 className="h2-serif mt-10">Grade A restaurants in the Williamsburg city file</h2>
      <p className="mt-3">
        {extract.gradeA.toLocaleString("en-US")} restaurants, sorted by name. Each name links to that CAMIS in dataset 43nn-pn8j.
      </p>
      <div className="mt-4 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full text-left text-sm">
          <caption className="px-3 py-3 text-left">
            Latest Grade A in BK72 and BK73, dataset 43nn-pn8j, {extract.recordDateLabel}. This is not the published-listing grid.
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
                  <td className="px-3 py-2 tabular">{row.score ?? "—"}</td>
                  <td className="px-3 py-2">{inspected ? formatLongDate(inspected) : row.inspectionDate}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h2 className="h2-serif mt-10">How this differs from the directory listings</h2>
      <p className="mt-3">
        The published-listing count and the cards are operational restaurants this directory has published in the neighborhood named Williamsburg. That set is smaller than the city file and is not every inspected restaurant in BK72 and BK73.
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

      <h2 className="h2-serif mt-10">Questions</h2>
      <div className="mt-4 space-y-5">
        {faqs.map((faq) => (
          <section key={faq.question}>
            <h3 className="text-lg font-semibold" style={{ fontFamily: "Georgia, serif" }}>{faq.question}</h3>
            <p className="mt-2">{faq.answer}</p>
          </section>
        ))}
      </div>
    </div>
  )
}
