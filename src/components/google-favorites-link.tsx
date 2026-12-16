/**
 * Google deeplink to the favorites tool (formerly Preferred Sources).
 * Google documents https://www.google.com/preferences/favorites?q=DOMAIN as the deeplink.
 * The older /preferences/source?q=DOMAIN address, requested for this site, returns a 302
 * to that same favorites URL with the q value kept (checked Dec 16, 2026).
 * The link only opens Google's tool. The reader still has to choose and confirm the site there.
 */
export const GOOGLE_FAVORITES_DEEPLINK = "https://www.google.com/preferences/source?q=eatrealfoodnyc.com"

export default function GoogleFavoritesLink({ tone = "light" }: { tone?: "light" | "dark" }) {
  const dark = tone === "dark"
  return (
    <p className="text-sm leading-relaxed" style={{ color: dark ? "rgba(248, 246, 241, 0.62)" : "var(--color-muted)" }}>
      <a
        href={GOOGLE_FAVORITES_DEEPLINK}
        target="_blank"
        rel="noopener"
        className="underline underline-offset-4"
        style={{ color: dark ? "var(--color-sage)" : "var(--color-jade)" }}
      >
        Add Eat Real Food NYC to your favorites on Google
      </a>
      . Google opens its favorites tool, where you can choose our site.
    </p>
  )
}
