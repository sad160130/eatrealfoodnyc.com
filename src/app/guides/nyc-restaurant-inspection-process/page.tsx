import { guideAuthors } from "@/lib/founders"
import type { Metadata } from "next"
import { guideContentDate } from "@/lib/content-date"
import Link from "next/link"
import FAQSchema from "@/components/faq-schema"
import FAQItem from "@/components/faq-item"
import { getCanonicalUrl } from "@/config/seo"
import { getGuideBySlug } from "@/config/guides"
import GuideLayout from "@/components/guide-layout"
import GuideHero from "@/components/guide-hero"
import GuideTOC from "@/components/guide-toc"
import GuideCTA from "@/components/guide-cta"
import AboutThisData from "@/components/about-this-data"
import DataCallout from "@/components/data-callout"
import GuideLinkIndex from "@/components/guide-link-index"
import GuideOwnerOffers from "@/components/guide-owner-offers"
import { getLiveGuideStats } from "@/lib/live-guide-stats"
import { dataAsOfSentence, getSiteStats } from "@/lib/site-stats"
import { NEIGHBORHOOD_INSPECTION_REPORT } from "@/config/data-product"
import { PARTNER_TIERS } from "@/config/partner-tiers"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("nyc-restaurant-inspection-process")!

export const metadata: Metadata = {
  title: guide.metaTitle,
  description: guide.description,
  alternates: { canonical: getCanonicalUrl(`/guides/${guide.slug}`) },
  robots: { index: true, follow: true },
  openGraph: { title: guide.metaTitle, description: guide.description, type: "article", url: `${siteUrl}/guides/${guide.slug}`, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: guide.metaTitle }] },
}

const GRADE_PENDING_FAQ_ANSWER =
  "Grade Pending means the Health Department is still determining the letter grade for the current cycle. Under 24 RCNY section 23-07(c), a reinspection of 14 or more issues two cards when the Department does not close the restaurant. Those cards are the letter grade for that score and a Grade Pending card. The restaurant may post either card until it has a chance to be heard at the OATH Health Tribunal. A first inspection of 14 or more does not itself issue a Grade Pending card. In the DOHMH open dataset, Z means Grade Pending, and P means Grade Pending issued on re-opening after an initial inspection that resulted in a closure."

const GRADE_A_PEST_FAQ_ANSWER =
  "A NYC DOHMH Grade A is 0 to 13 points, so one pest citation of 5 to 8 points can still leave the total inside Grade A. Appendix 23-A scores mice violation 4L at 5, 6, 7, or 8 points for conditions I through IV, and 28 points only at condition V. A critical violation can sit on a Grade A when the inspection total stays at 13 or below. The posted letter is the grade from the latest graded inspection. An initial score of 0 to 13 earns A. An initial score of 14 or more stays ungraded until a reinspection, which can still earn A at 0 to 13 even when the earlier score was higher. An OATH Health Tribunal hearing can dismiss violations or reduce points. The Department then adjusts the grade if the total falls. Check the current letter on the NYC health grade map. Restaurant owners with Grade A can claim the free Grade A badge."

const GUIDE_FAQS = [
  { question: "What Does Grade Pending Mean in NYC?", answer: GRADE_PENDING_FAQ_ANSWER },
  { question: "How does a restaurant with 28 or more points, or a Grade C, get inspected and reinspected?", answer: "The Health Department issues a Grade C on the reinspection when the score is 28 or more. That letter does not come from the first visit of the cycle. If the initial inspection scores 14 or more and the restaurant stays open, the Department does not issue a letter yet. It schedules a reinspection no sooner than 7 days later. On that reinspection, 28 or more points is a Grade C. The Department also issues a Grade Pending card with that Grade C card. The restaurant may post either card until the OATH Health Tribunal hearing. The higher of the initial score and the reinspection score sets the next cycle. When that higher score is 28 or more, the next cycle starts about 3 to 5 months later (90 to 150 days). After a score of 28 or more, the Department may conduct a compliance inspection. That compliance score does not change the letter grade for the cycle." },
  { question: "How often do restaurants get inspected?", answer: "The Health Department inspects every restaurant in New York City on an unannounced schedule at least once a year. How soon the next cycle begins depends on the score. The Department's inspection-cycle overview says an initial score of 0 to 13 points leads to the next initial inspection in about 11 to 13 months. If the initial score is 14 or more, a reinspection is scheduled no sooner than 7 days later. The next cycle then starts about 5 to 7 months later (150 to 210 days) if the higher of the initial or reinspection scores is 14 to 27 points, or about 3 to 5 months later (90 to 150 days) if that higher score is 28 or more. After a Department closure, a new cycle's initial inspection is conducted within 60 to 120 days of authorized reopening. The Department may also inspect sooner when it believes there is an increased risk to public health, including complaints. Do not describe a general \"30 to 45 day\" reinspection rule; that figure is not in these official documents." },
  { question: "Who does health inspections for restaurants?", answer: "In New York City, the Department of Health and Mental Hygiene (DOHMH) conducts the sanitary inspections that produce letter grades. Inspectors check compliance with City and State food safety regulations." },
  { question: "What happens if a business fails a health & safety inspection?", answer: "New York City restaurants are not graded on a simple pass/fail. The inspection score becomes a letter: A is 0 to 13 points; a reinspection of 14 to 27 is a B; a reinspection of 28 or more is a C. If the initial inspection scores 14 or more, no letter is issued yet and a reinspection is scheduled no sooner than 7 days later. The Department may order a restaurant to close to correct a public health hazard that cannot be corrected immediately, or when it is operating without a valid permit. A restaurant can contest the results at the OATH Health Tribunal. After a score of 28 or more, a compliance inspection may be conducted; that score does not change the letter grade for the cycle." },
  { question: "How long does a health inspection take?", answer: "The Health Department does not publish a standard length of time for a sanitary inspection, so this page does not invent one. Inspections are unannounced and may take place any time the restaurant is receiving, preparing, storing, or serving food, or is open to the public. The visit covers food handling, temperatures, personal hygiene, facility and equipment maintenance, and vermin control." },
  { question: "How do I report a restaurant to the health department in New York?", answer: "The Health Department's ABCEats FAQ says you can submit a complaint online through NYC 311 at https://portal.311.nyc.gov/article/?kanumber=KA-01111 (HTTP 200 on 2026-11-29). That form is for suspected food poisoning from a restaurant, a missing, fake, or incorrect letter grade, mice or rats observed in a restaurant, or inadequate food safety practices. Include a description of the problem and the restaurant's name and address. Inspection records are public on ABCEats and in NYC Open Data dataset 43nn-pn8j." },
  {
    question: "Why Can a Grade A Restaurant Still Have Pest or Critical Violations?",
    answer: GRADE_A_PEST_FAQ_ANSWER,
    answerContent: (
      <>
        A NYC DOHMH Grade A is 0 to 13 points, so one pest citation of 5 to 8 points can still leave the total inside Grade A. Appendix 23-A scores mice violation 4L at 5, 6, 7, or 8 points for conditions I through IV, and 28 points only at condition V. A critical violation can sit on a Grade A when the inspection total stays at 13 or below. The posted letter is the grade from the latest graded inspection. An initial score of 0 to 13 earns A. An initial score of 14 or more stays ungraded until a reinspection, which can still earn A at 0 to 13 even when the earlier score was higher. An OATH Health Tribunal hearing can dismiss violations or reduce points. The Department then adjusts the grade if the total falls. Check the current letter on the{" "}
        <Link href="/map" className="font-semibold text-jade hover:text-forest">NYC health grade map</Link>
        {" "}or the{" "}
        <Link href="/data/nyc-restaurant-health-grade-report" className="font-semibold text-jade hover:text-forest">NYC restaurant health grade report</Link>
        . Restaurant owners with Grade A can claim the{" "}
        <Link href="/badge" className="font-semibold text-jade hover:text-forest">free Grade A badge</Link>
        .
      </>
    ),
  },
]

export default async function InspectionProcessGuide() {
  const [stats, siteStats] = await Promise.all([getLiveGuideStats(), getSiteStats()])
  return (
    <GuideLayout guide={guide}>
      <FAQSchema faqs={GUIDE_FAQS} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org", "@type": "Article",
            headline: guide.title, description: guide.description,
            author: guideAuthors(),
            publisher: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
            datePublished: guide.publishedDate,
            dateModified: guideContentDate(guide),
            mainEntityOfPage: { "@type": "WebPage", "@id": `${siteUrl}/guides/${guide.slug}` },
          }),
        }}
      />

      <GuideHero
        guide={guide}
        subtitle="The NYC Department of Health and Mental Hygiene inspects restaurants at least once a year. A score of 0 to 13 is Grade A. Grade Pending is the card a restaurant may post after a reinspection of 14 or more, until the OATH hearing."
        stats={[
          { stat: stats.global.totalPublished.toLocaleString(), label: "Published listings" },
          { stat: "2 chances", label: "To earn a Grade A" },
          { stat: "7 days", label: "Soonest reinspection" },
          { stat: "28+ pts", label: "Triggers Grade C" },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <p className="mb-8 text-lg leading-relaxed text-gray-700">
          The Health Department explains A, B, C, and Grade Pending on its{" "}
          <Link href="https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page" className="font-semibold text-jade hover:text-forest">
            letter-grading page
          </Link>
          . Inspection records in this directory are matched to the{" "}
          <Link href="https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j" className="font-semibold text-jade hover:text-forest">
            DOHMH restaurant inspection dataset
          </Link>
          .
        </p>
        <GuideTOC items={[
          { href: "#who-inspects", label: "Who conducts NYC restaurant inspections" },
          { href: "#inspection-frequency", label: "How often restaurants are inspected" },
          { href: "#what-happens", label: "What happens during an inspection" },
          { href: "#violation-types", label: "Critical vs general violations" },
          { href: "#scoring-system", label: "How the point scoring system works" },
          { href: "#grade-a-pests", label: "Why a Grade A can still have pest citations" },
          { href: "#after-inspection", label: "What happens after a bad score" },
          { href: "#grade-pending", label: "What Grade Pending means in NYC" },
          { href: "#appeal-process", label: "Can restaurants appeal their grade?" },
          { href: "#faq", label: "Frequently asked questions" },
        ]} />

        <DataCallout
          heading="NYC Restaurant Inspection Coverage: Our Data"
          intro={`How does NYC's inspection system translate to what diners actually see? These figures are published listings. ${dataAsOfSentence(siteStats.dataAsOfLabel)}`}
          dataPoints={[
            {
              stat: siteStats.publishedListings.toLocaleString("en-US"),
              label: "Published listings",
            },
            {
              stat: siteStats.gradedListings.toLocaleString("en-US"),
              label: "Published listings with an A, B, or C",
              source: `${siteStats.gradedPercent}% of published listings`,
            },
            {
              stat: stats.neighborhoods.topByGradeA[0]?.neighborhood ?? "",
              label: "Top neighborhood by Grade A rate",
              source: `${stats.neighborhoods.topByGradeA[0]?.rate ?? 0}% Grade A: ${stats.neighborhoods.topByGradeA[0]?.borough ?? ""}`,
            },
            {
              stat: `${stats.neighborhoods.bottomByGradeA[0]?.rate ?? 0}%`,
              label: "Lowest Grade A rate (min 10 restaurants)",
              source: stats.neighborhoods.bottomByGradeA[0]?.neighborhood ?? "",
            },
          ]}
          sourceNote={`Published operational listings only. ${dataAsOfSentence(siteStats.dataAsOfLabel)} Grades are matched NYC DOHMH records, not the complete city file.`}
          variant="forest"
        />

        <section id="who-inspects" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Who conducts NYC restaurant inspections</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">The New York City Department of Health and Mental Hygiene (DOHMH) is responsible for inspecting every restaurant, food cart, cafeteria, and food service establishment in the five boroughs. The agency employs hundreds of trained health inspectors who conduct unannounced visits throughout the year.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">Each inspector undergoes extensive training in food safety science, microbiology, and NYC health code regulations before being assigned to field work. They carry official identification and have the legal authority to enter any food service establishment during operating hours without prior notice. The unannounced nature of inspections is critical: it ensures that inspectors see the restaurant as it actually operates, not as it might perform when expecting a visit.</p>
          <p className="text-lg leading-relaxed text-gray-700">The DOHMH inspection program is one of the most comprehensive municipal food safety systems in the United States. To understand what the grades they assign actually mean, read our companion guide on <Link href="/guides/nyc-health-grades-explained" className="font-semibold text-jade hover:text-forest">NYC restaurant health grades explained</Link>. For how that letter differs from the words on a menu, read <Link href="/guides/how-a-dietitian-reads-nyc-restaurant-grades" className="font-semibold text-jade hover:text-forest">how a dietitian reads NYC restaurant grades and menu tags</Link>. A Manhattan clean-eating version of that check is in <Link href="/guides/how-to-choose-clean-eating-restaurants-manhattan" className="font-semibold text-jade hover:text-forest">how to choose a clean-eating restaurant in Manhattan</Link>.</p>
        </section>

        <section id="inspection-frequency" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>How often restaurants are inspected</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">The Health Department inspects every restaurant in New York City at least once a year. An initial score of 0 to 13 points leads to the next initial inspection in about 11 to 13 months. If the initial score is 14 or more, a reinspection is scheduled no sooner than 7 days later. The next cycle then starts about 5 to 7 months later if the higher of the initial or reinspection scores is 14 to 27 points, or about 3 to 5 months later if that higher score is 28 or more.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">New restaurants receive their first inspection within their first year of operation. Complaints from the public can also trigger additional inspections outside the normal cycle. The DOHMH prioritizes inspections based on risk factors including cuisine type, previous violation history, and the nature of any complaints received.</p>
          <p className="text-lg leading-relaxed text-gray-700">You can see which restaurants in any NYC neighborhood currently hold a Grade A using our <Link href="/nyc/compare" className="font-semibold text-jade hover:text-forest">neighborhood health comparison tool</Link>.</p>
        </section>

        <section id="what-happens" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>What happens during an inspection</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">The Health Department does not publish a standard length of time for a sanitary inspection, so this page does not invent one. The inspector arrives unannounced and begins a systematic evaluation of the entire food service operation. The inspection covers food storage, food preparation, cooking temperatures, holding temperatures, employee hygiene, facility cleanliness, pest control, and proper documentation.</p>
          <div className="my-8 space-y-4">
            {[
              { step: "1", title: "Identification and walkthrough", desc: "The inspector presents credentials and conducts an initial walkthrough of the kitchen, storage areas, and dining room to identify obvious issues." },
              { step: "2", title: "Temperature checks", desc: "Food temperatures are measured with calibrated thermometers. Hot food must be at or above 140°F. Cold food must be at or below 41°F. This is the most common source of critical violations." },
              { step: "3", title: "Food handling observation", desc: "The inspector watches how staff handle food: including handwashing, glove usage, cross-contamination prevention, and proper use of utensils." },
              { step: "4", title: "Facility and equipment review", desc: "All surfaces, equipment, plumbing, ventilation, and waste disposal systems are examined. The inspector checks for evidence of pests including droppings, nesting, and live insects." },
              { step: "5", title: "Documentation and exit conference", desc: "The inspector documents all violations found, assigns point values, calculates the total score, and discusses findings with the restaurant operator." },
            ].map((item) => (
              <div key={item.step} className="flex gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">{item.step}</div>
                <div>
                  <h3 className="font-bold text-forest">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="violation-types" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Critical vs general violations</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">NYC health code violations fall into two categories: critical violations and general violations. Understanding the difference is key to reading an inspection report intelligently.</p>
          <div className="my-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-red-100 bg-red-50 p-6">
              <h3 className="text-lg font-bold text-red-800" style={{ fontFamily: "Georgia, serif" }}>Critical Violations</h3>
              <p className="mt-2 text-sm text-red-700">Practices that directly contribute to foodborne illness. These carry higher point values: typically 5 to 28 points per violation.</p>
              <ul className="mt-3 space-y-1 text-sm text-red-600">
                <li>• Improper food holding temperatures</li>
                <li>• Evidence of mice, rats, or roaches</li>
                <li>• Bare-hand contact with ready-to-eat food</li>
                <li>• Inadequate handwashing facilities</li>
                <li>• Cross-contamination risks</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-yellow-100 bg-yellow-50 p-6">
              <h3 className="text-lg font-bold text-yellow-800" style={{ fontFamily: "Georgia, serif" }}>General Violations</h3>
              <p className="mt-2 text-sm text-yellow-700">Conditions that could contribute to illness if not corrected. These carry lower point values: typically 2 to 5 points per violation.</p>
              <ul className="mt-3 space-y-1 text-sm text-yellow-600">
                <li>• Damaged or unclean facility surfaces</li>
                <li>• Improperly labeled food containers</li>
                <li>• Missing or broken equipment</li>
                <li>• Inadequate ventilation</li>
                <li>• Minor plumbing issues</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="scoring-system" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>How the point scoring system works</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">The NYC inspection scoring system is additive: the inspector starts at zero and adds points for each violation found. A lower score is better. The total score determines the letter grade, which is the public-facing result that must be posted in the restaurant&apos;s window.</p>
          <div className="my-6 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            {[
              { grade: "A", range: "0 to 13 points", color: "bg-green-50 text-green-800 border-green-100", desc: "Excellent food safety. The restaurant passed with minimal violations." },
              { grade: "B", range: "14 to 27 points", color: "bg-yellow-50 text-yellow-800 border-yellow-100", desc: "Issued on the reinspection, not the first visit of the cycle." },
              { grade: "C", range: "28+ points", color: "bg-orange-50 text-orange-800 border-orange-100", desc: "Serious violations found. May face closure if imminent health hazard exists." },
            ].map((item) => (
              <div key={item.grade} className={`flex items-center gap-4 border-b p-5 ${item.color}`}>
                <span className="text-3xl font-bold">{item.grade}</span>
                <div>
                  <p className="font-semibold">{item.range}</p>
                  <p className="text-sm opacity-80">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-lg leading-relaxed text-gray-700">Open <Link href="/nyc/queens/healthy-restaurants" className="font-semibold text-jade hover:text-forest">healthy restaurants in Queens</Link> or the <Link href="/map" className="font-semibold text-jade hover:text-forest">NYC health grade map</Link> to see the grade stored on each listing. Citywide totals sit in the <Link href="/data/nyc-restaurant-health-grade-report" className="font-semibold text-jade hover:text-forest">NYC restaurant health grade report</Link>.</p>
          <GuideOwnerOffers />
        </section>

        <section id="grade-a-pests" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Why Can a Grade A Restaurant Still Have Pest or Critical Violations? (0-13 Point Math)</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">A NYC DOHMH Grade A is 0 to 13 points. The inspector adds points, and the letter follows that total. One critical pest citation can still leave the total inside Grade A.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">Appendix 23-A scores mice violation 4L at 5, 6, 7, or 8 points for conditions I through IV, and 28 points only at condition V. A condition I mice citation is 5 points. If that is the only scored violation, the total is 5, which earns Grade A. Condition IV is 8 points, still inside 0 to 13. Condition V is 28 points, which is Grade C territory on a reinspection. Other critical violations use the same additive rule: the posted letter follows the total, not the presence of a single citation.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">The posted letter is the grade from the latest graded inspection. An initial score of 0 to 13 earns A. An initial score of 14 or more stays ungraded until a reinspection, which can still earn A at 0 to 13 even when the earlier score was higher. An OATH Health Tribunal hearing can dismiss violations or reduce points. The Department then adjusts the grade if the total falls.</p>
          <p className="text-lg leading-relaxed text-gray-700">In this directory, {siteStats.publishedListings > 0 ? Math.round((siteStats.gradeAListings / siteStats.publishedListings) * 100) : 0}% of published listings hold Grade A ({siteStats.gradeAListings.toLocaleString()} of {siteStats.publishedListings.toLocaleString()}). Those directory counts use the same published-listing query as the <Link href="/about/our-data" className="font-semibold text-jade hover:text-forest">methodology page</Link>. Check the current letter on the <Link href="/map" className="font-semibold text-jade hover:text-forest">NYC health grade map</Link>, or read the <Link href="/data/nyc-restaurant-health-grade-report" className="font-semibold text-jade hover:text-forest">NYC restaurant health grade report</Link>.</p>
        </section>

        <section id="after-inspection" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>What happens after a bad score</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">If a restaurant scores 14 or more points on its initial inspection and is not closed, it does not receive a letter grade on that visit. It keeps posting its previous grade card, or posts nothing if it has never had one. The reinspection is scheduled no sooner than 7 days later.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">Fewer than 14 points on either the initial inspection or the reinspection is a Grade A. The reinspection issues a B for 14 to 27 points and a C for 28 or more. The higher of the two scores sets how soon the next cycle starts. It is not a rule that the restaurant keeps the better letter.</p>
          <p className="text-lg leading-relaxed text-gray-700">However, if violations found during any inspection pose an imminent danger to public health, such as a severe pest infestation or sewage backup, the DOHMH has the authority to order an immediate closure. The restaurant cannot reopen until the hazard is resolved and the department approves reopening.</p>
        </section>

        <section id="grade-pending" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>What Does Grade Pending Mean in NYC?</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">Grade Pending means the Health Department is still determining the letter grade for the current cycle. Under 24 RCNY section 23-07(c), a reinspection of 14 or more points issues two cards when the Department does not close the restaurant. Those cards are the letter grade for that score and a Grade Pending card. The restaurant may post either card until it has a chance to be heard at the OATH Health Tribunal.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">A first inspection of 14 or more does not issue a Grade Pending card. The restaurant keeps posting its previous grade, or posts nothing if it has never had one, until the reinspection. Grade Pending is not a letter grade, and it is not a new-restaurant label. In NYC Open Data dataset 43nn-pn8j, Z means Grade Pending. P means Grade Pending issued on re-opening after an initial inspection that resulted in a closure.</p>
          <p className="text-lg leading-relaxed text-gray-700"><Link href="/guides/what-does-grade-pending-mean" className="font-semibold text-jade hover:text-forest">What does Grade Pending mean</Link> covers how long the card can stay up, including the hearing, a settlement, and a missed date. The <Link href="/map" className="font-semibold text-jade hover:text-forest">NYC health grade map</Link> shows current letters and pending cards on published listings.</p>
        </section>

        <section id="appeal-process" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Can restaurants appeal their grade?</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">Yes. NYC restaurants have the right to contest their inspection results through a formal hearing at the Office of Administrative Trials and Hearings (OATH). During the appeal process, the restaurant may post the Grade Pending card instead of the reinspection letter. The subsection above explains when that card is issued. <Link href="/guides/what-does-grade-pending-mean" className="font-semibold text-jade hover:text-forest">What does Grade Pending mean</Link> explains when it comes down.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">At the OATH hearing, an administrative law judge reviews the inspection report and hears testimony from both the health inspector and the restaurant operator. The judge can dismiss violations, reduce point values, or uphold the original findings. If the appeal results in a lower total score, the restaurant&apos;s grade is adjusted accordingly.</p>
          <p className="text-lg leading-relaxed text-gray-700">The appeals process is an important safeguard that ensures restaurants have due process. In this directory, {siteStats.publishedListings > 0 ? Math.round((siteStats.gradeAListings / siteStats.publishedListings) * 100) : 0}% of published listings hold Grade A ({siteStats.gradeAListings.toLocaleString()} of {siteStats.publishedListings.toLocaleString()}). Those directory counts use the same published-listing query as the <Link href="/about/our-data" className="font-semibold text-jade hover:text-forest">methodology page</Link>.</p>
        </section>

        <GuideLinkIndex
          heading="Where the grades show up"
          intro="Borough hubs link onward to neighborhood pages and individual listings. The restaurants below are published pages that currently show a Grade A."
          groups={[
            {
              title: "Borough hubs",
              links: [
                { href: "/nyc/manhattan/healthy-restaurants", label: "Healthy restaurants in Manhattan" },
                { href: "/nyc/brooklyn/healthy-restaurants", label: "Healthy restaurants in Brooklyn" },
                { href: "/nyc/queens/healthy-restaurants", label: "Healthy restaurants in Queens" },
                { href: "/nyc/bronx/healthy-restaurants", label: "Healthy restaurants in the Bronx" },
                { href: "/nyc/staten-island/healthy-restaurants", label: "Healthy restaurants in Staten Island" },
              ],
            },
            {
              title: "Grade A restaurant pages",
              links: [
                { href: "/restaurants/little-collins", label: "Little Collins in Midtown East: Grade A" },
                { href: "/restaurants/cava-gramercy", label: "CAVA in Gramercy Park: Grade A" },
                { href: "/restaurants/787-coffee-mott", label: "787 Coffee in Mott Haven: Grade A" },
                { href: "/restaurants/the-common", label: "The Common in Bay Ridge: Grade A" },
                { href: "/restaurants/marthas-country-bakery-astoria", label: "Martha's Country Bakery in Astoria: Grade A" },
                { href: "/restaurants/bloom-cafe", label: "Bloom Cafe in Rosebank: Grade A" },
              ],
            },
            {
              title: "Related guides",
              links: [
                { href: "/guides/nyc-health-grades-explained", label: "What NYC restaurant grades A, B, and C mean" },
                { href: "/guides/what-does-grade-pending-mean", label: "What does Grade Pending mean" },
                { href: "/data/nyc-restaurant-health-grade-report", label: "NYC restaurant health grade report" },
                { href: "/map", label: "NYC health grade map" },
                { href: "/badge", label: "Free Grade A badge" },
                { href: "/healthy-restaurants/low-calorie", label: "Low-calorie restaurants in NYC" },
              ],
            },
          ]}
        />

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Frequently asked questions</h2>
          <div className="space-y-0 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {GUIDE_FAQS.map((faq, i) => (
              <FAQItem
                key={i}
                question={faq.question}
                answer={"answerContent" in faq && faq.answerContent ? faq.answerContent : faq.answer}
                isLast={i === GUIDE_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <section className="mb-16 scroll-mt-24" aria-labelledby="inspection-sources">
          <h2 id="inspection-sources" className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Sources</h2>
          <ol className="list-decimal space-y-3 pl-5 text-base leading-relaxed text-gray-700">
            <li><a href="https://www.nyc.gov/site/doh/business/food-operators/the-inspection-process.page" className="font-semibold text-jade hover:text-forest">NYC Health, The Inspection Process</a></li>
            <li><a href="https://www.nyc.gov/assets/doh/downloads/pdf/rii/inspection-cycle-overview.pdf" className="font-semibold text-jade hover:text-forest">NYC Health, Food Service Establishments: Inspection Cycle and Letter Grading</a></li>
            <li><a href="https://www.nyc.gov/assets/doh/downloads/pdf/about/healthcode/health-code-chapter23.pdf" className="font-semibold text-jade hover:text-forest">24 RCNY Chapter 23</a></li>
            <li><a href="https://www.nyc.gov/assets/doh/downloads/pdf/rii/rii-grade-posting-faq.pdf" className="font-semibold text-jade hover:text-forest">NYC Health, Requirements for Posting Letter Grade Cards</a></li>
            <li><a href="https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j" className="font-semibold text-jade hover:text-forest">NYC Open Data dataset 43nn-pn8j</a></li>
            <li><a href="https://www.eatrealfoodnyc.com/about/our-data" className="font-semibold text-jade hover:text-forest">Eat Real Food NYC, Our Data</a></li>
          </ol>
        </section>

        <section id="owner-cta" className="mb-16 scroll-mt-24" aria-labelledby="owner-cta-heading">
          <h2 id="owner-cta-heading" className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>For restaurant owners</h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">A restaurant that currently holds a Grade A can embed the <Link href="/badge" className="font-semibold text-jade hover:text-forest">free Grade A badge</Link>. Paid placement is optional. Payment never changes a grade.</p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            <Link href="/partner-with-us" className="font-semibold text-jade hover:text-forest">Partner with us</Link>
            {` for Featured $${PARTNER_TIERS[0].priceMonthlyUsd}/mo, Spotlight $${PARTNER_TIERS[1].priceMonthlyUsd}/mo, Neighborhood Sponsor $${PARTNER_TIERS[2].priceMonthlyUsd}/mo, and the $${NEIGHBORHOOD_INSPECTION_REPORT.priceUsd} Neighborhood Inspection Report.`}
          </p>
          <p className="text-lg leading-relaxed text-gray-700">Payment does not change a grade, a Health Score, a dietary tag, or organic rank.</p>
        </section>

        <GuideCTA
          heading="Read a grade on a listing"
          body="Each published restaurant page shows the inspection grade, score, and date stored for that listing."
          primaryLabel="Healthy restaurants in Brooklyn"
          primaryHref="/nyc/brooklyn/healthy-restaurants"
          secondaryLabel="NYC health grade map"
          secondaryHref="/map"
        />
      </div>
        <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
