import { OPEN_GMAIL_HREF, OPEN_GMAIL_LABEL, OPEN_GMAIL_NOTE } from "@/lib/open-gmail"

export default function OpenGmailButton({ tone = "light" }: { tone?: "light" | "dark" }) {
  const dark = tone === "dark"
  return (
    <div className="mt-4">
      <a
        href={OPEN_GMAIL_HREF}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 items-center rounded-md px-5 text-sm font-semibold"
        style={{
          backgroundColor: dark ? "var(--color-cream)" : "var(--color-forest)",
          color: dark ? "var(--color-forest)" : "var(--color-cream)",
        }}
      >
        {OPEN_GMAIL_LABEL}
      </a>
      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: dark ? "rgba(248, 246, 241, 0.62)" : "var(--color-muted)" }}
      >
        {OPEN_GMAIL_NOTE}
      </p>
    </div>
  )
}
