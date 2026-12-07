import { GRADE_PENDING_CSV_PATH, GRADE_PENDING_OPEN_DATA_UNAVAILABLE } from "@/content/grade-pending-guide"
import { getGradePendingOpenData, gradePendingBoroughCsv } from "@/lib/grade-pending-open-data"

// A literal, so Next can read the segment config. Same interval as the guide.
export const revalidate = 86400

export async function GET() {
  const data = await getGradePendingOpenData()
  const csv = data ? gradePendingBoroughCsv(data) : null
  if (!csv) {
    return new Response(`${GRADE_PENDING_OPEN_DATA_UNAVAILABLE}\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=300",
      },
    })
  }
  const filename = GRADE_PENDING_CSV_PATH.slice(GRADE_PENDING_CSV_PATH.lastIndexOf("/") + 1)
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  })
}
