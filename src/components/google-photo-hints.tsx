"use client"

import { usePathname } from "next/navigation"
import { keepsGooglePhotoHint } from "@/lib/photo-url"

/** Preconnect only where a stored Google photo URL is still emitted. */
export default function GooglePhotoHints() {
  const pathname = usePathname()
  if (!keepsGooglePhotoHint(pathname)) return null
  return (
    <>
      <link rel="preconnect" href="https://lh3.googleusercontent.com" crossOrigin="anonymous" />
      <link rel="dns-prefetch" href="https://lh3.googleusercontent.com" />
    </>
  )
}
