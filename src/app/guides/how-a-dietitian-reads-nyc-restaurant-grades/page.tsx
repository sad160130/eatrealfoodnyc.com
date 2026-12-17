import { guideAuthors } from "@/lib/founders"
import type { Metadata } from "next"
import { guideContentDate } from "@/lib/content-date"
import type { ReactNode } from "react"
import Link from "next/link"
import FAQSchema from "@/components/faq-schema"
import FAQItem from "@/components/faq-item"
import { getGuideBySlug } from "@/config/guides"
import GuideLayout from "@/components/guide-layout"
import GuideHero from "@/components/guide-hero"
import GuideTOC from "@/components/guide-toc"
import GuideCTA from "@/components/guide-cta"
import AboutThisData from "@/components/about-this-data"
import DataCallout from "@/components/data-callout"
import ContextualLinks from "@/components/contextual-links"
import { pageMeta } from "@/lib/page-meta"
import { DIETITIAN_GRADES_GUIDE_DESCRIPTION, dietitianGradesGuideTitle } from "@/lib/seo-titles"
import {
  DIETITIAN_GUIDE_DATE,
  DIETITIAN_GUIDE_FAQS,
  DIETITIAN_GUIDE_LEDE,
  DIETITIAN_GUIDE_SLUG,
  LISA_ATTR_FULL,
  LISA_ATTR_SHORT,
  LISA_QUOTE_GRADE,
  LISA_QUOTE_ORDER,
  LISA_QUOTE_TAGS,
  NYNG_BOOK,
  NYNG_CONTACT,
  NYNG_HOME,
} from "@/content/dietitian-grades-guide"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug(DIETITIAN_GUIDE_SLUG)!
const DOHMH_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"

const linkClass = "font-semibold text-jade hover:text-forest"

export const metadata: Metadata = {
  ...pageMeta({
    path: `/guides/${DIETITIAN_GUIDE_SLUG}`,
    title: dietitianGradesGuideTitle(),
    description: DIETITIAN_GRADES_GUIDE_DESCRIPTION,
    type: "article",
    brand: false,
  }),
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" as const },
  },
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
      {children}
    </a>
  )
}

function PullQuote({ quote, attribution }: { quote: string; attribution: string }) {
  return (
    <blockquote
      className="my-8 border-l-4 py-1 pl-6"
      style={{ borderLeftColor: "var(--color-jade)" }}
    >
      <p
        className="text-xl leading-relaxed"
        style={{
          fontFamily: "var(--font-display)",
          fontStyle: "italic",
          color: "var(--color-forest)",
        }}
      >
        &quot;{quote}&quot;
      </p>
      <footer
        className="mt-3 text-sm not-italic"
        style={{ color: "var(--color-muted)", fontFamily: "var(--font-body)" }}
      >
         {attribution}
      </footer>
    </blockquote>
  )
}

function ListingLink({ href }: { href: string }) {
  return (
    <Link href={href} className={linkClass}>
      Listing
    </Link>
  )
}

const lisaPerson = {
  "@type": "Person",
  name: "Lisa Moskovitz, RD, CDN",
  jobTitle: "CEO and Founder",
  worksFor: {
    "@type": "Organization",
    name: "The NY Nutrition Group",
    url: NYNG_HOME,
  },
}

const nyNutritionGroup = {
  "@type": "Organization",
  name: "The NY Nutrition Group",
  url: NYNG_HOME,
}

export default function DietitianGradesGuide() {
  return (
    <GuideLayout guide={guide}>
      <FAQSchema faqs={[...DIETITIAN_GUIDE_FAQS]} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: guide.title,
            description: guide.description,
            author: guideAuthors(),
            contributor: [lisaPerson],
            mentions: [lisaPerson, nyNutritionGroup],
            publisher: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
            datePublished: DIETITIAN_GUIDE_DATE,
            dateModified: guideContentDate(guide),
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `${siteUrl}/guides/${DIETITIAN_GUIDE_SLUG}`,
            },
          }),
        }}
      />

      <GuideHero
        guide={guide}
        subtitle={DIETITIAN_GUIDE_LEDE}
        note="The most recent inspection date in that file is November 28, 2026. A grade stands until the next inspection."
        stats={[
          { stat: "0 to 13", label: "Points for a Grade A" },
          { stat: "6", label: "Grade A stops in this guide" },
          { stat: "Nov 28", label: "Newest date in the city file" },
          { stat: "Dec 1", label: "Listings checked in 2026" },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <p className="mb-4 text-lg leading-relaxed text-gray-700">
          This guide walks through both, with insights from Lisa Moskovitz, RD, CDN, CEO and Founder of{" "}
          <ExternalLink href={NYNG_HOME}>The NY Nutrition Group</ExternalLink> and author of{" "}
          <ExternalLink href={NYNG_BOOK}>
            <em>The Core 3 Healthy Eating Plan</em>
          </ExternalLink>
          .
        </p>
        <p className="mb-10 text-lg leading-relaxed text-gray-700">
          It also highlights six Grade A restaurants near The NY Nutrition Group&apos;s Manhattan offices that, on{" "}
          <Link href="/" className={linkClass}>
            Eat Real Food NYC
          </Link>
          , are tagged or described in ways that fit plant-based, high-protein, or gluten-free goals.
        </p>

        <GuideTOC
          items={[
            { href: "#letter-in-the-window", label: "What the letter in the window actually means" },
            { href: "#menu-tags", label: "What menu tags can, and cannot, tell you" },
            { href: "#six-grade-a-stops", label: "Six Grade A stops near the Manhattan offices" },
            { href: "#ordering-well", label: "One rule for ordering well near the office" },
            { href: "#faq", label: "Frequently asked questions" },
          ]}
        />

        <section id="letter-in-the-window" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            What the letter in the window actually means
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            New York City restaurant grades come from the Department of Health and Mental Hygiene. Inspectors add points for sanitary violations. A lower score is better:
          </p>
          <ul className="mb-6 list-disc space-y-2 pl-6 text-lg leading-relaxed text-gray-700">
            <li>0 to 13 points is a Grade A</li>
            <li>14 to 27 points is a Grade B</li>
            <li>28 or more points is a Grade C</li>
          </ul>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            One caveat matters in practice: an initial inspection that scores 14 or more is not graded right away. The restaurant posts a grade-pending card until a re-inspection, when a B or C (or an A, if the kitchen has cleaned up), goes in the window. A busy place can look ungraded even after inspectors have already visited.
          </p>
          <p className="text-lg leading-relaxed text-gray-700">
            A grade is a record of food safety on the day of the inspection. It is not a nutrition rating, a taste score, or a verdict on how &quot;healthy&quot; the menu is.
          </p>
          <PullQuote quote={LISA_QUOTE_GRADE} attribution={LISA_ATTR_FULL} />
        </section>

        <DataCallout
          heading="NYC grade cutoffs"
          intro="Inspectors add points for sanitary violations. A lower score is better."
          dataPoints={[
            { stat: "0 to 13", label: "Grade A", source: "0 to 13 points" },
            { stat: "14 to 27", label: "Grade B", source: "14 to 27 points" },
            { stat: "28+", label: "Grade C", source: "28 or more points" },
            { stat: "6", label: "Grade A stops in this guide", source: "Checked December 1, 2026" },
          ]}
          sourceNote="New York City Department of Health and Mental Hygiene Restaurant Inspection Results, via NYC Open Data, dataset 43nn-pn8j. The official file used for this article was checked on December 1, 2026, and runs through November 28, 2026."
          variant="forest"
        />

        <section id="menu-tags" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            What menu tags can, and cannot, tell you
          </h2>
          <p className="text-lg leading-relaxed text-gray-700">
            Dietary tags on a menu, and the tags on Eat Real Food NYC, are a different tool. They can help you find a vegan kitchen, a dedicated gluten-free restaurant, or a counter where you can build a bowl with a choice of proteins. They do not replace reading the actual dish, and they are not a substitute for the city&apos;s grade.
          </p>
          <PullQuote quote={LISA_QUOTE_TAGS} attribution={LISA_ATTR_SHORT} />
        </section>

        <section id="six-grade-a-stops" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Six Grade A stops near The NY Nutrition Group&apos;s Manhattan offices
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            The NY Nutrition Group lists four offices on its{" "}
            <ExternalLink href={NYNG_CONTACT}>contact page</ExternalLink>, including one in Montclair, New Jersey. These six restaurants are a short walk from one of the three Manhattan offices: 136 Madison Avenue, 6th floor (10016); 277 Park Avenue (10172); and 57 West 57th Street (10019).
          </p>
          <p className="mb-8 text-lg leading-relaxed text-gray-700">
            Each is a published Grade A listing on Eat Real Food NYC. The date and score come from those live listings on December 1, 2026, and were checked the same day against the city&apos;s official restaurant inspection file on{" "}
            <a href={DOHMH_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
              NYC Open Data
            </a>{" "}
            (dataset 43nn-pn8j). The most recent inspection date in that file is November 28, 2026. A grade stands until the next inspection.
          </p>

          <div className="space-y-6 text-lg leading-relaxed text-gray-700">
            <p>
              <strong className="text-forest">Om Juice Bar</strong>, 62 Madison Avenue, a few blocks from the Madison Avenue office. Tagged whole-foods and low-calorie; described as a compact juice bar with organic, cold-pressed juices, smoothies, and plant-based bites. Latest inspection: Grade A, score 8, December 2, 2025.{" "}
              <ListingLink href="/restaurants/om-juice-bar" />.
            </p>
            <p>
              <strong className="text-forest">Avo</strong>, 120 West 56th Street, around the corner from the West 57th Street office. Listed as a vegan restaurant, tagged dairy-free, vegan, and vegetarian, with plant-based dishes made from vegetables, legumes, and whole grains. Latest inspection: Grade A, score 11, June 30, 2025.{" "}
              <ListingLink href="/restaurants/avo-midtown-mn" />.
            </p>
            <p>
              <strong className="text-forest">Ammos Estiatorio</strong>, 52 Vanderbilt Avenue, a short walk from the Park Avenue office. A Greek restaurant whose listing highlights Greek seafood and also carries a vegetarian tag. Latest inspection: Grade A, score 12, December 16, 2025.{" "}
              <ListingLink href="/restaurants/ammos-estiatorio" />.
            </p>
            <p>
              <strong className="text-forest">Vegan On The Fly</strong>, 24 West 45th Street, also near the Park Avenue office. Tagged dairy-free, vegan, vegetarian, and whole-foods, and described as a counter-serve restaurant with plant-based takes on burgers and gyros. Latest inspection: Grade A, score 10, January 21, 2026.{" "}
              <ListingLink href="/restaurants/vegan-on-the-fly" />.
            </p>
            <p>
              <strong className="text-forest">INDAY</strong>, 1133 Broadway in the Flatiron District, a short walk south of the Madison Avenue office. Listed as an Indian restaurant with a vegetarian tag, and as a counter-serve spot for seasonal and build-your-own bowls with a choice of proteins. Latest inspection: Grade A, score 9, February 6, 2026.{" "}
              <ListingLink href="/restaurants/inday-flatiron" />.
            </p>
            <p>
              <strong className="text-forest">Friedman&apos;s</strong>, 138 West 31st Street, a short walk west of the Madison Avenue office. The listing calls it Flatiron&apos;s all-gluten-free restaurant, with a whole-foods tag, for seasonal, locally sourced comfort food. Latest inspection: Grade A, score 13, February 5, 2026: the highest score that still qualifies as an A.{" "}
              <ListingLink href="/restaurants/friedmans-flatiron" />.
            </p>
          </div>

          <p className="mt-8 text-lg leading-relaxed text-gray-700">
            This is not a ranked list or a complete inventory. It is a small selection of places whose listings already point toward a common dietary goal, and whose Grade A still matches the city&apos;s current file.
          </p>
        </section>

        <section id="ordering-well" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            One rule for ordering well near the office
          </h2>
          <PullQuote quote={LISA_QUOTE_ORDER} attribution={LISA_ATTR_SHORT} />
          <p className="text-lg leading-relaxed text-gray-700">
            The same official NYC Open Data file powers the restaurant pages and guides at{" "}
            <Link href="/" className={linkClass}>
              Eat Real Food NYC
            </Link>
            . A grade can change at the next visit, so check the latest score and date before you go.
          </p>
        </section>

        <section className="mb-12 border-t pt-8" style={{ borderTopColor: "var(--hairline)" }}>
          <p className="mb-4 text-base leading-relaxed text-gray-700">
            <strong className="text-forest">Sources:</strong> New York City Department of Health and Mental Hygiene Restaurant Inspection Results, via NYC Open Data,{" "}
            <a href={DOHMH_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
              dataset 43nn-pn8j
            </a>
            . The official file used for this article was checked on December 1, 2026, and runs through November 28, 2026. Dates, scores, and grades are each restaurant&apos;s latest scored cycle or pre-permit operational inspection in that file, matching the live listing the same day.
          </p>
          <p className="text-base leading-relaxed text-gray-700">
            <strong className="text-forest">Credit:</strong> Lisa Moskovitz, RD, CDN, CEO, Founder of{" "}
            <ExternalLink href={NYNG_HOME}>The NY Nutrition Group</ExternalLink> and author of{" "}
            <ExternalLink href={NYNG_BOOK}>
              <em>The Core 3 Healthy Eating Plan</em>
            </ExternalLink>
            .
          </p>
        </section>

        <ContextualLinks
          className="mb-16"
          intro="The letter and the tags meet on these pages:"
          links={[
            ["NYC restaurant grades explained", "/guides/nyc-health-grades-explained"],
            ["vegan restaurants in NYC", "/healthy-restaurants/vegan"],
            ["gluten-free restaurants in NYC", "/healthy-restaurants/gluten-free"],
            ["healthy restaurants in Manhattan", "/nyc/manhattan/healthy-restaurants"],
            ["how to choose a clean-eating restaurant in Manhattan", "/guides/how-to-choose-clean-eating-restaurants-manhattan"],
          ]}
        />

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Frequently asked questions
          </h2>
          <div className="space-y-0 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {DIETITIAN_GUIDE_FAQS.map((faq, i) => (
              <FAQItem
                key={faq.question}
                question={faq.question}
                answer={faq.answer}
                isLast={i === DIETITIAN_GUIDE_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <GuideCTA
          heading="Check the grade before you go"
          body="A grade can change at the next visit. Each published listing shows the latest matched NYC Department of Health and Mental Hygiene score and date."
          primaryLabel="Healthy restaurants in Manhattan"
          primaryHref="/nyc/manhattan/healthy-restaurants"
          secondaryLabel="NYC restaurant grades explained"
          secondaryHref="/guides/nyc-health-grades-explained"
        />
      </div>
      <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
