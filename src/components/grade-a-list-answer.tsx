import type { ReactNode } from "react"
import { gradeAListingUrl, type GradeAAnswerPart } from "@/lib/grade-a-faq"

const linkClass = "underline underline-offset-4"
const linkStyle = { color: "var(--color-jade)" }

/** Visible text stays the plain answer. URLs and listing names become links. */
function linkUrls(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const re = /https:\/\/[^\s]+/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = re.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    let url = match[0]
    let trail = ""
    const trailing = url.match(/[.,);]+$/)
    if (trailing) {
      trail = trailing[0]
      url = url.slice(0, -trail.length)
    }
    nodes.push(
      <a key={`${match.index}-${url}`} href={url} className={linkClass} style={linkStyle}>
        {url}
      </a>,
    )
    if (trail) nodes.push(trail)
    last = match.index + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function GradeAListAnswer({ parts }: { parts: GradeAAnswerPart[] }) {
  return (
    <>
      {parts.map((part, index) => {
        if (part.kind === "text") return <span key={index}>{linkUrls(part.text)}</span>
        const url = gradeAListingUrl(part.listing.path)
        const date = part.listing.inspectionDate ?? "no inspection date on file"
        return (
          <span key={index}>
            {url ? (
              <a href={url} className={linkClass} style={linkStyle}>{part.listing.name}</a>
            ) : (
              part.listing.name
            )}
            {" (latest inspection "}
            {date}
            {url ? (
              <>
                {"; "}
                <a href={url} className={linkClass} style={linkStyle}>{url}</a>
              </>
            ) : null}
            {")"}
          </span>
        )
      })}
    </>
  )
}
