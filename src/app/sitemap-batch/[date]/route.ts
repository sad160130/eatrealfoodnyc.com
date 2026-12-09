import { prisma } from "@/lib/db"
import manifest from "../../../../data/sitemap-batches.json"
import { batchSitemapXml, type BatchSitemapManifest } from "@/lib/batch-sitemap"

export const revalidate = 86400

/**
 * Child sitemap for one publish batch. Empty plans and unpublished slugs
 * 404, so this route does not submit a URL that is not already live.
 * lastmod comes from the manifest, never from the request clock.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ date: string }> }
) {
  const { date } = await context.params
  const plan = (manifest as BatchSitemapManifest).batches.find((batch) => batch.date === date)
  if (!plan || plan.urls.length === 0) {
    return new Response("Not found", { status: 404 })
  }
  const slugs = plan.urls.map((entry) => entry.path.replace(/^\/restaurants\//, ""))
  const live = await prisma.restaurant.findMany({
    where: { slug: { in: slugs }, is_published: true, business_status: "OPERATIONAL" },
    select: { slug: true },
  })
  const liveSlugs = new Set(live.map((row) => row.slug))
  const urls = plan.urls.filter((entry) => liveSlugs.has(entry.path.replace(/^\/restaurants\//, "")))
  if (urls.length === 0) {
    return new Response("Not found", { status: 404 })
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
  return new Response(batchSitemapXml(siteUrl, urls), {
    headers: { "content-type": "application/xml; charset=utf-8" },
  })
}
