"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { track } from "@vercel/analytics"
import OpenGmailButton from "@/components/open-gmail-button"
import { CLAIM_DIET_TAGS, CLAIM_FIXES } from "@/lib/claim-submission"
import { normalizeClaimRef } from "@/lib/claim-ref"
import { persistClaimRef, readClaimRef } from "@/lib/claim-ref-browser"
import { CLAIM_HONEYPOT_FIELD, repairFormStartedAt } from "@/lib/form-trap"

type Match = { slug: string; name: string; neighborhood: string | null }

export default function ClaimForm({
  restaurantSlug = "",
  restaurantName = "",
  claimRef = null,
}: {
  restaurantSlug?: string
  restaurantName?: string
  claimRef?: string | null
}) {
  const [slug, setSlug] = useState(restaurantSlug)
  const [pickedName, setPickedName] = useState(restaurantName)
  const [query, setQuery] = useState("")
  const [matches, setMatches] = useState<Match[]>([])
  const [searched, setSearched] = useState(false)
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle")
  const [errorMsg, setErrorMsg] = useState("")
  const [startedAt, setStartedAt] = useState("")
  useEffect(() => {
    setStartedAt(String(Date.now()))
  }, [])
  useEffect(() => {
    const incoming = normalizeClaimRef(claimRef)
    if (!incoming) return
    persistClaimRef(incoming)
    track("claim_ref_visit", { ref: incoming })
  }, [claimRef])

  async function search(event: React.FormEvent) {
    event.preventDefault()
    const response = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=8`)
    const data = await response.json().catch(() => ({}))
    const rows = Array.isArray(data.restaurants) ? data.restaurants : []
    setMatches(rows.map((row: Match) => ({ slug: row.slug, name: row.name, neighborhood: row.neighborhood ?? null })))
    setSearched(true)
  }

  function changeRestaurant() {
    setSlug("")
    setPickedName("")
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus("submitting")
    setErrorMsg("")
    const form = new FormData(event.currentTarget)
    const rawStarted = String(form.get("started_at") ?? "")
    const startedAtValue = repairFormStartedAt(rawStarted)
    if (startedAtValue !== rawStarted) {
      form.set("started_at", startedAtValue)
      setStartedAt(startedAtValue)
    }
    const fixes = CLAIM_FIXES.filter((fix) => form.get(`fix_${fix}`) === "yes")
    const dietTags = CLAIM_DIET_TAGS.filter((tag) => form.get(`diet_${tag}`) === "yes")
    const incomingRef = normalizeClaimRef(claimRef)
    if (incomingRef) persistClaimRef(incomingRef)
    const ref = incomingRef ?? readClaimRef()
    const response = await fetch("/api/claim-listing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantSlug: slug,
        name: String(form.get("name") ?? ""),
        role: String(form.get("role") ?? ""),
        email: String(form.get("email") ?? ""),
        phone: String(form.get("phone") ?? ""),
        notes: String(form.get("notes") ?? ""),
        [CLAIM_HONEYPOT_FIELD]: String(form.get(CLAIM_HONEYPOT_FIELD) ?? ""),
        started_at: startedAtValue,
        fixes,
        dietTags,
        ...(ref ? { ref } : {}),
      }),
    })
    const data = (await response.json().catch(() => null)) as { success?: boolean; ignored?: boolean; accepted?: boolean; error?: string } | null
    if (!response.ok || !data || data.success !== true) {
      setErrorMsg(data && typeof data.error === "string" ? data.error : "Something went wrong")
      setStatus("error")
      return
    }
    // A filled honeypot looks received. claim_submitted fires only after an accepted claim.
    if (data.ignored === true) {
      setStatus("success")
      return
    }
    if (data.accepted !== true) {
      setErrorMsg("Something went wrong")
      setStatus("error")
      return
    }
    if (ref) track("claim_submitted", { ref })
    else track("claim_submitted")
    setStatus("success")
  }

  if (status === "success") {
    return (
      <div>
        <p role="status" className="text-base font-medium" style={{ color: "var(--color-jade)" }}>
          We received your claim. A person reviews every claim. If the claim is approved, we will email you. Claiming does not change your grade or your place in the directory.
        </p>
        <OpenGmailButton />
        <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
          After a listing is verified, Featured is optional at $49/month.{" "}
          <Link
            href="/partner-with-us?ref=listing#featured"
            className="font-semibold underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
          >
            Partner with us
          </Link>
          . Payment never changes an official grade or a ranking.
        </p>
      </div>
    )
  }

  return (
    <div>
      {slug ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm" style={{ color: "var(--color-muted)" }}>
            Listing: <span style={{ color: "var(--color-forest)" }}>{pickedName || slug}</span>
          </p>
          <button
            type="button"
            className="h-11 rounded-md border px-4 text-sm font-semibold"
            style={{ borderColor: "var(--hairline-strong)", color: "var(--color-forest)" }}
            onClick={changeRestaurant}
          >
            Change restaurant
          </button>
        </div>
      ) : (
        <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="grid flex-1 gap-1 text-sm font-medium" style={{ color: "var(--color-forest)" }}>
            Find the restaurant
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 rounded-md border bg-white px-3 font-normal" style={{ borderColor: "var(--hairline-strong)" }} />
          </label>
          <button type="submit" className="h-11 rounded-md border px-4 text-sm font-semibold" style={{ borderColor: "var(--hairline-strong)" }}>Search</button>
        </form>
      )}
      {searched && matches.length === 0 && !slug ? (
        <p role="status" className="mt-3 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
          No published restaurant matched that search. Try the restaurant name as it appears on the listing, or a shorter part of the name.
        </p>
      ) : null}
      {matches.length > 0 && !slug ? (
        <ul className="mt-3 divide-y border" style={{ borderColor: "var(--hairline)" }}>
          {matches.map((match) => (
            <li key={match.slug}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm"
                onClick={() => {
                  setSlug(match.slug)
                  setPickedName(match.name)
                }}
              >
                {match.name}{match.neighborhood ? ` · ${match.neighborhood}` : ""}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form onSubmit={onSubmit} className="mt-6 grid gap-4">
        <input type="hidden" name="started_at" value={startedAt} />
        {/* Opaque name plus display:none. Autofill treats "company" fields as an organization and fills them. */}
        <div style={{ display: "none" }} aria-hidden="true">
          <input
            type="text"
            name={CLAIM_HONEYPOT_FIELD}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            defaultValue=""
          />
        </div>
        <Field label="Name" name="name" required autoComplete="name" />
        <Field label="Role" name="role" required placeholder="Owner, manager, or chef" />
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Phone" name="phone" type="tel" required autoComplete="tel" />
        <fieldset>
          <legend className="text-sm font-medium" style={{ color: "var(--color-forest)" }}>What should we fix?</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {CLAIM_FIXES.map((fix) => (
              <label key={fix} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`fix_${fix}`} value="yes" />
                {fix}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium" style={{ color: "var(--color-forest)" }}>Diet tags that apply</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {CLAIM_DIET_TAGS.map((tag) => (
              <label key={tag} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`diet_${tag}`} value="yes" />
                {tag}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="grid gap-1 text-sm font-medium" style={{ color: "var(--color-forest)" }}>
          Notes
          <textarea name="notes" rows={4} maxLength={2000} className="rounded-md border bg-white px-3 py-2 font-normal" style={{ borderColor: "var(--hairline-strong)" }} />
        </label>
        {errorMsg ? <p role="alert" className="text-sm">{errorMsg}</p> : null}
        {!slug ? (
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            Submit claim stays disabled until you select a restaurant from the search results.
          </p>
        ) : null}
        <button type="submit" disabled={status === "submitting" || !slug} className="h-11 w-fit rounded-md bg-forest px-5 text-sm font-semibold text-cream disabled:opacity-60">
          {status === "submitting" ? "Sending…" : "Submit claim"}
        </button>
      </form>
    </div>
  )
}

function Field({ label, name, type = "text", required, autoComplete, placeholder }: { label: string; name: string; type?: string; required?: boolean; autoComplete?: string; placeholder?: string }) {
  return (
    <label className="grid gap-1 text-sm font-medium" style={{ color: "var(--color-forest)" }}>
      {label}
      <input name={name} type={type} required={required} autoComplete={autoComplete} placeholder={placeholder} className="h-11 rounded-md border bg-white px-3 font-normal" style={{ borderColor: "var(--hairline-strong)" }} />
    </label>
  )
}
