import Link from "next/link"
import { isHostKitchenPermit } from "@/lib/host-kitchen"

export function HostKitchenMention({
  restaurants,
}: {
  restaurants: Array<{
    name: string
    slug: string
    neighborhood: string | null
    inspection_attribution?: string | null
    inspection_permit_dba?: string | null
  }>
}) {
  const rows = restaurants.filter((row) => isHostKitchenPermit(row.inspection_attribution))
  if (rows.length === 0) return null
  return (
    <div className="mt-4 space-y-2 text-base leading-relaxed" style={{ maxWidth: "62ch", color: "var(--color-text)" }}>
      {rows.map((row) => (
        <p key={row.slug}>
          <Link
            href={`/restaurants/${row.slug}`}
            className="underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            {row.name}
            {row.neighborhood ? ` in ${row.neighborhood}` : ""}
          </Link>{" "}
          cooks at {row.inspection_permit_dba ? `${row.inspection_permit_dba}'s kitchen` : "a host kitchen"} and is
          inspected under that host kitchen permit. The letter on this listing is the permit holder&apos;s grade.
        </p>
      ))}
    </div>
  )
}
