export const GRADE_ALERT_ANALYTICS_EVENT = "grade_change_alert" as const

/** Opaque honeypot name. It avoids autofill tokens such as email, name, and url. */
export const GRADE_ALERT_HONEYPOT_FIELD = "ga_hp_field"

export const GRADE_ALERT_HEADLINE = "Alert me if this restaurant's grade changes"
export const GRADE_ALERT_LINE =
  "One email if the NYC inspection grade on this listing changes. Unsubscribe anytime."
export const GRADE_ALERT_BUTTON = "Alert me"
export const GRADE_ALERT_SUCCESS = "You're signed up. We'll email you if this restaurant's grade changes."
export const GRADE_ALERT_UNAVAILABLE = "Grade alerts are temporarily unavailable. Please try again later."

/** Letter stored at signup. A, B, and C stay letters. Pending stays the word pending. */
export function gradeAlertGradeCode(dataGrade: string, status: string): string {
  if (dataGrade === "A" || dataGrade === "B" || dataGrade === "C") return dataGrade
  if (status === "grade pending") return "pending"
  return ""
}
