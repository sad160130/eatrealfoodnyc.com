import { getClosuresReport } from "@/lib/restaurant-closures-load"
import { closuresCsv } from "@/lib/restaurant-closures"

// A literal, so Next can read the segment config. Same interval as CLOSURES_REVALIDATE_SECONDS.
export const revalidate = 86400

export async function GET() {
  const report = await getClosuresReport()
  return new Response(closuresCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"nyc-restaurant-closures.csv\"",
    },
  })
}
