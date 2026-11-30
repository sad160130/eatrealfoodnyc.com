import { HEAVY_PLATE_PHOTO_CREDIT, HEAVY_PLATE_PHOTOS } from "@/lib/heavy-plate-photos"

/**
 * Owner photos at their real pixel size, or smaller on a narrow screen.
 * The 128×85 files in the same folder are not rendered.
 */
export function HeavyPlatePhotos() {
  const { hero, second, logo } = HEAVY_PLATE_PHOTOS
  return (
    <section className="mx-auto max-w-7xl px-6" aria-label="Photos from The Heavy Plate">
      <div className="flex flex-wrap items-start gap-6">
        <figure>
          <img
            src={hero.src}
            alt={hero.alt}
            width={hero.width}
            height={hero.height}
            style={{ width: "100%", maxWidth: hero.width, height: "auto" }}
          />
        </figure>
        <figure>
          <img
            src={second.src}
            alt={second.alt}
            width={second.width}
            height={second.height}
            style={{ width: "100%", maxWidth: second.width, height: "auto" }}
          />
        </figure>
        <figure>
          <img
            src={logo.src}
            alt={logo.alt}
            width={logo.display}
            height={logo.display}
          />
          <a href={logo.svg} className="mt-2 block text-sm underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
            {logo.alt} (SVG)
          </a>
        </figure>
      </div>
      <p className="mt-3 text-sm" style={{ color: "var(--color-muted)" }}>
        {HEAVY_PLATE_PHOTO_CREDIT}
      </p>
    </section>
  )
}
