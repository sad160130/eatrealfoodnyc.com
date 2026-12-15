// @expect-fail EL001 EL003 EL004 EL006 EL017
import Link from "next/link"

const FAQS = [
  { question: "What does a Grade A mean?", answer: "It means the kitchen did well — 13 points or fewer." },
]

export default function Page() {
  return (
    <main className="mx-auto max-w-4xl px-6">
      <h1>First heading</h1>
      <h1>Second heading</h1>
      <p className="mt-4 text-lg">
        The grade — an A — sits in the window. See the <Link href="/no-such-page">missing page</Link>.
      </p>
      <DataNote note="Counts by borough &mdash; latest file" />
      <EvidenceFigure src="/shot.webp" alt="Record" caption="Record" />
      {FAQS.map((faq) => <p key={faq.question}>{faq.answer}</p>)}
    </main>
  )
}
