"use client"

import { useState } from "react"

export function CopyCitation({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle")

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus("copied")
      return
    } catch {
      // Some browsers deny the async clipboard API. The selection fallback still copies.
    }
    try {
      const area = document.createElement("textarea")
      area.value = text
      area.setAttribute("readonly", "")
      area.style.position = "fixed"
      area.style.left = "-9999px"
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand("copy")
      area.remove()
      setStatus(ok ? "copied" : "failed")
    } catch {
      setStatus("failed")
    }
  }

  const caption = status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : label

  return (
    <button
      type="button"
      onClick={copy}
      className="mt-3 h-9 rounded-md bg-forest px-3 text-sm font-semibold text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
    >
      {caption}
    </button>
  )
}
