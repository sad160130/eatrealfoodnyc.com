const BASE = "/images/restaurants/soom-soom-formerly-tamam"

export const SOOM_SOOM_SLUG = "soom-soom-formerly-tamam"

export const SOOM_SOOM_PHOTO_CREDIT = "Photos courtesy of Soom Soom"

export const SOOM_SOOM_PHOTOS = [
  {
    src: `${BASE}/soom-soom-catering.jpg`,
    width: 1600,
    height: 1066,
    alt: "Soom Soom catering spread with hummus, falafel, pita, salads, dips and pickles",
  },
  {
    src: `${BASE}/soom-soom-hummus-eggplant.jpg`,
    width: 1600,
    height: 1066,
    alt: "Soom Soom hummus with roasted eggplant and toasted pita",
  },
  {
    src: `${BASE}/soom-soom-falafel-pita.jpg`,
    width: 1600,
    height: 1076,
    alt: "Soom Soom falafel pita with salad, pickles and two dipping sauces",
  },
] as const
