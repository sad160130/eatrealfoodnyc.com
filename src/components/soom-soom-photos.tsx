import { SOOM_SOOM_PHOTO_CREDIT, SOOM_SOOM_PHOTOS } from "@/lib/soom-soom-photos"

/** Owner dish photos, shown at most 512px wide. */
const DISPLAY_MAX_PX = 512

export function SoomSoomPhotos() {
  return (
    <section className="mx-auto mt-8 max-w-7xl px-6" aria-label="Photos from Soom Soom">
      <div className="flex flex-wrap items-start gap-6">
        {SOOM_SOOM_PHOTOS.map((photo) => (
          <figure key={photo.src}>
            <img
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading="lazy"
              decoding="async"
              style={{ width: "100%", maxWidth: DISPLAY_MAX_PX, height: "auto" }}
            />
          </figure>
        ))}
      </div>
      <p className="mt-3 text-sm" style={{ color: "var(--color-muted)" }}>
        {SOOM_SOOM_PHOTO_CREDIT}
      </p>
    </section>
  )
}
