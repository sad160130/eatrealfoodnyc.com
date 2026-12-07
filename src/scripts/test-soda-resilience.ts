import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { DOHMH_FETCH_BACKOFF_MS, DOHMH_FETCH_MAX_ATTEMPTS } from "../lib/dohmh-refresh"
import {
  BOROUGHS,
  buildClosuresReport,
  CLOSED_ACTION,
  CLOSURES_UNAVAILABLE_DESCRIPTION,
  CLOSURES_UNAVAILABLE_LEAD,
  closureBoroughUnavailableDescription,
  closureFreshnessLine,
  closureMonthUnavailableDescription,
  closuresCsv,
  closuresUnavailableResponse,
} from "../lib/restaurant-closures"
import { DESCRIPTION_MAX } from "../lib/seo-titles"
import { memoryStore } from "../lib/last-good"
import { fetchSodaJson, resetSodaCircuitForTests, SodaRequestError } from "../lib/soda-fetch"
import {
  closuresLoadControl,
  fetchClosuresReport,
  isClosuresReport,
  resolveClosuresReport,
} from "../lib/restaurant-closures-load"
import {
  applyGradePendingBoroughs,
  getGradePendingOpenData,
  gradePendingBoroughTotal,
  gradePendingLoadControl,
  isGradePendingOpenData,
  parseGradePendingOpenData,
  resolveGradePendingOpenData,
} from "../lib/grade-pending-open-data"

assert.ok(CLOSURES_UNAVAILABLE_DESCRIPTION.length <= DESCRIPTION_MAX, String(CLOSURES_UNAVAILABLE_DESCRIPTION.length))
assert.match(CLOSURES_UNAVAILABLE_LEAD, /temporarily unavailable/)
assert.match(CLOSURES_UNAVAILABLE_DESCRIPTION, /temporarily unavailable/)
for (const borough of BOROUGHS) {
  const text = closureBoroughUnavailableDescription(borough)
  assert.ok(text.length <= DESCRIPTION_MAX, text)
  assert.match(text, /temporarily unavailable/)
  assert.doesNotMatch(text, /\d{2,} closure/)
}
const monthText = closureMonthUnavailableDescription("2026-11")
assert.ok(monthText.length <= DESCRIPTION_MAX, monthText)
assert.match(monthText, /temporarily unavailable/)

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
assert.equal(isClosuresReport(saved), true)
assert.match(closureFreshnessLine(saved, true), /last saved file/)
assert.match(closureFreshnessLine(saved, true), /November 30, 2026/)
assert.match(closureFreshnessLine(saved, false), /This page refreshes daily/)

const sleep = async () => {}

function unavailable(): Response {
  return new Response("unavailable", { status: 503 })
}

async function main() {
resetSodaCircuitForTests()
{
  const waits: number[] = []
  let calls = 0
  await assert.rejects(
    () =>
      fetchSodaJson({
        params: { $select: "camis" },
        revalidateSeconds: 86400,
        label: "closures",
        logEvent: "closures_fetch_retry",
        fetchImpl: async () => {
          calls += 1
          return unavailable()
        },
        sleep: async (ms) => {
          waits.push(ms)
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof SodaRequestError)
      assert.equal(error.message, "DOHMH closures request failed (503)")
      assert.equal(error.status, 503)
      return true
    }
  )
  assert.equal(calls, DOHMH_FETCH_MAX_ATTEMPTS)
  assert.deepEqual(waits, [...DOHMH_FETCH_BACKOFF_MS])
}

{
  let calls = 0
  await assert.rejects(
    () =>
      fetchSodaJson({
        params: { $select: "camis" },
        revalidateSeconds: 86400,
        label: "closures",
        logEvent: "closures_fetch_retry",
        fetchImpl: async () => {
          calls += 1
          return unavailable()
        },
        sleep,
      }),
    (error: unknown) => error instanceof SodaRequestError
  )
  assert.equal(calls, 0, "an open circuit does not hit Socrata again")
}

resetSodaCircuitForTests()
{
  let calls = 0
  const body = await fetchSodaJson({
    params: { $select: "camis" },
    revalidateSeconds: 86400,
    label: "closures",
    logEvent: "closures_fetch_retry",
    fetchImpl: async () => {
      calls += 1
      if (calls === 1) return new Response("unavailable", { status: 503, headers: { "retry-after": "0" } })
      return Response.json([{ camis: "4" }])
    },
    sleep: async (ms) => {
      assert.equal(ms, 0)
    },
  })
  assert.equal(calls, 2)
  assert.deepEqual(body, [{ camis: "4" }])
}

resetSodaCircuitForTests()
{
  let calls = 0
  const report = await fetchClosuresReport({
    fetchImpl: async (input) => {
      calls += 1
      const url = input instanceof URL ? input : new URL(String(input))
      if (calls === 1) return unavailable()
      if (url.searchParams.get("$select")?.includes("max(record_date)")) {
        return Response.json([{ record_date: "2026-11-30T06:00:15.000", inspection_date: "2026-11-28T00:00:00.000" }])
      }
      return Response.json([
        {
          camis: "4",
          dba: "EMPIRE WOK",
          boro: "Manhattan",
          inspection_date: "2026-11-24T00:00:00.000",
          action: CLOSED_ACTION,
          building: "1230",
          street: "CASTLE HILL AVENUE",
          zipcode: "10462",
          nta: "",
        },
      ])
    },
    sleep,
  })
  assert.equal(calls, 3)
  assert.equal(report.recordDay, "2026-11-30")
  assert.equal(report.events.some((event) => event.dba === "EMPIRE WOK"), true)
}

resetSodaCircuitForTests()
{
  const store = memoryStore<typeof saved>()
  await store.write(saved)
  let calls = 0
  const result = await resolveClosuresReport({
    fetchImpl: async () => {
      calls += 1
      return unavailable()
    },
    sleep,
    store,
  })
  assert.equal(calls, DOHMH_FETCH_MAX_ATTEMPTS)
  assert.equal(result.status, "stale")
  if (result.status !== "stale") throw new Error("expected last-good report")
  assert.equal(result.value.recordDay, saved.recordDay)
  assert.deepEqual(
    result.value.events.map((event) => event.dba),
    saved.events.map((event) => event.dba)
  )
  assert.match(closuresCsv(result.value), /EMPIRE WOK/)
}

resetSodaCircuitForTests()
{
  const result = await resolveClosuresReport({
    fetchImpl: async () => unavailable(),
    sleep,
    store: memoryStore(),
  })
  assert.equal(result.status, "unavailable")
  const response = closuresUnavailableResponse()
  assert.equal(response.status, 200)
  assert.match(await response.text(), /temporarily unavailable/)
}

const pendingSaved = applyGradePendingBoroughs(
  parseGradePendingOpenData(
    [{ month: "2026-11-01T00:00:00.000", restaurants: "3" }],
    [{ record_date: "2026-12-01T00:00:00.000", inspection_date: "2026-11-28T00:00:00.000" }],
    2026
  ),
  [
    { month: "2026-11-01T00:00:00.000", boro: "Manhattan", restaurants: "2" },
    { month: "2026-11-01T00:00:00.000", boro: "Brooklyn", restaurants: "1" },
  ]
)
assert.equal(isGradePendingOpenData(pendingSaved), true)
assert.equal(pendingSaved.months[0]?.restaurants, 3)
assert.equal(gradePendingBoroughTotal(pendingSaved.months[0]!.byBorough!), 3)

resetSodaCircuitForTests()
{
  const store = memoryStore<typeof pendingSaved>()
  await store.write(pendingSaved)
  const result = await resolveGradePendingOpenData({
    fetchImpl: async () => unavailable(),
    sleep,
    store,
  })
  assert.equal(result.status, "stale")
  if (result.status !== "stale") throw new Error("expected last-good grade pending file")
  assert.equal(result.value.recordDay, "2026-12-01")
  assert.equal(result.value.months[0]?.restaurants, 3)
  assert.equal(result.value.months[0]?.byBorough?.Manhattan, 2)
  assert.equal(result.value.months[0]?.byBorough?.Brooklyn, 1)
  assert.equal(gradePendingBoroughTotal(result.value.months[0]!.byBorough!), result.value.months[0]?.restaurants)
  assert.equal(result.value.stale, undefined)
}

resetSodaCircuitForTests()
{
  const result = await resolveGradePendingOpenData({
    fetchImpl: async () => unavailable(),
    sleep,
    store: memoryStore(),
  })
  assert.equal(result.status, "unavailable")
}

resetSodaCircuitForTests()
gradePendingLoadControl.fetchImpl = async () => unavailable()
gradePendingLoadControl.sleep = sleep
gradePendingLoadControl.store = memoryStore()
gradePendingLoadControl.skipRevalidate = true
{
  const openData = await getGradePendingOpenData()
  assert.equal(openData, null)
}

delete process.env.DATABASE_URL
closuresLoadControl.fetchImpl = async () => unavailable()
closuresLoadControl.sleep = sleep
closuresLoadControl.store = memoryStore()
closuresLoadControl.skipRevalidate = true
resetSodaCircuitForTests()

const { default: HubPage, generateMetadata: hubMeta } = await import("../app/data/nyc-restaurant-closures/page")
const { default: BoroughPage, generateMetadata: boroughMeta } = await import(
  "../app/data/nyc-restaurant-closures/[borough]/page"
)
const { default: MonthPage, generateMetadata: monthMeta } = await import("../app/data/[slug]/page")
const { GET: cityCsv } = await import("../app/data/nyc-restaurant-closures.csv/route")
const { GET: boroughCsv } = await import("../app/data/nyc-restaurant-closures/[borough]/csv/route")

const hubHtml = renderToStaticMarkup(await HubPage())
assert.match(hubHtml, /temporarily unavailable/)
assert.match(hubHtml, /No closure count is shown/)
assert.doesNotMatch(hubHtml, /EMPIRE WOK/)
const hubMetaResult = await hubMeta()
assert.match(String(hubMetaResult.description), /temporarily unavailable/)
assert.equal(JSON.parse(JSON.stringify(hubMetaResult.robots)).index, false)

for (const slug of ["manhattan", "brooklyn", "queens", "bronx", "staten-island"]) {
  const html = renderToStaticMarkup(await BoroughPage({ params: Promise.resolve({ borough: slug }) }))
  assert.match(html, /temporarily unavailable/, slug)
  assert.doesNotMatch(html, /EMPIRE WOK/, slug)
}
const boroughMetaResult = await boroughMeta({ params: Promise.resolve({ borough: "manhattan" }) })
assert.match(String(boroughMetaResult.description), /temporarily unavailable/)

const monthHtml = renderToStaticMarkup(
  await MonthPage({ params: Promise.resolve({ slug: "nyc-restaurant-closures-2026-11" }) })
)
assert.match(monthHtml, /temporarily unavailable/)
const monthMetaResult = await monthMeta({ params: Promise.resolve({ slug: "nyc-restaurant-closures-2026-11" }) })
assert.match(String(monthMetaResult.description), /temporarily unavailable/)

const city = await cityCsv()
assert.equal(city.status, 200)
assert.match(await city.text(), /temporarily unavailable/)
const bronx = await boroughCsv(new Request("https://www.eatrealfoodnyc.com/data/nyc-restaurant-closures/bronx.csv"), {
  params: Promise.resolve({ borough: "bronx" }),
})
assert.equal(bronx.status, 200)
assert.match(await bronx.text(), /temporarily unavailable/)

for (const file of [
  "src/app/data/nyc-restaurant-closures/page.tsx",
  "src/app/data/nyc-restaurant-closures/[borough]/page.tsx",
  "src/app/data/[slug]/page.tsx",
  "src/app/data/nyc-restaurant-closures.csv/route.ts",
  "src/app/data/nyc-restaurant-closures/[borough]/csv/route.ts",
]) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
  assert.match(source, /export const revalidate = 86400/, file)
  assert.match(source, /view\.available/, file)
}

const guide = readFileSync(new URL("../app/guides/what-does-grade-pending-mean/page.tsx", import.meta.url), "utf8")
assert.match(guide, /openData\.stale/)
assert.match(guide, /GRADE_PENDING_OPEN_DATA_UNAVAILABLE/)

console.log("soda resilience ok")
}

main()
