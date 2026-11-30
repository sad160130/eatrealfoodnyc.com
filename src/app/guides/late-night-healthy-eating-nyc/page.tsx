import { guideAuthors } from "@/lib/founders"
import type { Metadata } from "next"
import Link from "next/link"
import FAQSchema from "@/components/faq-schema"
import FAQItem from "@/components/faq-item"
import { getGuideBySlug } from "@/config/guides"
import GuideLayout from "@/components/guide-layout"
import GuideHero from "@/components/guide-hero"
import GuideTOC from "@/components/guide-toc"
import GuideCTA from "@/components/guide-cta"
import AboutThisData from "@/components/about-this-data"
import GuideReportNote from "@/components/guide-report-note"
import DataCallout from "@/components/data-callout"
import GuideLinkIndex from "@/components/guide-link-index"
import { getLiveGuideStats } from "@/lib/live-guide-stats"
import { dataAsOfSentence, getSiteStats } from "@/lib/site-stats"
import { pageMeta } from "@/lib/page-meta"
import { lateNightGuideDescription, lateNightGuideLede, lateNightGuideTitle } from "@/lib/seo-titles"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const guide = getGuideBySlug("late-night-healthy-eating-nyc")!

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getLiveGuideStats()
  return pageMeta({
    path: `/guides/${guide.slug}`,
    title: lateNightGuideTitle(stats.global.totalUniqueNeighborhoods),
    description: lateNightGuideDescription({
      restaurants: stats.global.totalPublished,
      neighborhoods: stats.global.totalUniqueNeighborhoods,
    }),
    type: "article",
    brand: false,
  })
}

const GUIDE_FAQS = [
  {
    question: "What time counts as late-night dining in NYC?",
    answer: "For this guide, late-night dining means eating after 10pm. Published listings store working hours. The hours on a restaurant page are what show whether it is open after 10pm.",
  },
  {
    question: "Are late-night restaurants less healthy than daytime options?",
    answer: "Not inherently. Many restaurants serve the same menu all day, so a grilled chicken plate at 11 PM is identical to one at noon. The challenge is that late-night dining culture skews toward comfort food, bars, and delivery — environments that make unhealthy choices easier. This guide focuses on restaurants where you can eat well at any hour without compromising on nutrition.",
  },
  {
    question: "Which borough has the most late-night healthy options?",
    answer: "Manhattan has the highest absolute number of late-night healthy restaurants, concentrated in the East Village, Lower East Side, Koreatown, and parts of Midtown. Queens has strong late-night options in Flushing (where many restaurants serve until midnight or later) and Jackson Heights. Brooklyn's Williamsburg and parts of downtown Brooklyn also maintain good late-night availability.",
  },
  {
    question: "Is delivery a healthy option for late-night meals?",
    answer: "It can be, but delivery introduces challenges. Delivery menus often emphasize dishes that travel well — fried food, heavy sauces, carb-heavy preparations — over lighter options that may not hold up in transit. If you order delivery, look for dishes that are naturally transport-friendly: grain bowls, soups, grilled proteins with rice, and sturdy salads. Avoid anything described as crispy, as it will arrive soggy and is likely fried.",
  },
  {
    question: "How can I find what is open right now?",
    answer: "Our directory includes an open-now filter that uses each restaurant's listed working hours to show you only places currently serving. Visit the search page and toggle the open-now filter to see real-time availability. You can combine this with dietary filters, borough selection, and other criteria to narrow your late-night options to exactly what you need.",
  },
]

export default async function LateNightGuide() {
  const [stats, siteStats] = await Promise.all([getLiveGuideStats(), getSiteStats()])
  const title = lateNightGuideTitle(siteStats.neighborhoods)
  const description = lateNightGuideDescription({
    restaurants: siteStats.publishedListings,
    neighborhoods: siteStats.neighborhoods,
  })
  return (
    <GuideLayout guide={guide}>
      <FAQSchema faqs={GUIDE_FAQS} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: title,
            description,
            author: guideAuthors(),
            publisher: { "@type": "Organization", name: "Eat Real Food NYC", url: siteUrl },
            datePublished: guide.publishedDate,
            dateModified: guide.publishedDate,
            mainEntityOfPage: { "@type": "WebPage", "@id": `${siteUrl}/guides/${guide.slug}` },
          }),
        }}
      />

      <GuideHero
        guide={guide}
        heading={title}
        subtitle={lateNightGuideLede({
          restaurants: stats.global.totalPublished,
          neighborhoods: stats.global.totalUniqueNeighborhoods,
        })}
        stats={[
          { label: "Published listings", stat: stats.global.totalPublished.toLocaleString("en-US") },
          { label: "Neighborhoods", stat: stats.global.totalUniqueNeighborhoods.toLocaleString("en-US") },
          { label: "After", stat: "10pm" },
          { label: "Boroughs", stat: String(Object.keys(stats.global.boroughs).length) },
        ]}
      />

      <div className="mx-auto max-w-4xl px-6 py-16">
        <GuideTOC
          items={[
            { href: "#the-challenge", label: "The challenge" },
            { href: "#what-stays-open", label: "What stays open" },
            { href: "#by-borough", label: "By borough" },
            { href: "#best-options-by-diet", label: "Options by diet" },
            { href: "#how-to-find-them", label: "How to find them" },
            { href: "#delivery-vs-dine-in", label: "Delivery vs. dine-in" },
            { href: "#tips", label: "Tips" },
            { href: "#faq", label: "FAQ" },
          ]}
        />

        <DataCallout
          heading="Late Night Healthy Dining — What Our Data Shows"
          intro={`Not every healthy restaurant in NYC is open late. Borough counts below are published listings. ${dataAsOfSentence(siteStats.dataAsOfLabel)}`}
          dataPoints={[
            {
              stat: siteStats.publishedListings.toLocaleString("en-US"),
              label: "Published listings",
            },
            {
              stat: (stats.global.boroughs["Manhattan"]?.total ?? 0).toLocaleString(),
              label: "Manhattan healthy restaurants",
              source: "Highest late-night density in NYC",
            },
            {
              stat: stats.hiddenGems.total.toLocaleString(),
              label: "Hidden gem restaurants in our directory",
              source: "Best value late-night options",
            },
            {
              stat: stats.global.totalUniqueNeighborhoods.toString(),
              label: "Neighborhoods with healthy dining tracked",
              source: "Use Open Now filter to find what's open",
            },
          ]}
          sourceNote="Use the Open Now filter at eatrealfoodnyc.com to see restaurants currently open in real time. Hours are parsed from restaurant-reported data and may vary — verify with the restaurant directly for late-night visits."
          variant="forest"
        />

        <section id="the-challenge" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            The late-night healthy eating challenge
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            New York City is supposed to be the city that never sleeps, but its healthy restaurant scene takes a pretty solid nap after 10 PM. The majority of health-focused restaurants — salad shops, grain bowl chains, juice bars, organic cafes — close between 8 and 9 PM. What stays open tends to skew toward pizza, diners, bars serving fried appetizers, and the ever-present halal carts. For the night owl, the shift worker, or the late diner who simply does not want to eat dinner at 7 PM, finding a nutritious meal after 10 can feel impossible.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            The morning side of the same directory is{" "}
            <Link href="/guides/healthy-breakfast-nyc" className="font-semibold text-jade hover:text-forest">
              healthy breakfast near me
            </Link>
            : published restaurants open by 8 AM on weekdays, with the NYC DOHMH grade stored on each listing.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            But it is not impossible. It just requires knowing where to look and, in some cases, adjusting what you order rather than where you eat. NYC has thousands of restaurants that remain open late and serve food that is perfectly healthy — you just need to navigate their menus with intention. A Korean restaurant open until midnight has bibimbap (rice, vegetables, protein) alongside the fried chicken. A late-night Thai spot has tom kha soup alongside the pad see ew. The options exist; they&apos;re just mixed in with less healthy choices.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            This guide covers the landscape of late-night healthy dining in NYC across all five boroughs, with specific strategies for finding good food after the health-food restaurants close their doors. We also cover the delivery question — when it makes sense and when it doesn&apos;t — and provide tips for making the healthiest choices at restaurants that are not explicitly health-focused.
          </p>
        </section>

        <section id="what-stays-open" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            What types of restaurants stay open late
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Understanding which restaurant categories maintain late hours is the first step to eating well after 10 PM. Korean restaurants are among the most reliably late-night-friendly in NYC, with many locations in Koreatown (32nd Street in Manhattan) and Flushing open until midnight or later. Korean cuisine offers excellent healthy options: bibimbap, kimchi jjigae (kimchi stew), grilled meats with vegetable banchan, and tofu soups are all nutritious choices available well into the night.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Chinese restaurants, particularly in Flushing, Chinatown, and Sunset Park, commonly serve until 11 PM or midnight. The healthiest late-night Chinese options include steamed fish, hot-and-sour soup, stir-fried vegetables, and congee (rice porridge). Avoid the American-Chinese staples like General Tso&apos;s chicken and sweet-and-sour pork, which are deep-fried and sugar-heavy, and look instead for dishes from regional Chinese cuisines that emphasize steaming and braising.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Middle Eastern restaurants and halal spots are another late-night mainstay. Many shawarma and kebab restaurants in Astoria, Bay Ridge, and the East Village serve until midnight or 1 AM. Grilled meats, rice, hummus, and fresh salads are standard offerings that travel well into the late hours without any quality compromise. Greek diners — a NYC institution — are often open 24 hours and serve omelets, grilled fish, and salads alongside their more indulgent menu items.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Japanese ramen shops deserve mention as a late-night category with hidden health potential. While ramen is not typically considered diet food, many shops now offer lighter broth options (shio and shoyu over tonkotsu), extra vegetable toppings, and substitutions like zucchini noodles or half-portion noodles. A bowl of miso ramen with extra vegetables and a boiled egg is a warm, satisfying, and reasonably nutritious late-night meal.
          </p>
        </section>

        <section id="by-borough" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Late-night options by borough
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            <Link href="/nyc/manhattan/healthy-restaurants" className="font-semibold text-jade hover:text-forest">
              Healthy restaurants in Manhattan
            </Link>{" "}
            are the largest set of listings, concentrated in several corridors. Koreatown (K-Town) on 32nd Street between Fifth and Broadway is the undisputed king of late-night healthy eating — a half-dozen Korean restaurants serving until 2 AM or later, with bibimbap, grilled meats, and tofu stews available at any hour. The East Village has a strong late-night scene spanning Thai, Japanese, and Middle Eastern restaurants. Chinatown&apos;s restaurants along Mott and Bayard Streets serve late, and several Midtown restaurants near Times Square keep extended hours.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Brooklyn&apos;s late-night healthy options are concentrated in Williamsburg, where several restaurants serve past midnight, and in downtown Brooklyn along Fulton and Atlantic. Bay Ridge&apos;s Middle Eastern restaurants keep late hours, as do several spots along Fifth Avenue in Park Slope. Bedford-Stuyvesant and Crown Heights have a growing number of restaurants with extended hours, though the healthy options thin out after 11 PM.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Queens has perhaps the best late-night value in the city. Flushing&apos;s restaurants — particularly along Main Street and Roosevelt Avenue — serve late, and the food is authentic, affordable, and includes many health-friendly options. Jackson Heights adds South Asian and Latin American late-night options. Astoria&apos;s restaurant scene stays active until 11 PM on weeknights and later on weekends. The Bronx and Staten Island have fewer late-night options, but both have 24-hour diners and a handful of restaurants that stay open past 10 PM. For neighborhood-level analysis, check our{" "}
            <Link href="/guides/best-healthy-neighborhoods-nyc" className="font-semibold text-jade hover:text-forest">
              healthy neighborhoods guide
            </Link>.
          </p>
        </section>

        <section id="best-options-by-diet" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Best late-night options by dietary need
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Vegan late-night dining in NYC has improved dramatically in recent years. Several dedicated vegan restaurants in the East Village and Williamsburg serve until 11 PM or midnight. Beyond dedicated spots, Thai restaurants (tofu-based curries and stir-fries), Indian restaurants (chana masala, dal, vegetable biryani), and Middle Eastern spots (falafel, hummus, baba ghanoush) all offer substantial vegan options at late hours. Korean restaurants with their extensive vegetable banchan (side dishes) are another excellent late-night vegan resource.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Gluten-free late-night diners should focus on cuisines that are naturally GF rather than seeking out dedicated GF restaurants, which typically close early. Pho shops (rice noodles), taco spots (corn tortillas), and Korean restaurants (rice-based dishes, ask about soy sauce) are your best bets. Sushi restaurants that stay open late are another option — stick to sashimi and ask for tamari or GF soy sauce. The key is knowing which dishes to order rather than which restaurants to choose.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Keto and low-carb diners actually have an advantage at late-night restaurants. Korean BBQ (grilled meat and vegetables), shawarma plates (skip the pita), grilled fish from Greek diners, and protein-heavy Japanese izakaya dishes all fit low-carb requirements and are widely available after 10 PM. The late-night diner, often maligned, becomes a keto ally when you order omelets, grilled chicken, and steamed vegetables instead of pancakes and fries. See our{" "}
            <Link href="/guides/how-eat-healthy-nyc-15-dollars" className="font-semibold text-jade hover:text-forest">
              budget eating guide
            </Link>{" "}
            for additional tips on keeping costs low while eating well at any hour.
          </p>
        </section>

        <section id="how-to-find-them" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How to find late-night healthy restaurants
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Check the hours on the restaurant page before you go. Borough hubs are the indexable lists:{" "}
            <Link href="/nyc/brooklyn/healthy-restaurants" className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Brooklyn
            </Link>
            ,{" "}
            <Link href="/nyc/queens/healthy-restaurants" className="font-semibold text-jade hover:text-forest">
              healthy restaurants in Queens
            </Link>
            , and the{" "}
            <Link href="/healthy-restaurants/vegan" className="font-semibold text-jade hover:text-forest">
              vegan
            </Link>{" "}
            and{" "}
            <Link href="/healthy-restaurants/halal" className="font-semibold text-jade hover:text-forest">
              halal
            </Link>{" "}
            hubs.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            The{" "}
            <Link href="/near-me" className="font-semibold text-jade hover:text-forest">
              near-me feature
            </Link>{" "}
            is particularly useful for late-night dining, when you may not want to travel far. Enter your location, apply the open-now filter, and see what&apos;s available within walking or short-ride distance. The{" "}
            <Link href="/map" className="font-semibold text-jade hover:text-forest">
              map view
            </Link>{" "}
            gives you a visual representation of open restaurants in your area, making it easy to identify clusters of late-night options.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Beyond our directory, knowing the late-night patterns of specific neighborhoods saves time. Koreatown is reliable past midnight every night. Flushing is strong until 11-12 on weekdays and later on weekends. The East Village is NYC&apos;s most diverse late-night dining neighborhood across cuisines. Jackson Heights maintains a lively late scene on weekends. Learning these patterns lets you head toward the right neighborhood before you start searching for a specific restaurant.
          </p>
        </section>

        <section id="delivery-vs-dine-in" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Delivery vs. dine-in: the late-night trade-off
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Late-night delivery is convenient, but it introduces several challenges for healthy eating. First, delivery menus are often curated for transport durability rather than nutrition — fried food, heavy sauces, and carb-heavy dishes survive delivery better than salads, steamed vegetables, and delicate preparations. Second, the delivery platform interface itself promotes indulgence: photos of cheesy, crispy, sauce-dripping dishes are engineered to trigger cravings, not support disciplined ordering.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Third, there&apos;s a cost issue. Delivery fees, service fees, and tips can add $8 to $15 to the cost of a meal, which may push your total past budget limits even if the food itself is affordable. Dining in or picking up eliminates these extras and gives you the added benefit of seeing the food before you eat it — useful for confirming that your &quot;grilled&quot; chicken is actually grilled and not fried.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            That said, delivery has its place. If the alternative to delivery is eating nothing or raiding the pantry for processed snacks, a delivered bowl of soup and grilled chicken is the better option. The key is ordering deliberately. Decide what you want before opening the app, go directly to that restaurant, and order without browsing. Treat the delivery platform as a tool, not an entertainment experience. Order grain bowls, soups, grilled proteins with rice, and sturdy salads — dishes that maintain their quality after 20 minutes in a bag.
          </p>
        </section>

        <section id="tips" className="mb-16 scroll-mt-24">
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Tips for eating well late at night
          </h2>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            The first and most important tip: do not arrive starving. When you sit down at 11 PM ravenous, every item on the menu looks appealing and portion control goes out the window. If you know you will be eating late, have a small snack — a handful of nuts, a piece of fruit, a yogurt — around 7 or 8 PM. This takes the edge off your hunger and lets you make a calm, deliberate decision when you finally sit down.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Second, choose restaurants with diverse menus rather than single-concept restaurants. A Korean restaurant with 80 items on the menu gives you choices; a fried chicken shop gives you one. Similarly, a Greek diner with a 10-page menu has omelets and grilled fish alongside the burgers and milkshakes. The more options available, the easier it is to find something nutritious.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Third, drink water before and during your late-night meal. Thirst is commonly mistaken for hunger, especially late at night after a long day. A glass of water before ordering may reduce the size of the meal you actually need. Skip alcohol if health is the priority — it adds empty calories, impairs food judgment, and disrupts sleep quality when consumed late at night.
          </p>
          <p className="mb-4 text-lg leading-relaxed text-gray-700">
            Finally, consider the following day. A heavy, greasy meal at midnight will affect how you feel the next morning far more than the same meal at noon. Lighter preparations — soups, steamed dishes, grilled proteins, vegetables — digest more easily and interfere less with sleep. This is not about restriction; it&apos;s about choosing the foods that will let you feel good both tonight and tomorrow.
          </p>
        </section>

        <GuideLinkIndex
          heading="Listings to open next"
          intro="These pages are in the sitemap. Hours on a restaurant page are the listed working hours, not a live promise that the kitchen is open."
          groups={[
            {
              title: "Borough and diet hubs",
              links: [
                { href: "/nyc/manhattan/healthy-restaurants", label: "Healthy restaurants in Manhattan" },
                { href: "/nyc/brooklyn/healthy-restaurants", label: "Healthy restaurants in Brooklyn" },
                { href: "/nyc/queens/healthy-restaurants", label: "Healthy restaurants in Queens" },
                { href: "/nyc/bronx/healthy-restaurants", label: "Healthy restaurants in the Bronx" },
                { href: "/nyc/staten-island/healthy-restaurants", label: "Healthy restaurants in Staten Island" },
                { href: "/healthy-restaurants/vegan", label: "Vegan restaurants in NYC" },
                { href: "/healthy-restaurants/halal", label: "Halal restaurants in NYC" },
                { href: "/healthy-restaurants/low-calorie", label: "Low-calorie restaurants in NYC" },
              ],
            },
            {
              title: "Restaurant pages",
              links: [
                { href: "/restaurants/power-bowls", label: "Power Bowls in the Financial District — Grade A" },
                { href: "/restaurants/gan-hoo-bbq", label: "GAN-HOO BBQ in Flushing — Grade A" },
                { href: "/restaurants/la-sova", label: "La Sova in Kensington — Grade A" },
                { href: "/restaurants/bloom-cafe", label: "Bloom Cafe in Rosebank — Grade A" },
              ],
            },
          ]}
        />

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="mb-8 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Frequently asked questions
          </h2>
          <div className="space-y-0 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {GUIDE_FAQS.map((faq, i) => (
              <FAQItem
                key={i}
                question={faq.question}
                answer={faq.answer}
                isLast={i === GUIDE_FAQS.length - 1}
              />
            ))}
          </div>
        </section>

        <GuideReportNote>
          Closing time does not change the inspection rules. The citywide Grade A share, and which boroughs sit above or below it, is in the
        </GuideReportNote>
        <GuideCTA
          heading="Browse listings by borough"
          body="Open a borough hub and check the hours on the restaurant page. The grade on the listing is the NYC inspection record we have stored."
          primaryLabel="Healthy restaurants in Manhattan"
          primaryHref="/nyc/manhattan/healthy-restaurants"
          secondaryLabel="Healthy restaurants in Queens"
          secondaryHref="/nyc/queens/healthy-restaurants"
        />
      </div>
        <AboutThisData variant="guide" />
    </GuideLayout>
  )
}
