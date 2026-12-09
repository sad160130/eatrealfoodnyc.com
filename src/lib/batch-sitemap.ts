/**
 * One child sitemap per future publish batch.
 * lastmod is the date on the entry. This module never reads the clock.
 * An empty batch is not listed from robots.txt and its route returns 404,
 * so nothing is submitted until a batch actually has published URLs.
 */
export interface BatchSitemapEntry {
  path: string
  lastmod: string
}

export interface BatchSitemapFile {
  date: string
  urls: BatchSitemapEntry[]
}

export interface BatchSitemapManifest {
  note?: string
  batches: BatchSitemapFile[]
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const LISTING = /^\/restaurants\/[a-z0-9][a-z0-9-]*$/

export function batchSitemapPath(date: string): string {
  if (!DAY.test(date)) throw new Error(`batch date must be YYYY-MM-DD, got ${date}`)
  return `/sitemap-batch-${date}.xml`
}

export function batchDateFromXmlPath(path: string): string | null {
  const match = path.match(/^\/sitemap-batch-(\d{4}-\d{2}-\d{2})\.xml$/)
  return match?.[1] ?? null
}

export function assertBatchEntries(entries: BatchSitemapEntry[]) {
  for (const entry of entries) {
    if (!DAY.test(entry.lastmod)) {
      throw new Error(`lastmod must be YYYY-MM-DD, got ${entry.lastmod}`)
    }
    if (!LISTING.test(entry.path)) {
      throw new Error(`batch sitemap paths are restaurant listings, got ${entry.path}`)
    }
  }
}

export function batchSitemapXml(siteUrl: string, entries: BatchSitemapEntry[]): string {
  assertBatchEntries(entries)
  const base = siteUrl.replace(/\/$/, "")
  const body = entries
    .map((entry) => `  <url><loc>${base}${entry.path}</loc><lastmod>${entry.lastmod}</lastmod></url>`)
    .join("\n")
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

/** Batches with at least one URL. Empty plans stay out of robots.txt. */
export function publishedBatchSitemapPaths(manifest: BatchSitemapManifest): string[] {
  return manifest.batches
    .filter((batch) => DAY.test(batch.date) && batch.urls.length > 0)
    .map((batch) => batchSitemapPath(batch.date))
}
