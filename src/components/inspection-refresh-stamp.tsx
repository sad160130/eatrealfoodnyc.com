import { DOHMH_DATASET_URL } from "@/lib/restaurant-closures"
import {
  DOHMH_DATASET_ID,
  inspectionRefreshAllowedOnPath,
  inspectionRefreshStampText,
  loadInspectionRefreshDate,
} from "@/lib/inspection-refresh"

export default async function InspectionRefreshStamp({ path }: { path: string }) {
  if (!inspectionRefreshAllowedOnPath(path)) return null
  let date: Date | null = null
  try {
    date = await loadInspectionRefreshDate()
  } catch {
    return null
  }
  const text = inspectionRefreshStampText(date)
  if (!text || !date) return null
  return (
    <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)", maxWidth: "62ch" }}>
      <time dateTime={date.toISOString().slice(0, 10)}>{text}</time>
      {" from NYC Open Data "}
      <a
        href={DOHMH_DATASET_URL}
        className="underline underline-offset-2"
        style={{ color: "var(--color-jade)" }}
        rel="noopener"
      >
        {DOHMH_DATASET_ID}
      </a>
      .
    </p>
  )
}
