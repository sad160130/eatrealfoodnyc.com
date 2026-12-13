"use server"

import { confirmNewsletterFromToken } from "@/lib/newsletter-subscribers"

function tokenFrom(formData: FormData): string {
  const value = formData.get("token")
  return typeof value === "string" ? value : ""
}

/** Confirm POST. A GET of this page does not call this action. */
export async function confirmNewsletterAction(formData: FormData): Promise<void> {
  await confirmNewsletterFromToken(tokenFrom(formData))
}
