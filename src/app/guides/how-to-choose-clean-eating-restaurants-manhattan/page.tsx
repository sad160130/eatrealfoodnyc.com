import type { Metadata } from "next"
import { guideContentDate } from "@/lib/content-date"
import Link from "next/link"
import GuideLayout from "@/components/guide-layout"
import GuideTOC from "@/components/guide-toc"
import AboutThisData from "@/components/about-this-data"
import CleanEatingManhattanGuide from "@/components/clean-eating-manhattan-guide"
import { getGuideBySlug } from "@/config/guides"
import { pageMeta } from "@/lib/page-meta"
import { ORGANIZATION_SCHEMA, WEBSITE_SCHEMA } from "@/lib/schema"
import {
  CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION,
  CLEAN_EATING_MANHATTAN_GUIDE_TITLE,
} from "@/lib/seo-titles"

const SLUG = "how-to-choose-clean-eating-restaurants-manhattan"
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const pageUrl = `${siteUrl}/guides/${SLUG}`
const guide = getGuideBySlug(SLUG)!

const H1 = "How to Choose a Clean-Eating Restaurant in Manhattan: Guide + Verified Grade A Reviews (2026)"
const BREADCRUMB = "How to choose a clean-eating restaurant in Manhattan"

const DOHMH_FAQ = "https://www.nyc.gov/assets/doh/downloads/pdf/rii/restaurant-grading-faq.pdf"
const DOHMH_LETTERS = "https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page"
const OPEN_DATA = "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
const COMPTROLLER = "https://comptroller.nyc.gov/wp-content/uploads/documents/MJ14_058A.pdf"

export const metadata: Metadata = {
  ...pageMeta({
    path: `/guides/${SLUG}`,
    title: CLEAN_EATING_MANHATTAN_GUIDE_TITLE,
    description: CLEAN_EATING_MANHATTAN_GUIDE_DESCRIPTION,
    type: "article",
    brand: false,
  }),
  robots: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large",
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
}

export default function CleanEatingManhattanGuidePage() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZATION_SCHEMA,
      WEBSITE_SCHEMA,
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Eat Real Food NYC", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Guides", item: `${siteUrl}/guides` },
          { "@type": "ListItem", position: 3, name: BREADCRUMB, item: pageUrl },
        ],
      },
      {
        "@type": "WebPage",
        "@id": pageUrl,
        url: pageUrl,
        name: H1,
        description: guide.description,
        isPartOf: { "@id": `${siteUrl}/#website` },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
        datePublished: guide.publishedDate,
        dateModified: guideContentDate(guide),
      },
      {
        "@type": "Article",
        "@id": `${pageUrl}#article`,
        headline: H1,
        description: guide.description,
        datePublished: guide.publishedDate,
        dateModified: guideContentDate(guide),
        about: [
          { "@type": "Thing", name: "NYC DOHMH restaurant inspection grades" },
          { "@type": "Thing", name: "clean eating Manhattan" },
        ],
        citation: [DOHMH_FAQ, DOHMH_LETTERS, OPEN_DATA, COMPTROLLER],
        publisher: { "@id": `${siteUrl}/#organization` },
        mainEntityOfPage: { "@id": pageUrl },
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
    ],
  }

  return (
    <GuideLayout guide={guide} breadcrumbName={BREADCRUMB} emitBreadcrumb={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />
      <header className="border-b" style={{ borderBottomColor: "var(--hairline)" }}>
        <div className="mx-auto max-w-4xl px-6 pb-12 pt-8">
          <nav className="eyebrow flex flex-wrap items-center gap-2" style={{ color: "var(--color-muted)" }}>
            <Link href="/" className="transition-colors" style={{ color: "var(--color-forest)" }}>
              Home
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/guides" className="transition-colors" style={{ color: "var(--color-forest)" }}>
              Guides
            </Link>
            <span aria-hidden="true">·</span>
            <span>{guide.shortTitle}</span>
          </nav>
          <p className="eyebrow mt-7">
            {guide.category}
            <span aria-hidden="true" className="mx-2" style={{ color: "var(--color-muted)" }}>·</span>
            <span style={{ color: "var(--color-muted)" }}>{guide.readTime}</span>
          </p>
          <h1 className="display-1 mt-4">{H1}</h1>
          <p className="mt-4 text-sm" style={{ color: "var(--color-muted)" }}>
            Updated December 2, 2026 · Data checked against NYC Open Data 43nn-pn8j (record date December 1, 2026).
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#what-clean-eating-means", label: "What clean eating means in NYC, and why inspection grades matter" },
            { href: "#manhattan-by-the-numbers", label: "Manhattan by the numbers" },
            { href: "#seven-features", label: "Seven features to look for in a clean-eating NYC restaurant" },
            { href: "#grade-comparison", label: "NYC DOHMH grades compared: A vs B vs C vs Grade Pending" },
            { href: "#how-to-choose", label: "How to choose: a five-step framework" },
            { href: "#eight-verified-grade-a-options", label: "Eight verified Grade A options in Manhattan" },
            { href: "#reviews", label: "Reviews" },
            { href: "#decision-table", label: "Decision table: match the restaurant to your goal" },
            { href: "#trade-offs", label: "Real trade-offs" },
            { href: "#next-step", label: "Next step" },
            { href: "#sources", label: "Sources" },
          ]}
        />
        <CleanEatingManhattanGuide />
      </div>
      <AboutThisData variant="guide" lastRefreshed="December 2, 2026" />
    </GuideLayout>
  )
}
