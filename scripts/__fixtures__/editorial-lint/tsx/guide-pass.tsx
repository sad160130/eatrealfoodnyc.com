// @expect-pass EL001 EL003 EL004 EL006 EL014 EL017 EL002
import Link from "next/link"

const FAQS = [
  { question: "What does a Grade A mean?", answer: "It means the kitchen scored 13 points or fewer at its last graded visit." },
]

export default function Page() {
  const label = `Data as of ${"December 1, 2026"}`
  return (
    <main className="mx-auto max-w-4xl px-6">
      <GuideHero guide={guide} subtitle="The East Village has healthy restaurants with a Grade A. This page names them." />
      <p className="mt-4 text-lg">
        The <Link href="/about/team">team</Link> checks every grade against the{" "}
        <a href="https://www.nyc.gov/site/doh/services/restaurant-grades.page">city grade page</a>.
      </p>
      <EvidenceFigure
        src="/shot.webp"
        alt="City inspection record"
        caption="NYC Open Data record for a fixture restaurant"
        sourceUrl="https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
        capturedOn="2026-12-01"
      />
      <p>{label}, a plain line with a comma.</p>
      {FAQS.map((faq) => <p key={faq.question}>{faq.answer}</p>)}
    </main>
  )
}
