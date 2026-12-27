import { renderSVG } from "uqr"

/** Inline SVG QR. No network request and no external image host. */
export function qrSvgMarkup(text: string): string {
  return renderSVG(text, {
    ecc: "M",
    border: 2,
    pixelSize: 4,
    whiteColor: "#FFFFFF",
    blackColor: "#1B3A2D",
  })
}
