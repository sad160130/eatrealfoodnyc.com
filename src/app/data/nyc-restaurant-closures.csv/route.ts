import { getClosuresReport } from "@/lib/restaurant-closures-load"
import { closuresCsv, closuresUnavailableResponse } from "@/lib/restaurant-closures"

// A literal, so Next can read the segment config. Same interval as CLOSURES_REVALIDATE_SECONDS.
export const revalidate = 86400

export async function GET() {
  const view = await getClosuresReport()
  if (!view.available) return closuresUnavailableResponse()
  return new Response(closuresCsv(view.report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"nyc-restaurant-closures.csv\"",
    },
  })
}
