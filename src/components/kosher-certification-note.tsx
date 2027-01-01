import { kosherCertification } from "@/data/kosher-certifications"

export default function KosherCertificationNote({
  slug,
  className,
}: {
  slug: string
  className?: string
}) {
  const cert = kosherCertification(slug)
  if (!cert) return null
  return (
    <p className={className ?? "mt-2 text-sm"} style={{ color: "var(--color-text)" }}>
      Kosher certification: {cert.agency}{" "}
      (
      <a
        href={cert.sourceUrl}
        className="underline underline-offset-2"
        style={{ color: "var(--color-jade)" }}
        rel="noopener noreferrer"
      >
        source
      </a>
      ).
    </p>
  )
}
