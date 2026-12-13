import Link from "next/link"
import { unstable_cache } from "next/cache"
import { newsletterPreviewText } from "@/lib/newsletter-signup"
import { loadNewsletterArchive, loadNewsletterIssue } from "@/lib/newsletter-weekly"

type PreviewRestaurant = {
  slug: string
  name: string
  neighborhood: string | null
  borough: string | null
}

type PreviewIssue = {
  date: string
  label: string
  neighborhood: string | null
  borough: string | null
  count: number | null
  restaurants: PreviewRestaurant[]
}

async function loadLatestPreview(): Promise<PreviewIssue | null> {
  const archive = await loadNewsletterArchive()
  const latest = archive[0]
  if (!latest) return null
  const issue = await loadNewsletterIssue(latest.date)
  if (!issue) return null
  const pick = issue.neighborhoodPick
  return {
    date: issue.issueDate,
    label: issue.issueDateLabel,
    neighborhood: pick?.neighborhood ?? null,
    borough: pick?.borough ?? null,
    count: pick?.count ?? null,
    restaurants: issue.gradeA.slice(0, 5).map((item) => ({
      slug: item.slug,
      name: item.name,
      neighborhood: item.neighborhood,
      borough: item.borough,
    })),
  }
}

const loadCachedPreview = unstable_cache(loadLatestPreview, ["newsletter-sample-preview"], { revalidate: 3600 })

function place(neighborhood: string | null, borough: string | null): string | null {
  const safeNeighborhood = neighborhood ? newsletterPreviewText(neighborhood) : ""
  const safeBorough = borough ? newsletterPreviewText(borough) : ""
  if (safeNeighborhood && safeBorough) return `${safeNeighborhood}, ${safeBorough}`
  return safeNeighborhood || safeBorough || null
}

/** Latest published archive issue. Renders nothing when the load fails or there is no issue. */
export default async function NewsletterSamplePreview() {
  if (!process.env.DATABASE_URL?.trim()) return null
  let issue: PreviewIssue | null = null
  try {
    issue = await loadCachedPreview()
  } catch {
    console.error(JSON.stringify({ event: "newsletter_preview_failed" }))
    return null
  }
  if (!issue) return null

  const label = newsletterPreviewText(issue.label)
  const pickPlace = place(issue.neighborhood, issue.borough)
  const countLabel =
    issue.count == null ? null : issue.count === 1 ? "1 new Grade A listing" : `${issue.count} new Grade A listings`

  return (
    <aside aria-label="Sample issue" className="w-full max-w-xl border border-hairline p-5 lg:min-w-0 lg:flex-1">
      <p className="eyebrow">Sample issue</p>
      <p className="mt-2 text-lg font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
        {label}
      </p>
      {pickPlace ? (
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
          {countLabel ? `Neighborhood pick: ${pickPlace}. ${countLabel}.` : `Neighborhood pick: ${pickPlace}.`}
        </p>
      ) : null}
      {issue.restaurants.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {issue.restaurants.map((item) => {
            const where = place(item.neighborhood, item.borough)
            return (
              <li key={item.slug} className="text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
                <span className="font-semibold" style={{ color: "var(--color-forest)" }}>
                  {newsletterPreviewText(item.name)}
                </span>
                {where ? <span style={{ color: "var(--color-muted)" }}>{` · ${where}`}</span> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      <p className="mt-4 text-sm">
        <Link
          href={`/newsletter/issues/${issue.date}`}
          className="underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          See the full issue
        </Link>
      </p>
    </aside>
  )
}
