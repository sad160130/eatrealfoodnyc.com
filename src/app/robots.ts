import type { MetadataRoute } from "next"
import manifest from "../../data/sitemap-batches.json"
import { publishedBatchSitemapPaths, type BatchSitemapManifest } from "@/lib/batch-sitemap"

const DISALLOW = ["/search", "/near-me", "/compare", "/saved", "/api/"]

/** AI crawlers named explicitly so robots.txt allows them on public pages. */
const AI_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "OAI-SearchBot",
  "Bingbot",
] as const

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOW,
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: DISALLOW,
      })),
    ],
    sitemap: [`${siteUrl}/sitemap.xml`, ...publishedBatchSitemapPaths(manifest as BatchSitemapManifest).map((path) => `${siteUrl}${path}`)],
  }
}
