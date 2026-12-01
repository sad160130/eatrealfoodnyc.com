/** Approved dietitian guide. Quote strings are verbatim and must not be edited. */

export const DIETITIAN_GUIDE_SLUG = "how-a-dietitian-reads-nyc-restaurant-grades"
export const DIETITIAN_GUIDE_PATH = `/guides/${DIETITIAN_GUIDE_SLUG}`
export const DIETITIAN_GUIDE_H1 = "How a dietitian reads NYC restaurant grades and menu tags"
export const DIETITIAN_GUIDE_DATE = "2026-12-01"

export const DIETITIAN_GUIDE_LEDE =
  "Eating out in New York is easier when you separate two signals: the letter in the window, which records kitchen conditions on inspection day, and the words on the menu, which may or may not tell you much about the meal."

export const LISA_QUOTE_GRADE =
  "Although the grading is important for consumers to evaluate whether they're comfortable dining somewhere and sets certain standards on restaurant cleanliness, it has nothing to do with the overall nutritional value of the meals on the menu. A restaurant with a variety of nutritious dishes might grade low for other reasons and standards that are set by city legislatures."

export const LISA_QUOTE_TAGS =
  "While eating out doesn't always have to mean eating the most balanced or nutrient-dense meals to maintain a healthy lifestyle, it's a bonus when you can order meals that include plant-forward options such as veggies, nuts or seeds and beans or legumes. Further, dishes with fish, chicken breast or tofu also provide extra heart-healthy lean protein."

export const LISA_QUOTE_ORDER =
  "Ordering a dish with a balance of vegetables, lean protein and anti-inflammatory fats such as avocado, nuts, seeds or olive oil is guaranteed to be nutrient-dense."

export const LISA_ATTR_FULL = "Lisa Moskovitz, RD, CDN, CEO and Founder of The NY Nutrition Group"
export const LISA_ATTR_SHORT = "Lisa Moskovitz, RD, CDN"

export const NYNG_HOME = "https://www.nynutritiongroup.com/"
export const NYNG_BOOK = "https://www.nynutritiongroup.com/shop/core3book"
export const NYNG_CONTACT = "https://www.nynutritiongroup.com/contact"

/** The three Q&As in the piece: the letter, the tags, and the ordering rule. Answers use the article's sentences and the quotes above, unchanged. */
export const DIETITIAN_GUIDE_FAQS = [
  {
    question: "What does the letter in the window actually mean?",
    answer: `New York City restaurant grades come from the Department of Health and Mental Hygiene. Inspectors add points for sanitary violations. A lower score is better: 0 to 13 points is a Grade A. 14 to 27 points is a Grade B. 28 or more points is a Grade C. One caveat matters in practice: an initial inspection that scores 14 or more is not graded right away. The restaurant posts a grade-pending card until a re-inspection, when a B or C — or an A, if the kitchen has cleaned up — goes in the window. A busy place can look ungraded even after inspectors have already visited. A grade is a record of food safety on the day of the inspection. It is not a nutrition rating, a taste score, or a verdict on how "healthy" the menu is. "${LISA_QUOTE_GRADE}" — ${LISA_ATTR_FULL}`,
  },
  {
    question: "What can menu tags tell you — and what can they not?",
    answer: `Dietary tags on a menu, and the tags on Eat Real Food NYC, are a different tool. They can help you find a vegan kitchen, a dedicated gluten-free restaurant, or a counter where you can build a bowl with a choice of proteins. They do not replace reading the actual dish, and they are not a substitute for the city's grade. "${LISA_QUOTE_TAGS}" — ${LISA_ATTR_SHORT}`,
  },
  {
    question: "What is one rule for ordering well near the office?",
    answer: `"${LISA_QUOTE_ORDER}" — ${LISA_ATTR_SHORT}`,
  },
] as const
