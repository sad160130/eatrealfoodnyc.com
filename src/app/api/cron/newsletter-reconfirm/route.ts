import { cronAuthorized } from "@/lib/compliance-weekly"
import { runNewsletterReconfirm, type NewsletterReconfirmResult } from "@/lib/newsletter-reconfirm"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Counts only. Addresses stay out of the response and the log line. */
export function newsletterReconfirmPublic(result: NewsletterReconfirmResult) {
  return {
    dryRun: result.dryRun,
    gated: result.gated,
    backfill: result.backfill,
    reminder: result.reminder,
    selected: result.selected,
    sent: result.sent,
    failed: result.failed,
    skipped: result.skipped,
  }
}

export async function handleNewsletterReconfirm(
  request: Request,
  run: typeof runNewsletterReconfirm = runNewsletterReconfirm
): Promise<Response> {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 })
  }
  // `dryRun=1` matches this route. The weekly cron's `dry=1` is a different query.
  const dry = new URL(request.url).searchParams.get("dryRun") === "1"
  try {
    const result = await run({ dry })
    const summary = newsletterReconfirmPublic(result)
    console.info(JSON.stringify({ event: "newsletter_reconfirm", ...summary }))
    return Response.json({ ok: true, ...summary })
  } catch {
    console.error(JSON.stringify({ event: "newsletter_reconfirm_failed" }))
    return Response.json({ error: "send failed" }, { status: 500 })
  }
}

export async function GET(request: Request) {
  return handleNewsletterReconfirm(request)
}
