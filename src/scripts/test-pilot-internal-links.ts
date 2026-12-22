import { config } from "dotenv"
config({ path: ".env.local" })
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import {
  PILOT_BATCH_SLUGS,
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
import { boroughToSlug, neighborhoodToSlug, parseDietaryTags } from "../lib/utils"
import { DIET_CONFIG } from "../config/dietary-tags"
import batch from "../../data/published-batch-2026-12-22.json"
import tiers from "../../data/tiers-2026-12-08.json"

const EM = "\u2014"
const EN = "\u2013"

const NEW_FILES = [
  "../lib/pilot-internal-links.ts",
  "../components/pilot-grade-a-links.tsx",
  "./test-pilot-internal-links.ts",
]

const EDITED_FILES = [
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
  "../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx",
  "../app/healthy-restaurants/[diet-type]/page.tsx",
  "../components/grade-a-hub.tsx",
]

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

assert.equal(batch.slugs.length, 150)
assert.equal(PILOT_BATCH_SLUGS.length, 150)
assert.deepEqual([...PILOT_BATCH_SLUGS], batch.slugs)

for (const path of CTR_TEST_PATHS) {
  assert.equal(pilotLinksAllowedOnPath(path), false, `${path} stays frozen`)
}
assert.equal(pilotLinksAllowedOnPath("/nyc/manhattan/healthy-restaurants"), false)
assert.equal(pilotLinksAllowedOnPath("/nyc/brooklyn/healthy-restaurants"), true)
assert.equal(pilotLinksAllowedOnPath("/nyc/manhattan/east-village/healthy-restaurants"), true)
assert.equal(pilotLinksAllowedOnPath("/healthy-restaurants/vegan"), true)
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

const neighborhoodPage = read("../app/nyc/[borough]/[neighborhood]/healthy-restaurants/page.tsx")
assert.match(neighborhoodPage, /PilotGradeALinks/)

const dietPage = read("../app/healthy-restaurants/[diet-type]/page.tsx")
assert.match(dietPage, /PilotGradeALinks/)

const gradeAHub = read("../components/grade-a-hub.tsx")
assert.match(gradeAHub, /PilotGradeALinks/)

const sample: PilotListing = {
  slug: "spicy-moon-west-village",
  name: "Spicy Moon West Village",
  borough: "Manhattan",
  neighborhood: "Greenwich Village",
  dietary_tags: "vegan",
  inspection_grade: "A",
  inspection_score: 7,
}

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
assert.equal(pilotHubHeading({ path: "/healthy-restaurants/grade-a", citywide: true }), "Newly added Grade A restaurants")
assert.match(pilotHubIntro({ path: "/nyc/brooklyn/healthy-restaurants", borough: "Brooklyn" }, 2), /22 December 2026/)
assert.equal(pilotHubIntro({ path: "/x", citywide: true }, 1).includes(EM), false)
assert.equal(pilotHubIntro({ path: "/x", citywide: true }, 1).includes(EN), false)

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
  const rows = await prisma.restaurant.findMany({
    where: {
      slug: { in: [...PILOT_BATCH_SLUGS] },
      is_published: true,
      business_status: "OPERATIONAL",
    },
    select: {
      slug: true,
      name: true,
      borough: true,
      neighborhood: true,
      dietary_tags: true,
      inspection_grade: true,
      inspection_score: true,
    },
  })
  return rows
}

async function loadBuiltHubs(): Promise<Set<string> | null> {
  if (!process.env.DATABASE_URL) return null
  const { getBuiltNeighborhoodHubs } = await import("../lib/neighborhood-hubs")
  return getBuiltNeighborhoodHubs()
}

function fallbackListings(): PilotListing[] {
  return batch.slugs.map((slug) => {
    const row = tierRows.get(slug)
    assert.ok(row, `tier row missing for ${slug}`)
    return {
      slug,
      name: row.name,
      borough: row.borough,
      neighborhood: row.neighborhood,
      dietary_tags: null,
      inspection_grade: "A",
      inspection_score: null,
    }
  })
}

async function main() {
  const live = await loadLiveRows()
  const listings = live ?? fallbackListings()
  assert.equal(listings.length, 150, "all 150 pilot slugs resolve to listings")

  const built = (await loadBuiltHubs()) ?? new Set(
    listings
      .filter((row) => row.borough && row.neighborhood)
      .map((row) => `${boroughToSlug(row.borough!)}/${neighborhoodToSlug(row.neighborhood!)}`)
  )

  const coverage = new Map<string, string[]>()
  for (const listing of listings) {
    const sources = plannedPilotSourcePaths(listing, built)
    coverage.set(listing.slug, sources)
    assert.ok(sources.length >= 1, `${listing.slug} has no non-frozen hub source`)
    for (const path of sources) {
      assert.equal(pilotLinksAllowedOnPath(path), true, `${path} is a frozen source`)
      assert.equal(CTR_TEST_PATHS.includes(path as (typeof CTR_TEST_PATHS)[number]), false)
    }
    const rendered = sources.flatMap((path) => {
      if (path === "/healthy-restaurants/grade-a") {
        return selectPilotListings(listings, { path, citywide: true })
      }
      const diet = path.match(/^\/healthy-restaurants\/([^/]+)$/)
      if (diet && DIET_CONFIG[diet[1]]) {
        return selectPilotListings(listings, { path, dietTag: diet[1] })
      }
      const neighborhood = path.match(/^\/nyc\/([^/]+)\/([^/]+)\/healthy-restaurants$/)
      if (neighborhood) {
        const row = listings.find((item) => item.slug === listing.slug)
        return selectPilotListings(listings, {
          path,
          borough: row?.borough,
          neighborhood: row?.neighborhood,
        })
      }
      const borough = path.match(/^\/nyc\/([^/]+)\/healthy-restaurants$/)
      if (borough) {
        return selectPilotListings(listings, { path, borough: listing.borough })
      }
      if (path === "/nyc/manhattan/grade-a-restaurants") {
        return selectPilotListings(listings, { path, borough: "Manhattan" })
      }
      return []
    })
    assert.ok(
      rendered.some((row) => row.slug === listing.slug),
      `${listing.slug} is not selected by any planned hub`
    )
  }

  const covered = [...coverage.keys()].filter((slug) => (coverage.get(slug) ?? []).length > 0)
  assert.equal(covered.length, 150, `hub coverage is ${covered.length}/150`)

  const manhattanSources = coverage.get("spicy-moon-west-village") ?? []
  assert.equal(manhattanSources.includes("/nyc/manhattan/healthy-restaurants"), false)
  assert.ok(manhattanSources.includes("/nyc/manhattan/greenwich-village/healthy-restaurants"))

  if (live) {
    const untagged = live.filter((row) => parseDietaryTags(row.dietary_tags).length === 0)
    assert.equal(untagged.length, 0, "every live pilot listing carries a dietary tag")
    const canarsie = live.find((row) => row.slug === "eko-restaurant")
    assert.ok(canarsie)
    const canarsieSources = plannedPilotSourcePaths(canarsie, built)
    assert.ok(canarsieSources.includes("/nyc/brooklyn/healthy-restaurants"))
    assert.ok(canarsieSources.includes("/healthy-restaurants/whole-foods"))
    assert.equal(
      canarsieSources.includes("/nyc/brooklyn/canarsie/healthy-restaurants"),
      built.has("brooklyn/canarsie")
    )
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
      .filter((line) => line.includes("PilotGradeALinks") || line.includes("pilotLinksAllowedOnPath") || line.includes("pilot-grade-a-links") || line.includes("pilot-internal-links"))
    for (const line of added) {
      assert.equal(line.includes(EM), false, `${file} added line contains an em dash`)
      assert.equal(line.includes(EN), false, `${file} added line contains an en dash`)
    }
  }

  const twoLink = [...coverage.values()].filter((paths) => paths.length >= 2).length
  console.log(`pilot internal link coverage: ${covered.length}/150`)
  console.log(`pilot listings with 2+ non-frozen hub sources: ${twoLink}/150`)
  console.log("pilot internal link tests passed")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
