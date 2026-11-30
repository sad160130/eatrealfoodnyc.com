/**
 * Idempotent one-off listing for The Heavy Plate at Wonder's Midtown East kitchen.
 * Does not run ingest or weekly-publish. Does not rewrite any other slug.
 *
 *   npx tsx src/scripts/publish-the-heavy-plate.ts
 */
import path from "path"
import dotenv from "dotenv"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. The listing row was not written.")
  process.exit(1)
}

import { HEAVY_PLATE, heavyPlateAbout } from "../lib/host-kitchen"
import { HEAVY_PLATE_PHOTOS } from "../lib/heavy-plate-photos"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { prisma } = require("../lib/db") as { prisma: import("@prisma/client").PrismaClient }

const SLUG = HEAVY_PLATE.slug

async function main() {
  const slugRow = await prisma.restaurant.findUnique({
    where: { slug: SLUG },
    select: { id: true, name: true, slug: true, is_published: true },
  })
  if (slugRow && slugRow.name !== HEAVY_PLATE.name) {
    throw new Error(`slug ${SLUG} already belongs to ${slugRow.name}; refusing to overwrite it`)
  }

  const nearby = await prisma.restaurant.findMany({
    where: {
      NOT: { slug: SLUG },
      OR: [
        { name: { contains: "heavy plate", mode: "insensitive" } },
        { address: { contains: "800 Third", mode: "insensitive" } },
        { address: { contains: "800 3", mode: "insensitive" } },
        { inspection_camis: HEAVY_PLATE.inspection_camis },
      ],
    },
    select: { id: true, name: true, slug: true, address: true, is_published: true, inspection_camis: true },
  })
  const otherHeavyPlate = nearby.filter((row) => /heavy plate/i.test(row.name))
  if (otherHeavyPlate.length > 0) {
    throw new Error(
      `another Heavy Plate row exists (${otherHeavyPlate.map((row) => row.slug).join(", ")}); refusing to insert a second one`
    )
  }
  const wonderAtKitchen = nearby.filter(
    (row) => /wonder/i.test(row.name) && /800\s+(third|3)/i.test(row.address) && /10022/.test(row.address)
  )
  if (wonderAtKitchen.length > 0) {
    console.log(
      `Leaving existing Wonder Midtown East row untouched: ${wonderAtKitchen.map((row) => `${row.slug} published=${row.is_published}`).join(", ")}`
    )
  }

  const prior = await prisma.restaurant.aggregate({
    where: { is_published: true, NOT: { slug: SLUG } },
    _max: { updated_at: true },
  })

  const description = heavyPlateAbout()
  const data = {
    name: HEAVY_PLATE.name,
    address: HEAVY_PLATE.address,
    street: HEAVY_PLATE.street,
    city: HEAVY_PLATE.city,
    state: HEAVY_PLATE.state,
    borough: HEAVY_PLATE.borough,
    neighborhood: HEAVY_PLATE.neighborhood,
    latitude: HEAVY_PLATE.latitude,
    longitude: HEAVY_PLATE.longitude,
    website: HEAVY_PLATE.website,
    company_instagram: HEAVY_PLATE.instagram,
    email: HEAVY_PLATE.email,
    inspection_grade: HEAVY_PLATE.inspection_grade,
    inspection_score: HEAVY_PLATE.inspection_score,
    inspection_date: HEAVY_PLATE.inspection_date,
    inspection_camis: HEAVY_PLATE.inspection_camis,
    inspection_permit_dba: HEAVY_PLATE.inspection_permit_dba,
    inspection_attribution: HEAVY_PLATE.inspection_attribution,
    description,
    is_published: true,
    business_status: HEAVY_PLATE.business_status,
    partner_status: null,
    is_hidden_gem: false,
    isVerified: false,
    rating: null,
    reviews: 0,
    phone: null,
    photo: HEAVY_PLATE_PHOTOS.hero.src,
    street_view: null,
    working_hours: null,
    dietary_tags: null,
    type: null,
    price_range: null,
  }

  const row = slugRow
    ? await prisma.restaurant.update({ where: { slug: SLUG }, data, select: { id: true, slug: true } })
    : await prisma.restaurant.create({ data: { slug: SLUG, ...data }, select: { id: true, slug: true } })

  if (prior._max.updated_at) {
    await prisma.$executeRaw`
      UPDATE restaurants
      SET updated_at = ${prior._max.updated_at}
      WHERE slug = ${SLUG}
    `
  }

  const saved = await prisma.restaurant.findUnique({
    where: { slug: SLUG },
    select: {
      id: true,
      slug: true,
      is_published: true,
      partner_status: true,
      inspection_grade: true,
      inspection_score: true,
      inspection_date: true,
      inspection_camis: true,
      inspection_attribution: true,
      phone: true,
      photo: true,
      type: true,
      dietary_tags: true,
      rating: true,
    },
  })
  console.log(
    JSON.stringify({
      id: row.id,
      slug: saved?.slug,
      is_published: saved?.is_published,
      partner_status: saved?.partner_status,
      inspection_grade: saved?.inspection_grade,
      inspection_score: saved?.inspection_score,
      inspection_date: saved?.inspection_date,
      inspection_camis: saved?.inspection_camis,
      inspection_attribution: saved?.inspection_attribution,
      phone: saved?.phone,
      photo: saved?.photo,
      type: saved?.type,
      dietary_tags: saved?.dietary_tags,
      rating: saved?.rating,
    })
  )
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "publish failed")
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
