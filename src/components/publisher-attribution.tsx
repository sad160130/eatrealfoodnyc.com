/**
 * Plain server-rendered publisher and official-source line.
 * Native anchors keep the team and editorial-standards links in the initial HTML.
 */
export default function PublisherAttribution({ className = "" }: { className?: string }) {
  return (
    <p
      className={`mt-4 text-sm leading-relaxed ${className}`.trim()}
      style={{ maxWidth: "62ch", color: "var(--color-muted)" }}
    >
      Published by Eat Real Food NYC, maintained by{" "}
      <a
        href="/about/team"
        className="font-semibold underline underline-offset-4"
        style={{ color: "var(--color-jade)" }}
      >
        Snket Desai and Rohan Kadam
      </a>
      , using official NYC Department of Health (DOHMH) restaurant inspection records. See our{" "}
      <a
        href="/about/editorial-standards"
        className="font-semibold underline underline-offset-4"
        style={{ color: "var(--color-jade)" }}
      >
        editorial standards
      </a>
      .
    </p>
  )
}
