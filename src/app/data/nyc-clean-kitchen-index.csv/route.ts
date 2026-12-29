import { cleanKitchenCsv } from "@/lib/clean-kitchen-index"
import { loadCleanKitchenIndex } from "@/lib/clean-kitchen-index-load"

// Same 24-hour window as the HTML page and the shared loader cache key.
export const revalidate = 86400

export async function GET() {
  const index = await loadCleanKitchenIndex()
  return new Response(cleanKitchenCsv(index), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"nyc-clean-kitchen-index.csv\"",
    },
  })
}
