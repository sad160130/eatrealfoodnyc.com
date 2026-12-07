import assert from "node:assert/strict"
import { renderToStaticMarkup } from "react-dom/server"
import { memoryStore } from "../lib/last-good"
import { buildClosuresReport, CLOSED_ACTION, closuresBoroughCsv, closuresCsv } from "../lib/restaurant-closures"
import { closuresLoadControl } from "../lib/restaurant-closures-load"
import { resetSodaCircuitForTests } from "../lib/soda-fetch"

async function main() {
delete process.env.DATABASE_URL

const saved = buildClosuresReport(
  [
    {
      camis: "4",
      dba: "EMPIRE WOK",
      boro: "Manhattan",
      inspectionDate: "2026-11-24T00:00:00.000",
      action: CLOSED_ACTION,
      building: "1230",
      street: "CASTLE HILL AVENUE",
      zipcode: "10462",
    },
  ],
  { recordDate: "2026-11-30T06:00:15.000", inspectionMax: "2026-11-28T00:00:00.000" }
)
const store = memoryStore<typeof saved>()
await store.write(saved)

closuresLoadControl.fetchImpl = async () => new Response("unavailable", { status: 503 })
closuresLoadControl.sleep = async () => {}
closuresLoadControl.store = store
closuresLoadControl.skipRevalidate = true
resetSodaCircuitForTests()

const { default: HubPage, generateMetadata: hubMeta } = await import("../app/data/nyc-restaurant-closures/page")
const { default: BoroughPage } = await import("../app/data/nyc-restaurant-closures/[borough]/page")
const { default: MonthPage } = await import("../app/data/[slug]/page")
const { GET: cityCsv } = await import("../app/data/nyc-restaurant-closures.csv/route")
const { GET: boroughCsv } = await import("../app/data/nyc-restaurant-closures/[borough]/csv/route")

const hubHtml = renderToStaticMarkup(await HubPage())
assert.match(hubHtml, /EMPIRE WOK/)
assert.match(hubHtml, /last saved file/)
assert.match(hubHtml, /November 30, 2026/)
assert.doesNotMatch(hubHtml, /temporarily unavailable/)
const hubMetaResult = await hubMeta()
assert.match(String(hubMetaResult.description), /EMPIRE WOK|closure/)
assert.equal(JSON.parse(JSON.stringify(hubMetaResult.robots)).index, true)

for (const slug of ["manhattan", "brooklyn", "queens", "bronx", "staten-island"]) {
  const html = renderToStaticMarkup(await BoroughPage({ params: Promise.resolve({ borough: slug }) }))
  assert.match(html, /last saved file/, slug)
  assert.doesNotMatch(html, /temporarily unavailable/, slug)
}
const manhattan = renderToStaticMarkup(await BoroughPage({ params: Promise.resolve({ borough: "manhattan" }) }))
assert.match(manhattan, /EMPIRE WOK/)

const monthHtml = renderToStaticMarkup(
  await MonthPage({ params: Promise.resolve({ slug: "nyc-restaurant-closures-2026-11" }) })
)
assert.match(monthHtml, /EMPIRE WOK/)
assert.match(monthHtml, /last saved file/)

const city = await cityCsv()
assert.equal(city.status, 200)
const cityBody = await city.text()
assert.match(cityBody, /EMPIRE WOK/)
assert.ok(cityBody.startsWith(closuresCsv(saved).split("\n")[0]))

const manhattanCsv = await boroughCsv(new Request("https://www.eatrealfoodnyc.com/data/nyc-restaurant-closures/manhattan.csv"), {
  params: Promise.resolve({ borough: "manhattan" }),
})
assert.equal(manhattanCsv.status, 200)
assert.match(await manhattanCsv.text(), /EMPIRE WOK/)
assert.match(closuresBoroughCsv(saved, "Manhattan"), /EMPIRE WOK/)

console.log("closures last-good pages ok")
}

main()
