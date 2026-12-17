import type { ReactNode } from "react"
import Link from "next/link"

const linkClass = "font-semibold text-jade hover:text-forest"
const prose = "mb-4 text-lg leading-relaxed text-gray-700"
const h2Class = "mb-6 text-3xl font-bold text-forest"
const h3Class = "mb-4 mt-10 text-2xl font-bold text-forest"
const serif = { fontFamily: "Georgia, serif" } as const

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
      {children}
    </a>
  )
}

function GuideTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-8 overflow-x-auto border" style={{ borderColor: "var(--hairline)", borderRadius: "4px", backgroundColor: "#fff" }}>
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-4 py-3 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t align-top" style={{ borderColor: "var(--hairline)" }}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-3 text-gray-700">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Review({
  title,
  opener,
  overview,
  bullets,
  record,
  bestFor,
  compares,
}: {
  title: string
  opener: string
  overview: ReactNode[]
  bullets: string[]
  record: ReactNode
  bestFor: string
  compares: string
}) {
  return (
    <section className="mb-12">
      <h3 className={h3Class} style={serif}>
        {title}
      </h3>
      <p className={prose}>
        <strong className="text-forest">{opener}</strong>
      </p>
      {overview.map((paragraph) => (
        <p key={String(paragraph).slice(0, 48)} className={prose}>
          {paragraph}
        </p>
      ))}
      <ul className="mb-6 list-disc space-y-2 pl-6 text-lg leading-relaxed text-gray-700">
        {bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
      <p className={prose}>{record}</p>
      <p className={prose}>
        <strong className="text-forest">Best for:</strong> {bestFor}
      </p>
      <p className={prose}>
        <strong className="text-forest">How it compares:</strong> {compares}
      </p>
    </section>
  )
}

function RecordLine({ place, href, label, children }: { place: string; href: string; label: string; children: ReactNode }) {
  return (
    <>
      <strong className="text-forest">Official NYC DOHMH record:</strong> {children} · {place} ·{" "}
      <Link href={href} className={linkClass}>
        {label}
      </Link>
    </>
  )
}

export default function CleanEatingManhattanGuide() {
  return (
    <>
      <p className={prose}>
        In this guide, we&apos;ll cover what &quot;clean eating&quot; can and cannot mean at a New York City restaurant, how the city&apos;s health inspection letter grades work, the seven features worth checking before you sit down, and a step-by-step way to choose. That is followed by a review of eight verified Grade A options in Manhattan, each checked against the official NYC Department of Health and Mental Hygiene (DOHMH) inspection file.
      </p>

      <section id="what-clean-eating-means" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          What clean eating means in NYC, and why inspection grades matter
        </h2>
        <p className={prose}>
          Clean eating has no legal definition. In practice, people use it to mean meals built mostly from whole or minimally processed foods: vegetables, fruit, legumes, whole grains, fish, lean protein, and simple fats, prepared without a long list of additives. Some diners add a diet rule on top, such as plant-based, gluten-free, dairy-free, or halal.
        </p>
        <p className={prose}>
          A restaurant menu can promise all of that. It cannot tell you what happens in the kitchen. That is where the city&apos;s letter grade comes in.
        </p>
        <p className={prose}>
          NYC DOHMH inspects restaurants for compliance with city and state food safety rules. According to the Department&apos;s own explainer, inspectors check food handling, food temperature, personal hygiene, facility and equipment maintenance, and vermin control. Each violation adds points, and <strong className="text-forest">the lower the score, the better</strong>. Since July 2010, restaurants have had to post the resulting letter where passers-by can see it.
        </p>
        <p className={prose}>Two things are true at the same time:</p>
        <ul className="mb-6 list-disc space-y-2 pl-6 text-lg leading-relaxed text-gray-700">
          <li>
            <strong className="text-forest">A grade is a food-safety record, not a nutrition rating.</strong> A Grade A kitchen can serve fried food, and a Grade B kitchen can serve an excellent salad. The letter says nothing about calories, sourcing, or whether the menu fits your diet.
          </li>
          <li>
            <strong className="text-forest">For clean eating, food safety is part of &quot;clean.&quot;</strong> Fresh, raw, and lightly cooked foods, the backbone of most clean-eating menus, are exactly the foods that depend on careful washing, cold holding, and clean surfaces. A salad is not cooked, so nothing kills what a dirty cutting board leaves behind.
          </li>
        </ul>
        <p className={prose}>
          Diet rules raise the stakes further. A gluten-free or dairy-free diner depends on the kitchen keeping ingredients apart, and a plant-based diner depends on clean prep surfaces shared with produce. None of that appears on a menu.
        </p>
        <p className={prose}>
          So the right way to choose is to read <strong className="text-forest">both</strong> signals: the menu for what you want to eat, and the inspection record for how the kitchen handles it.
        </p>
      </section>

      <section id="manhattan-by-the-numbers" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Manhattan by the numbers
        </h2>
        <p className={prose}>
          These first-party figures come from our published Manhattan restaurant data and the city file it matches. &quot;Published listings&quot; means restaurants in our directory, not every food business in Manhattan.
        </p>
        <ul className="mb-6 list-disc space-y-2 pl-6 text-lg leading-relaxed text-gray-700">
          <li>
            As of November 28, 2026, Manhattan had <strong className="text-forest">1,103</strong> published healthy-restaurant listings in <strong className="text-forest">28</strong> neighborhoods.
          </li>
          <li>
            <strong className="text-forest">786</strong> of those listings had a matched NYC DOHMH <strong className="text-forest">Grade A</strong>, <strong className="text-forest">68</strong> had a <strong className="text-forest">B</strong>, and <strong className="text-forest">12</strong> had a <strong className="text-forest">C</strong>. <strong className="text-forest">237</strong> had no matched letter, and a missing letter is never counted as an A.
          </li>
          <li>
            Among listings with a letter, <strong className="text-forest">786 of 866 (about 91%)</strong> hold an A. In the full city file, <strong className="text-forest">91.5%</strong> of letter-graded Manhattan restaurants hold an A, against <strong className="text-forest">90.2%</strong> citywide (record date November 13, 2026).
          </li>
          <li>
            The Manhattan listings include <strong className="text-forest">62</strong> tagged vegan, <strong className="text-forest">85</strong> tagged halal, and <strong className="text-forest">24</strong> tagged gluten-free. A tag is applied only when the restaurant identifies that way or has substantial menu coverage.
          </li>
        </ul>
        <p className={prose}>
          <strong className="text-forest">The score 13 cliff.</strong> A score of 13 is the last point of the A band, and 14 is the first point outside it. In our study of 2026 cycle initial inspections citywide (<strong className="text-forest">14,731</strong> inspections through November 23, 2026), <strong className="text-forest">1,904</strong> scored 12 and <strong className="text-forest">1,545</strong> scored 13. Only <strong className="text-forest">71</strong> scored 14 and <strong className="text-forest">54</strong> scored 15, before the count rose again to <strong className="text-forest">121</strong> at 16. Read that pattern carefully: many kitchens land just inside the A band, so a 13 and a 2 are both &quot;Grade A&quot; yet sit at opposite ends of it. The table describes counts. It does not explain why scores cluster.
        </p>
        <p className={prose}>
          <strong className="text-forest">Closures happen, and they are public.</strong> The city file records each &quot;Establishment Closed by DOHMH&quot; action. Citywide, November 2026 had <strong className="text-forest">20</strong> closure events across <strong className="text-forest">19</strong> restaurants as of the November 30 record date. The same file showed 18 reopening events that month, and the record keeps both dates.
        </p>

        <h3 className={h3Class} style={serif}>
          What critical violations mean
        </h3>
        <p className={prose}>DOHMH sorts violations into three risk levels, each with a minimum point value:</p>
        <ul className="mb-6 list-disc space-y-2 pl-6 text-lg leading-relaxed text-gray-700">
          <li>
            <strong className="text-forest">Public health hazard (at least 7 points):</strong> for example, failing to keep food at a safe temperature. If it cannot be corrected before the inspection ends, the Department may close the restaurant until it is fixed.
          </li>
          <li>
            <strong className="text-forest">Critical violation (at least 5 points):</strong> for example, serving raw food such as a salad without washing it properly first.
          </li>
          <li>
            <strong className="text-forest">General violation (at least 2 points):</strong> for example, cooking utensils not properly sanitized.
          </li>
        </ul>
        <p className={prose}>
          Inspectors add points for how extensive a problem is, on a condition level from 1 to 5. In the open-data file, public health hazards and critical violations both appear under <code>critical_flag = &quot;Critical&quot;</code>. Critical codes that show up in the Manhattan records reviewed for this guide include hot food not held at or above 140°F (02B), food-contact surfaces not properly washed and sanitized (06D), and evidence of pests (04L for mice, 04N for flies). When you read a record, the <strong className="text-forest">type</strong> of critical violation matters as much as the score.
        </p>

        <h3 className={h3Class} style={serif}>
          How to check a grade yourself
        </h3>
        <p className={prose}>
          You do not need a third-party site to confirm a grade. NYC Health publishes a search tool for restaurant inspection results (
          <Ext href="https://a816-health.nyc.gov/ABCEatsRestaurants/">https://a816-health.nyc.gov/ABCEatsRestaurants/</Ext>
          ), and the full record is open data in dataset <code>43nn-pn8j</code> on NYC Open Data. Each restaurant has a permanent ID called a CAMIS number. When you open a record, read five fields together:
        </p>
        <ul className="mb-6 list-disc space-y-2 pl-6 text-lg leading-relaxed text-gray-700">
          <li><code>inspection_date</code>: when the visit happened</li>
          <li><code>inspection_type</code>: initial, re-inspection, pre-permit, or another type (some types are scored but not graded)</li>
          <li><code>score</code>: total violation points (lower is better)</li>
          <li><code>grade</code>: the letter, if that visit produced one</li>
          <li><code>critical_flag</code>: whether each cited violation was critical</li>
        </ul>
        <p className={prose}>
          A record can show a newer, ungraded visit after the graded one. That is normal. The letter in the window comes from the latest <strong className="text-forest">graded</strong> inspection.
        </p>
      </section>

      <section id="seven-features" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Seven features to look for in a clean-eating NYC restaurant
        </h2>
        <ol className="list-decimal space-y-3 pl-6 text-lg leading-relaxed text-gray-700">
          <li>
            <strong className="text-forest">A posted letter grade you can match to a date.</strong> Look for the card in the window, then confirm the same letter and date in the official record. The card shows the result of a specific inspection, not a permanent status.
          </li>
          <li>
            <strong className="text-forest">A recent graded inspection.</strong> The city&apos;s inspection cycle can run up to about 13 months, according to a 2014 audit by the NYC Comptroller. A grade from last month tells you more than one from last year.
          </li>
          <li>
            <strong className="text-forest">A score low in the band, not just an A.</strong> A score of 2 and a score of 13 earn the same letter. If two options suit you equally, the lower score is the stronger record.
          </li>
          <li>
            <strong className="text-forest">No repeat pattern of the same critical violation.</strong> One temperature or sanitizing citation fixed on re-inspection is different from the same pest or holding violation appearing visit after visit.
          </li>
          <li>
            <strong className="text-forest">Clear diet labeling.</strong> Look for a menu that names vegan, gluten-free, or dairy-free dishes explicitly, or a dedicated kitchen for your restriction. Remember that a health grade does not measure cross-contact. Ask directly if you have an allergy or celiac disease.
          </li>
          <li>
            <strong className="text-forest">Whole-food menu structure.</strong> Vegetables and legumes as main dishes rather than garnish, visible cooking methods (grilled, steamed, roasted, raw), sauces and dressings you can control, and grain or protein choices you can swap. A short menu that names its ingredients plainly is usually easier to eat well from than a long one built on sauces and fried sides.
          </li>
          <li>
            <strong className="text-forest">A format that fits how you&apos;ll eat.</strong> A weekday lunch counter, an all-day café, and a dinner-only dining room suit different routines. Hours, seating style, and neighborhood decide whether a &quot;great&quot; place works for you.
          </li>
        </ol>
      </section>

      <section id="grade-comparison" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          NYC DOHMH grades compared: A vs B vs C vs Grade Pending
        </h2>
        <GuideTable
          headers={["Status in the window", "Score range", "When it is issued", "What happens next", "What to check"]}
          rows={[
            [
              <strong key="a" className="text-forest">Grade A</strong>,
              "0 to 13 points",
              <>On the initial inspection <strong className="text-forest">or</strong> the re-inspection in a cycle</>,
              "Card posted right away. The next unannounced inspection comes in a later cycle.",
              "Inspection date, exact score, and any critical violation on that visit",
            ],
            [
              <strong key="b" className="text-forest">Grade B</strong>,
              "14 to 27 points",
              "Only on a re-inspection. An initial score of 14+ is scored but not graded.",
              "Re-inspection is unannounced, typically within a month of the initial visit.",
              "Which violations drove the points, and whether they repeat",
            ],
            [
              <strong key="c" className="text-forest">Grade C</strong>,
              "28+ points",
              "Only on a re-inspection",
              "After a very poor re-inspection, the Department may keep inspecting roughly monthly until the score falls below 28, or close the restaurant for serious and persistent violations.",
              "Closure or reopening actions in the record",
            ],
            [
              <strong key="p" className="text-forest">Grade Pending</strong>,
              "14+ on a re-inspection (the letter is under appeal)",
              <>Restaurant gets the letter card <strong className="text-forest">and</strong> a Grade Pending card. It may post either until its hearing at the OATH Health Tribunal.</>,
              "The final letter follows the hearing.",
              <>The underlying re-inspection score in the open-data record (<code>Z</code> = pending; <code>P</code> = pending on reopening after a closure)</>,
            ],
            [
              <strong key="n" className="text-forest">Not Yet Graded</strong>,
              "n/a",
              "Before a restaurant's first graded inspection",
              "Listed as Not Yet Graded by DOHMH",
              "Opening date and the pre-permit inspection, if any",
            ],
          ]}
        />
        <p className={prose}>
          A restaurant has two chances to earn an A each cycle. That is why some Grade A cards are earned on a re-inspection after a higher initial score, which is visible in the public record. An A earned that way is still an A: the unannounced second visit scored 13 or less. Still, it is worth knowing which violations the first visit found, especially pest or temperature problems, and whether the same codes appear again on the re-inspection. Read the initial and the re-inspection together, and the letter becomes a short history rather than a single snapshot.
        </p>
      </section>

      <section id="how-to-choose" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          How to choose: a five-step framework
        </h2>
        <ol className="list-decimal space-y-3 pl-6 text-lg leading-relaxed text-gray-700">
          <li>
            <strong className="text-forest">Define the meal first.</strong> Write down the diet rule (plant-based, gluten-free, dairy-free, halal, high-protein) and the format (quick lunch, sit-down dinner, morning juice). This removes most options before safety even enters the picture.
          </li>
          <li>
            <strong className="text-forest">Filter to a current Grade A.</strong> Use a list built from the official city file and look for an inspection date within roughly the last year. Treat &quot;no letter&quot; as unknown, not as A.
          </li>
          <li>
            <strong className="text-forest">Read the score and the violations, not just the letter.</strong> Open the official record. Note the score and whether the latest visit had a critical violation. Prefer kitchens without repeat pest or temperature citations.
          </li>
          <li>
            <strong className="text-forest">Check the menu against the seven features.</strong> Confirm explicit diet labeling, whole-food mains, and control over sauces and portions. If you have an allergy, call ahead. The grade will not answer cross-contact questions.
          </li>
          <li>
            <strong className="text-forest">Confirm logistics last.</strong> Hours, reservations, and seating. A dinner-only room will not solve a Tuesday lunch.
          </li>
        </ol>
      </section>

      <section id="eight-verified-grade-a-options" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Eight verified Grade A options in Manhattan
        </h2>
        <p className={prose}>
          Each row was checked against NYC Open Data on December 2, 2026. It shows the latest graded inspection.
        </p>
        <GuideTable
          headers={["Restaurant", "Neighborhood", "Niche", "Official NYC DOHMH Grade & Score", "Inspection Date", "Best For", "Not Ideal For"]}
          rows={[
            ["Dirt Candy", "Lower East Side", "Vegetable-forward sit-down", "A · 7", "Nov 12, 2025", "Plant-based dinners", "Lunch, Sundays and Mondays"],
            ["Beyond Sushi", "Midtown", "Plant-based, dairy-free sushi", "A · 5", "Jun 30, 2026", "Dairy-free and vegan diners", "Diners who want fish-based sushi"],
            ["Senza Gluten by Jemiko", "Hell's Kitchen", "Dedicated gluten-free Italian", "A · 7", "Mar 26, 2026", "Gluten-free dinners, weekend lunch", "Weekday lunch, Mondays"],
            ["Power Bowls", "Financial District", "Whole-food bowls", "A · 9", "Jul 7, 2025", "Weekday lunch downtown", "Weekends and dinner"],
            ["Shukette", "Chelsea", "Middle Eastern / Mediterranean", "A · 11", "May 5, 2025", "Evening meals, halal-tagged menu", "Lunch; diners who want a recent inspection"],
            ["Westville Chelsea", "Greenwich Village (88 7th Ave)", "Whole-food fine-casual", "A · 13", "Jul 22, 2026", "Weekend brunch, all-day casual meals", "Diners who want a low score in the band"],
            ["Green Mandala (Kips Bay)", "Kips Bay", "Juice and smoothie shop", "A · 2", "Mar 18, 2026", "Early breakfast, juice", "Sit-down meals, evenings after 7 PM"],
            ["Lure Fishbar", "SoHo", "Seafood / high-protein", "A · 12", "Mar 25, 2026", "High-protein seafood meals", "Vegan and vegetarian diners"],
          ]}
        />
      </section>

      <section id="reviews" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Reviews
        </h2>
        <Review
          title="1. Dirt Candy"
          opener="Dirt Candy is a vegetable-forward, sit-down vegetarian restaurant suited for plant-based diners planning a special dinner."
          overview={[
            "Dirt Candy is at 86 Allen St on the Lower East Side. The city file lists its cuisine as Vegetarian, and its listing carries a vegan tag. Google reviewers quoted on the listing describe a multi-course, seasonal vegetable menu.",
            "It serves dinner only: Tuesday to Saturday, 5:30 to 10:30 PM.",
          ]}
          bullets={[
            "Vegetarian cuisine, vegan tag",
            "4.5 stars from 1,515 Google reviews",
            "9.4 points below the 16.4 Lower East Side average (32 graded listings)",
            "Prior graded visit: A, score 9 (March 12, 2024)",
          ]}
          record={
            <RecordLine place="Lower East Side" href="/restaurants/dirt-candy" label="Dirt Candy listing">
              Grade A, score 7, inspected November 12, 2025
            </RecordLine>
          }
          bestFor="plant-based diners who want an occasion-style dinner."
          compares="The NYC DOHMH inspection on November 12, 2025 recorded one critical violation (06D, sanitizing food-contact surfaces) and one general violation. Its listed hours exclude lunch, Sunday, and Monday."
        />
        <Review
          title="2. Beyond Sushi"
          opener="Beyond Sushi is a plant-based, dairy-free sushi restaurant suited for vegan diners in Midtown."
          overview={[
            "This location is at 134 W 37th St. The city file lists its cuisine as Vegan, and its listing is tagged dairy-free, vegan, and vegetarian.",
            "It is open daily from 11:30 AM to 9:30 PM (10:30 PM on Friday and Saturday).",
          ]}
          bullets={[
            "Dairy-free, vegan, and vegetarian tags",
            "4.6 stars from 3,312 Google reviews",
            "10.3 points below the 15.3 average for graded vegan listings (44)",
            "Lunch and dinner, seven days",
          ]}
          record={
            <RecordLine place="Midtown" href="/restaurants/beyond-sushi-midtown-mn" label="Beyond Sushi listing">
              Grade A, score 5, inspected June 30, 2026
            </RecordLine>
          }
          bestFor="dairy-free and vegan diners who want sushi near Midtown offices."
          compares="The NYC DOHMH inspection on June 30, 2026 recorded no critical violations and two general ones. An initial inspection on October 8, 2024 scored 18 and was not graded. The menu is plant-based, with no fish."
        />
        <Review
          title="3. Senza Gluten by Jemiko"
          opener="Senza Gluten by Jemiko is a dedicated, gluten-free Italian restaurant suited for diners with celiac disease or gluten intolerance."
          overview={[
            "This location is at 626 10th Ave in Hell's Kitchen. The city file lists it as Italian. The listing name says \"100% Gluten Free Restaurant,\" and the listing notes that a health grade does not measure cross-contact.",
            "It is open Tuesday to Friday, 4 to 11 PM, and from 11 AM on weekends. It is closed Monday.",
          ]}
          bullets={[
            "Gluten-free tag and all-gluten-free name",
            "4.6 stars from 453 Google reviews",
            "8.9 points below the 15.9 Hell's Kitchen average (59 graded listings)",
            "Weekend lunch",
          ]}
          record={
            <RecordLine place="Hell's Kitchen" href="/restaurants/senza-gluten-by-jemiko-100-gluten-free-restaurant" label="Senza Gluten by Jemiko listing">
              Grade A, score 7, inspected March 26, 2026
            </RecordLine>
          }
          bestFor="gluten-free diners who want a full Italian menu."
          compares="The NYC DOHMH inspection on March 26, 2026 recorded one critical violation (06D) and one general violation. Its listed hours exclude weekday lunch and Mondays."
        />
        <Review
          title="4. Power Bowls"
          opener="Power Bowls is a fast-casual, whole-food bowl counter suited for Financial District office workers."
          overview={[
            "Power Bowls is at 29 John St. The city file lists its cuisine as Korean, and its listing is tagged low-calorie and whole-foods.",
            "It is open Monday to Friday, 11 AM to 7:30 PM, and closed on weekends.",
          ]}
          bullets={[
            "Low-calorie and whole-foods tags",
            "5.0 stars from 100 Google reviews",
            "4.9 points below the 13.9 FiDi average (44 graded listings)",
            "Built for weekday lunch",
          ]}
          record={
            <RecordLine place="Financial District" href="/restaurants/power-bowls" label="Power Bowls listing">
              Grade A, score 9, inspected July 7, 2025
            </RecordLine>
          }
          bestFor="a quick, whole-food weekday lunch downtown."
          compares="The NYC DOHMH pre-permit inspection on July 7, 2025 recorded one critical violation (02B, hot holding below 140°F) and one general violation. It is the only inspection on file."
        />
        <Review
          title="5. Shukette"
          opener="Shukette is a dinner-only, halal-tagged Middle Eastern restaurant suited for diners who want a Mediterranean-style evening meal."
          overview={[
            "Shukette is at 230 9th Ave in Chelsea. The city file lists its cuisine as Middle Eastern, and its listing is tagged halal.",
            "It opens at 5 PM Monday to Saturday and at 4 PM on Sunday.",
          ]}
          bullets={[
            "Halal tag",
            "4.8 stars from 3,406 Google reviews, the largest base here",
            "0.8 points below the 11.8 average for graded Middle Eastern listings (13)",
            "Open every evening",
          ]}
          record={
            <RecordLine place="Chelsea" href="/restaurants/shukette" label="Shukette listing">
              Grade A, score 11, inspected May 5, 2025
            </RecordLine>
          }
          bestFor="Middle Eastern dinners from a halal-tagged menu, any night."
          compares="The NYC DOHMH inspection on May 5, 2025 recorded one critical violation (02B) and two general violations. It is the oldest graded inspection in this guide, and there is no lunch."
        />
        <Review
          title="6. Westville Chelsea"
          opener="Westville Chelsea is a casual, all-day whole-food restaurant suited for weekday meals and weekend brunch."
          overview={[
            "This Westville is at 88 7th Ave and is listed under Greenwich Village. The city file lists its cuisine as Californian, and its listing is tagged whole-foods.",
            "Weekdays run 11:30 AM to 10 PM. Weekends have brunch from 10 AM to 4 PM and dinner from 5 to 10 PM.",
          ]}
          bullets={[
            "Whole-foods tag",
            "4.5 stars from 1,819 Google reviews",
            "Weekend brunch",
            "Open seven days",
          ]}
          record={
            <RecordLine place="Greenwich Village" href="/restaurants/westville-chelsea" label="Westville Chelsea listing">
              Grade A, score 13, inspected July 22, 2026 (re-inspection)
            </RecordLine>
          }
          bestFor="weekend brunch or a casual weekday meal."
          compares="The NYC DOHMH re-inspection on July 22, 2026 earned the A at 13, the last point of the band, with two critical violations (06D, 02B). The November 25, 2025 initial inspection scored 20, including pest-related critical violations, and was not graded."
        />
        <Review
          title="7. Green Mandala (Kips Bay)"
          opener="Green Mandala is a seven-day, early-opening juice and smoothie shop suited for low-calorie breakfasts."
          overview={[
            "This Green Mandala is at 240 E 28th St. The city file lists it as \"Juice, Smoothies, Fruit Salads,\" and its listing is tagged whole-foods and low-calorie.",
            "It is open 7 AM to 7 PM daily.",
          ]}
          bullets={[
            "Whole-foods and low-calorie tags",
            "5.0 stars from 227 Google reviews",
            "14.2 points below the 16.2 Kips Bay average (23 graded listings)",
            "Opens at 7 AM",
          ]}
          record={
            <RecordLine place="Kips Bay" href="/restaurants/green-mandala-kips" label="Green Mandala listing">
              Grade A, score 2, inspected March 18, 2026
            </RecordLine>
          }
          bestFor="juice, smoothies, and a light breakfast before work."
          compares="The NYC DOHMH inspection on March 18, 2026 recorded one general violation and no critical ones, the lowest score here. It is a juice shop, not a sit-down restaurant, and it closes at 7 PM."
        />
        <Review
          title="8. Lure Fishbar"
          opener="Lure Fishbar is an all-day, seafood-focused restaurant suited for high-protein diners in SoHo."
          overview={[
            "Lure Fishbar is at 142 Mercer St. The city file lists its cuisine as Seafood, and its listing carries no diet tag.",
            "It is open 11:30 AM to 11 PM daily (10 PM Sunday).",
          ]}
          bullets={[
            "Seafood for protein-focused meals",
            "4.4 stars from 2,160 Google reviews",
            "0.3 points below the 12.3 SoHo average (47 graded listings)",
            "Lunch and dinner, seven days",
          ]}
          record={
            <RecordLine place="SoHo" href="/restaurants/lure-fishbar" label="Lure Fishbar listing">
              Grade A, score 12, inspected March 25, 2026
            </RecordLine>
          }
          bestFor="high-protein seafood lunches and dinners."
          compares="The NYC DOHMH inspection on March 25, 2026 recorded one critical violation (04N, flies) and two general violations. An ungraded Inter-Agency Task Force inspection on October 17, 2026 recorded none. The menu does not suit plant-based diners."
        />
      </section>

      <section id="decision-table" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Decision table: match the restaurant to your goal
        </h2>
        <GuideTable
          headers={["Your diet or dining goal", "Start with", "Why"]}
          rows={[
            ["Plant-based, special occasion", "Dirt Candy", "Vegetarian sit-down, vegan tag, dinner only"],
            ["Vegan or dairy-free, any day", "Beyond Sushi", "Dairy-free tag, 0 critical violations on last visit"],
            ["Celiac or gluten-free", "Senza Gluten by Jemiko", "Dedicated gluten-free name and tag"],
            ["Quick weekday lunch downtown", "Power Bowls", "Whole-food bowls, weekday hours"],
            ["Mediterranean-style dinner, halal-tagged", "Shukette", "Middle Eastern menu, open every evening"],
            ["Casual all-day meal or brunch", "Westville Chelsea", "Whole-foods tag, weekend brunch"],
            ["Breakfast, juice, low-calorie", "Green Mandala (Kips Bay)", "Score 2, opens 7 AM"],
            ["High-protein seafood", "Lure Fishbar", "Seafood cuisine, lunch and dinner daily"],
          ]}
        />
      </section>

      <section id="trade-offs" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Real trade-offs
        </h2>
        <p className={prose}>
          <strong className="text-forest">Fast-casual vs. sit-down.</strong> Counters and juice shops (Power Bowls, Green Mandala) fit a weekday routine and a quick, single-portion order. Sit-down rooms (Dirt Candy, Shukette, Lure Fishbar) suit a longer meal and fixed dinner or lunch hours. At any sit-down restaurant, plated dishes often arrive with sauces and sides already chosen, so ask for dressings on the side.
        </p>
        <p className={prose}>
          <strong className="text-forest">Organic sourcing vs. price.</strong> Sourcing claims such as organic, local, or grass-fed can raise menu prices, and a restaurant&apos;s claim is not the same as a certified label. The city&apos;s inspection does not verify sourcing claims. Decide which claims matter to you and ask about them directly.
        </p>
        <p className={prose}>
          <strong className="text-forest">Dedicated kitchen vs. a menu with options.</strong> A dedicated gluten-free or fully plant-based kitchen removes most cross-contact questions. A mixed menu offers more variety for a group, but you need to ask how restricted dishes are prepared. The inspection grade answers neither question.
        </p>
        <p className={prose}>
          <strong className="text-forest">Hours and neighborhood.</strong> Four of the eight are closed at least one full day a week or serve dinner only, and one closes at 7 PM. The best paper option is the one that is open where and when you actually eat.
        </p>
        <p className={prose}>
          <strong className="text-forest">Inspection recency.</strong> Grades in this guide range from May 2025 to July 2026. An older A is not a worse A, but it is older information. If two options fit equally, the more recent and lower-scoring record is the stronger signal. Check the official record again on the day you go.
        </p>
      </section>

      <section id="next-step" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Next step
        </h2>
        <p className={prose}>
          If you want more choices beyond these eight, the{" "}
          <Link href="/nyc/manhattan/grade-a-restaurants" className={linkClass}>
            Grade A restaurants in Manhattan
          </Link>{" "}
          list is built from the same city file. To weigh grades against menu labels, read{" "}
          <Link href="/guides/how-a-dietitian-reads-nyc-restaurant-grades" className={linkClass}>
            How a dietitian reads NYC restaurant grades
          </Link>
          .
        </p>
      </section>

      <section id="sources" className="mb-16 scroll-mt-24">
        <h2 className={h2Class} style={serif}>
          Sources
        </h2>
        <ul className="list-disc space-y-3 pl-6 text-lg leading-relaxed text-gray-700">
          <li>
            NYC Department of Health and Mental Hygiene, &quot;How We Score and Grade&quot; (3/2012):{" "}
            <Ext href="https://www.nyc.gov/assets/doh/downloads/pdf/rii/restaurant-grading-faq.pdf">
              https://www.nyc.gov/assets/doh/downloads/pdf/rii/restaurant-grading-faq.pdf
            </Ext>
          </li>
          <li>
            NYC Health, Letter Grading for Restaurants:{" "}
            <Ext href="https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page">
              https://www.nyc.gov/site/doh/business/food-operators/letter-grading-for-restaurants.page
            </Ext>
          </li>
          <li>
            NYC Open Data, DOHMH New York City Restaurant Inspection Results (dataset <code>43nn-pn8j</code>), record date December 1, 2026:{" "}
            <Ext href="https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j">
              https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j
            </Ext>
          </li>
          <li>
            Office of the New York City Comptroller, Audit MJ14-058A (inspection cycle of up to 13 months):{" "}
            <Ext href="https://comptroller.nyc.gov/wp-content/uploads/documents/MJ14_058A.pdf">
              https://comptroller.nyc.gov/wp-content/uploads/documents/MJ14_058A.pdf
            </Ext>
          </li>
          <li>
            The score 13 cliff in 2026 NYC initial inspections (computed 2026-11-25):{" "}
            <Link href="/data/nyc-restaurant-score-13-cliff" className={linkClass}>
              https://www.eatrealfoodnyc.com/data/nyc-restaurant-score-13-cliff
            </Link>
          </li>
          <li>
            NYC restaurant closures (record date November 30, 2026):{" "}
            <Link href="/data/nyc-restaurant-closures" className={linkClass}>
              https://www.eatrealfoodnyc.com/data/nyc-restaurant-closures
            </Link>
          </li>
          <li>
            Manhattan healthy-restaurant counts (data as of November 28, 2026):{" "}
            <Link href="/nyc/manhattan/healthy-restaurants" className={linkClass}>
              https://www.eatrealfoodnyc.com/nyc/manhattan/healthy-restaurants
            </Link>
          </li>
        </ul>
      </section>
    </>
  )
}
