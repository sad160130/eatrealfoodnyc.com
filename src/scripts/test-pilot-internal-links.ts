import { config } from "dotenv"
config({ path: ".env.local" })
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import {
  PILOT_BATCH_SLUGS,
  UNINDEXED_PILOT_COUNT,
  UNINDEXED_PILOT_SLUGS,
  UNINDEXED_QUEENS_COUNT,
  boroughHubPath,
  dietHubPath,
  listingMatchesPilotHub,
  neighborhoodHubPath,
  pilotHubHeading,
  pilotHubIntro,
  pilotLinksAllowedOnPath,
  plannedPilotSourcePaths,
  selectPilotListings,
  type PilotListing,
} from "../lib/pilot-internal-links"
import { boroughToSlug, neighborhoodToSlug } from "../lib/utils"
import batch from "../../data/published-batch-2026-12-22.json"
import unindexed from "../data/pilot-unindexed-2026-12-29.json"
import tiers from "../../data/tiers-2026-12-08.json"

const EM = "\u2014"
const EN = "\u2013"

const NEW_FILES = [
  "../lib/pilot-internal-links.ts",
  "../components/pilot-grade-a-links.tsx",
  "./test-pilot-internal-links.ts",
  "../data/pilot-unindexed-2026-12-29.json",
]

const EDITED_FILES = [
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
  "../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx",
  "../app/healthy-restaurants/[diet-type]/page.tsx",
  "../app/healthy-restaurants/page.tsx",
  "../components/grade-a-hub.tsx",
  "../app/page.tsx",
]

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

function listing(partial: Partial<PilotListing> & Pick<PilotListing, "slug" | "name">): PilotListing {
  return {
    borough: null,
    neighborhood: null,
    type: null,
    dietary_tags: null,
    inspection_grade: "A",
    inspection_score: 7,
    inspection_date: "12/1/2026",
    inspection_camis: null,
    latest_inspection_date: null,
    latest_inspection_score: null,
    ...partial,
  }
}

assert.equal(batch.slugs.length, 150)
assert.equal(PILOT_BATCH_SLUGS.length, 150)
assert.deepEqual([...PILOT_BATCH_SLUGS], batch.slugs)
assert.equal(UNINDEXED_PILOT_SLUGS.length, 69)
assert.equal(UNINDEXED_PILOT_COUNT, 69)
assert.equal(UNINDEXED_QUEENS_COUNT, 24)
assert.equal(unindexed.slugs.length, 69)
assert.equal(unindexed.rows.filter((row) => row.borough === "Queens").length, 24)
for (const slug of UNINDEXED_PILOT_SLUGS) {
  assert.equal(PILOT_BATCH_SLUGS.includes(slug), true, `${slug} is in the 22 December batch`)
}

for (const path of CTR_TEST_PATHS) {
  assert.equal(pilotLinksAllowedOnPath(path), false, `${path} stays frozen`)
}
assert.equal(pilotLinksAllowedOnPath("/nyc/manhattan/healthy-restaurants"), false)
assert.equal(pilotLinksAllowedOnPath("/nyc/brooklyn/healthy-restaurants"), true)
assert.equal(pilotLinksAllowedOnPath("/nyc/manhattan/east-village/healthy-restaurants"), true)
assert.equal(pilotLinksAllowedOnPath("/healthy-restaurants/vegan"), true)
assert.equal(pilotLinksAllowedOnPath("/healthy-restaurants"), true)
assert.equal(pilotLinksAllowedOnPath("/healthy-restaurants/grade-a"), true)
assert.equal(pilotLinksAllowedOnPath("/nyc/manhattan/grade-a-restaurants"), true)
assert.equal(boroughHubPath("Brooklyn"), "/nyc/brooklyn/healthy-restaurants")
assert.equal(neighborhoodHubPath("Manhattan", "Greenwich Village"), "/nyc/manhattan/greenwich-village/healthy-restaurants")
assert.equal(dietHubPath("vegan"), "/healthy-restaurants/vegan")

const frozenSources = [
  "../app/restaurants/[slug]/page.tsx",
  "../app/guides/nyc-health-grades-explained/page.tsx",
  "../app/guides/healthy-breakfast-nyc/page.tsx",
]
for (const file of frozenSources) {
  const source = read(file)
  assert.equal(source.includes("PilotGradeALinks"), false, `${file} does not render the new block`)
  assert.equal(source.includes("pilot-grade-a-links"), false, `${file} does not import the new block`)
}

const boroughPage = read("../app/nyc/[borough]/healthy-restaurants/page.tsx")
assert.match(boroughPage, /PilotGradeALinks/)
assert.match(boroughPage, /boroughSlug !== "manhattan"/)
assert.match(boroughPage, /pilotLinksAllowedOnPath/)
assert.match(boroughPage, /href="\/healthy-restaurants\/grade-a"/)

const neighborhoodPage = read("../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx")
assert.match(neighborhoodPage, /PilotGradeALinks/)

const dietPage = read("../app/healthy-restaurants/[diet-type]/page.tsx")
assert.match(dietPage, /PilotGradeALinks/)
assert.match(dietPage, /powerPage=\{tag === "whole-foods"\}/)

const dietIndex = read("../app/healthy-restaurants/page.tsx")
assert.match(dietIndex, /PilotGradeALinks/)
assert.match(dietIndex, /href="\/healthy-restaurants\/grade-a"/)

const homePage = read("../app/page.tsx")
assert.match(homePage, /href="\/healthy-restaurants\/grade-a"/)
assert.match(homePage, /Grade A restaurants in NYC/)

const gradeAHub = read("../components/grade-a-hub.tsx")
assert.match(gradeAHub, /PilotGradeALinks/)
assert.match(gradeAHub, /aria-label="Grade A pages"/)
assert.match(gradeAHub, /<a href=\{pathFor\(scope, page\)\}/)

const sample = listing({
  slug: "spicy-moon-west-village",
  name: "Spicy Moon West Village",
  borough: "Manhattan",
  neighborhood: "Greenwich Village",
  type: "Vegan",
  dietary_tags: "vegan",
})

assert.equal(
  selectPilotListings([sample], {
    path: "/nyc/manhattan/healthy-restaurants",
    borough: "Manhattan",
  }).length,
  0,
  "the frozen Manhattan borough hub renders 0 pilot links"
)
assert.equal(
  selectPilotListings([sample], {
    path: "/nyc/manhattan/greenwich-village/healthy-restaurants",
    borough: "Manhattan",
    neighborhood: "Greenwich Village",
  }).length,
  1
)
assert.equal(
  listingMatchesPilotHub(sample, {
    path: "/healthy-restaurants/vegan",
    dietTag: "vegan",
  }),
  true
)
assert.equal(
  listingMatchesPilotHub(sample, {
    path: "/healthy-restaurants/whole-foods",
    dietTag: "whole-foods",
    powerPage: true,
  }),
  true
)
assert.equal(pilotHubHeading({ path: "/healthy-restaurants/grade-a", citywide: true }), "Recently added Grade A restaurants")
assert.match(pilotHubIntro({ path: "/nyc/brooklyn/healthy-restaurants", borough: "Brooklyn" }, [sample]), /22 December 2026/)
assert.equal(pilotHubIntro({ path: "/x", citywide: true }, [sample]).includes(EM), false)
assert.equal(pilotHubIntro({ path: "/x", citywide: true }, [sample]).includes(EN), false)

const pending = listing({
  slug: "spicy-moon-west-village",
  name: "Spicy Moon West Village",
  borough: "Manhattan",
  neighborhood: "Greenwich Village",
  inspection_grade: "A",
  latest_inspection_date: "12/20/2026",
  latest_inspection_score: 18,
})
assert.equal(
  selectPilotListings([pending], { path: "/healthy-restaurants", citywide: true, powerPage: true }).length,
  0,
  "a listing that is no longer current Grade A is not linked"
)

type TierRow = {
  slug: string
  name: string
  borough: string
  neighborhood: string
}

const tierRows = new Map<string, TierRow>()
for (const tier of Object.values(tiers.tiers)) {
  for (const row of tier.rows as TierRow[]) {
    tierRows.set(row.slug, row)
  }
}

async function loadLiveRows(): Promise<PilotListing[] | null> {
  if (!process.env.DATABASE_URL) return null
  const { prisma } = await import("../lib/db")
  const { listingIsCurrentGradeA } = await import("../lib/pilot-internal-links")
  const rows = await prisma.restaurant.findMany({
    where: {
      slug: { in: [...UNINDEXED_PILOT_SLUGS] },
      is_published: true,
      business_status: "OPERATIONAL",
    },
    select: {
      slug: true,
      name: true,
      borough: true,
      neighborhood: true,
      type: true,
      dietary_tags: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      inspection_attribution: true,
      latest_inspection_date: true,
      latest_inspection_score: true,
      address: true,
    },
  })
  return rows.filter((row) => listingIsCurrentGradeA(row))
}

async function loadBuiltHubs(): Promise<Set<string> | null> {
  if (!process.env.DATABASE_URL) return null
  const { getBuiltNeighborhoodHubs } = await import("../lib/neighborhood-hubs")
  return getBuiltNeighborhoodHubs()
}

function fallbackListings(): PilotListing[] {
  return UNINDEXED_PILOT_SLUGS.map((slug) => {
    const row = tierRows.get(slug)
    assert.ok(row, `tier row missing for ${slug}`)
    return listing({
      slug,
      name: row.name,
      borough: row.borough,
      neighborhood: row.neighborhood,
    })
  })
}

async function main() {
  const live = await loadLiveRows()
  const listings = live ?? fallbackListings()
  assert.equal(listings.length, 69, "all 69 unindexed pilot slugs resolve to current Grade A listings")

  const built = (await loadBuiltHubs()) ?? new Set(
    listings
      .filter((row) => row.borough && row.neighborhood)
      .map((row) => `${boroughToSlug(row.borough!)}/${neighborhoodToSlug(row.neighborhood!)}`)
  )

  const coverage = new Map<string, string[]>()
  const queensFirst = [...listings].sort((a, b) => {
    if (a.borough === "Queens" && b.borough !== "Queens") return -1
    if (b.borough === "Queens" && a.borough !== "Queens") return 1
    return a.slug.localeCompare(b.slug)
  })

  console.log("unindexed pilot coverage")
  console.log("slug,borough,neighborhood,source_hubs")
  for (const listingRow of queensFirst) {
    const sources = plannedPilotSourcePaths(listingRow, built)
    coverage.set(listingRow.slug, sources)
    assert.ok(sources.length >= 1, `${listingRow.slug} has no non-frozen hub source`)
    for (const path of sources) {
      assert.equal(pilotLinksAllowedOnPath(path), true, `${path} is a frozen source`)
      assert.equal(CTR_TEST_PATHS.includes(path as (typeof CTR_TEST_PATHS)[number]), false)
    }
    const rendered = sources.flatMap((path) => {
      if (path === "/healthy-restaurants" || path === "/healthy-restaurants/whole-foods") {
        return selectPilotListings(listings, { path, citywide: true, powerPage: true })
      }
      if (path === "/healthy-restaurants/grade-a") {
        return selectPilotListings(listings, { path, citywide: true })
      }
      const diet = path.match(/^\/healthy-restaurants\/([^/]+)$/)
      if (diet) {
        return selectPilotListings(listings, { path, dietTag: diet[1] })
      }
      const neighborhood = path.match(/^\/nyc\/([^/]+)\/([^/]+)\/healthy-restaurants$/)
      if (neighborhood) {
        return selectPilotListings(listings, {
          path,
          borough: listingRow.borough,
          neighborhood: listingRow.neighborhood,
        })
      }
      const gradeABorough = path.match(/^\/nyc\/([^/]+)\/grade-a-restaurants$/)
      if (gradeABorough) {
        return selectPilotListings(listings, { path, borough: listingRow.borough })
      }
      const borough = path.match(/^\/nyc\/([^/]+)\/healthy-restaurants$/)
      if (borough) {
        return selectPilotListings(listings, { path, borough: listingRow.borough })
      }
      return []
    })
    assert.ok(
      rendered.some((row) => row.slug === listingRow.slug),
      `${listingRow.slug} is not selected by any planned hub`
    )
    console.log(`${listingRow.slug},${listingRow.borough},${listingRow.neighborhood},${sources.join(" | ")}`)
  }

  const covered = [...coverage.keys()].filter((slug) => (coverage.get(slug) ?? []).length > 0)
  assert.equal(covered.length, 69, `hub coverage is ${covered.length}/69`)

  const manhattanSources = coverage.get("spicy-moon-west-village") ?? []
  assert.equal(manhattanSources.includes("/nyc/manhattan/healthy-restaurants"), false)
  assert.ok(manhattanSources.includes("/nyc/manhattan/greenwich-village/healthy-restaurants") || built.size === 0)
  assert.ok(manhattanSources.includes("/healthy-restaurants/whole-foods"))
  assert.ok(manhattanSources.includes("/healthy-restaurants"))

  const queensSources = coverage.get("punjabi-dhaba-original-2006") ?? []
  assert.ok(queensSources.includes("/nyc/queens/healthy-restaurants"))
  assert.ok(queensSources.includes("/nyc/queens/grade-a-restaurants"))

  const wholeFoods = selectPilotListings(listings, {
    path: "/healthy-restaurants/whole-foods",
    dietTag: "whole-foods",
    powerPage: true,
  })
  assert.equal(wholeFoods.length, 69)
  assert.equal(wholeFoods[0]?.borough, "Queens")

  if (live) {
    const notA = live.filter((row) => row.inspection_grade !== "A")
    assert.equal(notA.length, 0, "every live unindexed listing still stores Grade A")
  }

  for (const file of NEW_FILES) {
    const source = read(file)
    assert.equal(source.includes(EM), false, `${file} contains an em dash`)
    assert.equal(source.includes(EN), false, `${file} contains an en dash`)
  }
  for (const file of EDITED_FILES) {
    const source = read(file)
    const added = source
      .split("\n")
      .filter((line) =>
        line.includes("PilotGradeALinks") ||
        line.includes("pilotLinksAllowedOnPath") ||
        line.includes("pilot-grade-a-links") ||
        line.includes("pilot-internal-links") ||
        line.includes("Grade A restaurants in NYC")
      )
    for (const line of added) {
      assert.equal(line.includes(EM), false, `${file} added line contains an em dash`)
      assert.equal(line.includes(EN), false, `${file} added line contains an en dash`)
    }
  }

  const twoLink = [...coverage.values()].filter((paths) => paths.length >= 2).length
  console.log(`unindexed pilot internal link coverage: ${covered.length}/69`)
  console.log(`unindexed listings with 2+ non-frozen hub sources: ${twoLink}/69`)
  console.log("pilot internal link tests passed")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
