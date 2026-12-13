"use client"

import { useEffect, useRef } from "react"

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"

type TurnstileApi = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<void> | null = null

function loadTurnstile(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const found = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)
    const script = found ?? document.createElement("script")
    const finish = () => {
      if (window.turnstile) resolve()
      else reject(new Error("turnstile missing"))
    }
    script.addEventListener("load", finish, { once: true })
    script.addEventListener("error", () => reject(new Error("turnstile script failed")), { once: true })
    if (!found) {
      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    } else if (window.turnstile) {
      resolve()
    }
  })
  return scriptPromise
}

/**
 * Managed Turnstile widget. Renders nothing and does not load the script when
 * the public site key is absent. The token is submitted as cf-turnstile-response.
 */
export default function NewsletterTurnstile({
  tone,
  compact,
  resetSignal,
}: {
  tone: "light" | "dark"
  compact: boolean
  resetSignal: number
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? ""
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const widgetId = useRef<string | null>(null)
  const resetSignalRef = useRef(resetSignal)

  useEffect(() => {
    if (!siteKey || !containerRef.current) return
    let cancelled = false
    loadTurnstile()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile || widgetId.current) return
        widgetId.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: tone === "dark" ? "dark" : "light",
          size: compact || tone === "dark" ? "compact" : "normal",
          "response-field": false,
          callback: (token: string) => {
            if (inputRef.current) inputRef.current.value = token
          },
          "expired-callback": () => {
            if (inputRef.current) inputRef.current.value = ""
          },
          "error-callback": () => {
            if (inputRef.current) inputRef.current.value = ""
          },
        })
      })
      .catch(() => {
        scriptPromise = null
      })
    return () => {
      cancelled = true
      if (widgetId.current && window.turnstile) {
        window.turnstile.remove(widgetId.current)
        widgetId.current = null
      }
    }
  }, [siteKey, tone, compact])

  useEffect(() => {
    if (resetSignal === resetSignalRef.current) return
    resetSignalRef.current = resetSignal
    if (inputRef.current) inputRef.current.value = ""
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current)
  }, [resetSignal])

  if (!siteKey) return null

  return (
    <div className="mt-3">
      <div ref={containerRef} />
      <input ref={inputRef} type="hidden" name="cf-turnstile-response" defaultValue="" />
    </div>
  )
}
