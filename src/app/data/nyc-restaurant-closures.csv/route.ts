import { getClosuresReport } from "@/lib/restaurant-closures-load"
import { CLOSURES_REVALIDATE_SECONDS, closuresCsv } from "@/lib/restaurant-closures"

export const revalidate = CLOSURES_REVALIDATE_SECONDS

export async function GET() {
  const report = await getClosuresReport()
  return new Response(closuresCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"nyc-restaurant-closures.csv\"",
    },
  })
}
