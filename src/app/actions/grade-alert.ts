"use server"

import { headers } from "next/headers"
import { Prisma } from "@prisma/client"
import {
  gradeAlertLog,
  gradeAlertResult,
  isMissingGradeAlertsTable,
  readGradeAlertFields,
  runGradeAlert,
  type GradeAlertResult,
} from "@/lib/grade-alerts"
import { newsletterDomainHasMx } from "@/lib/newsletter-mx"
import { allowNewsletterSignup } from "@/lib/newsletter-rate-limit"
import { newsletterClientIp, newsletterTurnstileMode, verifyNewsletterTurnstile } from "@/lib/newsletter-turnstile"

export async function subscribeGradeAlert(formData: FormData): Promise<GradeAlertResult> {
  try {
    const headerList = await headers()
    const remoteIp = newsletterClientIp(headerList.get("x-forwarded-for"))
    const decision = await runGradeAlert(readGradeAlertFields(formData), remoteIp, {
      turnstileMode: newsletterTurnstileMode(),
      verifyTurnstile: ({ token, remoteIp: ip }) => verifyNewsletterTurnstile({ token, remoteIp: ip }),
      domainHasMx: newsletterDomainHasMx,
      allowSignup: allowNewsletterSignup,
    })
    console.info(JSON.stringify(gradeAlertLog(decision)))
    return decision.result
  } catch (error) {
    if (isMissingGradeAlertsTable(error)) {
      console.error(JSON.stringify({ event: "grade_change_alert_unavailable" }))
      console.info(JSON.stringify(gradeAlertLog({
        result: gradeAlertResult("unavailable"),
        outcome: "unavailable",
        source: null,
        restaurantSlug: null,
        detail: null,
      })))
      return gradeAlertResult("unavailable")
    }
    console.error(JSON.stringify({
      event: "grade_change_alert_failed",
      errorName: error instanceof Error ? error.name : "Error",
      code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null,
    }))
    console.info(JSON.stringify(gradeAlertLog({
      result: gradeAlertResult("action_failed"),
      outcome: "action_failed",
      source: null,
      restaurantSlug: null,
      detail: null,
    })))
    return gradeAlertResult("action_failed")
  }
}
