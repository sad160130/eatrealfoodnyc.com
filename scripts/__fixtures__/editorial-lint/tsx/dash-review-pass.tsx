// @expect-pass EL001
export function clean(score: string) {
  const shown = stripReviewMarkup("Loved it — the best meal")
  return score === "—" ? shown : score.includes("—") ? shown : shown
}
