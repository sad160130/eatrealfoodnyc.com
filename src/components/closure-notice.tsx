import {
  closureNoticeSourceLabel,
  closureNoticeSourceUrl,
  closureNoticeText,
} from "@/lib/closure-status"

export default function ClosureNotice({
  name,
  camis,
  closureDate,
  checkedOn,
}: {
  name: string
  camis?: string | null
  closureDate: string
  checkedOn: string
}) {
  const text = closureNoticeText(closureDate, checkedOn)
  if (!text) return null
  const href = closureNoticeSourceUrl({ name, camis })
  const label = closureNoticeSourceLabel(camis)
  return (
    <p
      className="mt-4 border px-4 py-3 text-base leading-relaxed"
      style={{ maxWidth: "62ch", borderColor: "var(--hairline)", backgroundColor: "#fff", color: "var(--color-text)" }}
      role="status"
    >
      {text}{" "}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2"
        style={{ color: "var(--color-jade)" }}
      >
        {label}
      </a>
      .
    </p>
  )
}
