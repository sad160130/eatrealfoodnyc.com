const BASE = "/images/restaurants/the-heavy-plate-midtown-east"

export const HEAVY_PLATE_PHOTO_CREDIT = "Photos courtesy of The Heavy Plate"

export const HEAVY_PLATE_PHOTOS = {
  hero: {
    src: `${BASE}/the-heavyweight-steak-bowl.webp`,
    width: 512,
    height: 341,
    alt: "The Heavy Plate Heavyweight Steak Bowl with sliced steak, grilled chicken, avocado, cheddar, black beans, corn, grains, and a cup of sauce",
  },
  second: {
    src: `${BASE}/double-smoke-carnitas-bowl.webp`,
    width: 512,
    height: 341,
    alt: "The Heavy Plate Double Smoke Carnitas Bowl with pulled pork, lettuce, pinto beans, roasted sweet potatoes, pickled onions, cheddar, bacon, grains, and a cup of sauce",
  },
  logo: {
    src: `${BASE}/logo-square-light.webp`,
    svg: `${BASE}/logo-square-light.svg`,
    width: 1200,
    height: 1200,
    display: 160,
    alt: "The Heavy Plate logo",
  },
} as const
