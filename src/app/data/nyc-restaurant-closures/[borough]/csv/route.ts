import { notFound } from "next/navigation"
import { getClosuresReport } from "@/lib/restaurant-closures-load"
import { closureBoroughFromSlug, closuresBoroughCsv } from "@/lib/restaurant-closures"
import { boroughToSlug } from "@/lib/utils"

// A literal, so Next can read the segment config. Same interval as CLOSURES_REVALIDATE_SECONDS.
export const revalidate = 86400

export async function GET(_request: Request, { params }: { params: Promise<{ borough: string }> }) {
  const { borough: slug } = await params
  const borough = closureBoroughFromSlug(slug)
  if (!borough) notFound()
  const report = await getClosuresReport()
  const filename = `nyc-restaurant-closures-${boroughToSlug(borough)}.csv`
  return new Response(closuresBoroughCsv(report, borough), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  })
}
