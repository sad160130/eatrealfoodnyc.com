import { CITYWIDE_RESTAURANT_GRADES } from "../data/citywide-restaurant-grades"
import { percentOneDecimal } from "../lib/citywide-grades"

/**
 * Search questions for /guides/nyc-health-grades-explained.
 * Wording is the GSC/PAA set for this page. Answers stay inside the
 * NYC Health Code and DOHMH scoring rules cited on the page.
 * The citywide share is the checked DOHMH file in src/data, not a live recount.
 */

const cityGrades = CITYWIDE_RESTAURANT_GRADES
const cityGradeAShare = percentOneDecimal(cityGrades.a, cityGrades.letterGraded)
const cityLetterGraded = cityGrades.letterGraded.toLocaleString("en-US")

export const HEALTH_GRADES_LEDE =
  "NYC restaurant grades are letters the Department of Health posts after a sanitary inspection. A score of 0 to 13 on the initial inspection or the reinspection is an A. A B is 14 to 27 and a C is 28 or more, both only on reinspection. Grade Pending is a card, not a letter. Fewer points is better."

export const HEALTH_GRADE_FAQS = [
  {
    question: "What are NYC restaurant grades?",
    answer: `NYC restaurant grades are the letters A, B, and C that the Department of Health and Mental Hygiene assigns from a sanitary inspection score. A is 0 to 13 points on the initial inspection or the reinspection. A B is 14 to 27 points and a C is 28 or more, and both are issued on the reinspection, not the first visit of the cycle. Grade Pending is a card, not a fourth letter. In the DOHMH file pulled ${cityGrades.pulledOnLabel}, ${cityGradeAShare} of ${cityLetterGraded} letter-graded establishments held an A. The newest inspection date in that file is ${cityGrades.newestInspectionLabel}.`,
  },
  {
    question: "What is a B rating for a restaurant?",
    answer:
      "A B rating for a New York City restaurant is a sanitary score of 14 to 27 points on a reinspection. The Department of Health and Mental Hygiene does not issue a B on the first inspection of a cycle. A first-visit score of 14 or more stays ungraded, and the reinspection is scheduled no sooner than 7 days later.",
  },
  {
    question: "What does a C rating mean?",
    answer:
      "A C rating in New York City means a reinspection scored 28 or more points. It is the lowest letter the Department of Health and Mental Hygiene issues, and it is not given on the first inspection of a cycle. A later compliance inspection does not change the letter for that cycle. The letter records food safety on inspection day, not taste, nutrition, or price.",
  },
  {
    question: "What does a C rating mean for restaurants?",
    answer:
      "In New York City, a C is a sanitary inspection score of 28 or more points on a reinspection in that cycle. The Department of Health and Mental Hygiene does not issue a C on the first inspection of a cycle. A first-visit score of 28 or more is ungraded, and a reinspection is scheduled no sooner than 7 days later. A later compliance inspection does not change the letter grade for the cycle. The letter is a food-safety score, not a rating of taste, nutrition, or price.",
  },
  {
    question: "What does a B rating mean for a restaurant?",
    answer:
      "In New York City, a B is a reinspection score of 14 to 27 points. The Department does not issue a B on the first inspection of a cycle. A first-visit score of 14 or more is ungraded, and the reinspection is scheduled no sooner than 7 days later. Fewer points is a better grade.",
  },
  {
    question: "Is a B rating for a restaurant bad?",
    answer:
      "A B means the reinspection found 14 to 27 points of sanitary violations. It is not a pass/fail label, and it is not an order to close. It is a lower grade than an A (0 to 13 points). The next inspection cycle also comes sooner than it does after an A: the Health Department's cycle overview puts the next initial inspection at about 5 to 7 months when the higher of the initial or reinspection score is 14 to 27 points, versus about 11 to 13 months after an initial score of 0 to 13. Look up the inspection date and the cited violations on ABCEats or in NYC Open Data before deciding.",
  },
  {
    question: "How bad is a C rating restaurant?",
    answer:
      "A C means the reinspection scored 28 or more points. That is the lowest letter grade New York City issues. It does not automatically mean the restaurant is closed. The Department may order a closure to correct a public health hazard that cannot be corrected immediately, or when a restaurant is operating without a valid permit. After a score of 28 or more, the Department may also conduct a compliance inspection; that score does not change the letter grade for the cycle. The next initial inspection is scheduled sooner: about 3 to 5 months when the higher score in the cycle is 28 or more. Check the actual violations and date in the official record.",
  },
  {
    question: "What does Grade Pending mean?",
    answer:
      "Grade Pending means the letter grade for the current cycle is still being determined. When a reinspection scores 14 or more and the restaurant is not closed, the Department issues both the letter-grade card for that score and a Grade Pending card. The restaurant may post either card until it has a chance to be heard at the OATH Health Tribunal. A first inspection of 14 or more does not itself issue a Grade Pending card; the restaurant keeps its previous grade card, or posts nothing if it has never had one, until the reinspection. In the DOHMH open dataset, Z means Grade Pending, and P means Grade Pending issued on re-opening after an initial inspection that resulted in a closure.",
  },
  {
    question: "Why do restaurants get C ratings?",
    answer:
      "They receive a C when a reinspection totals 28 or more points for sanitary violations. Points come from how well the restaurant follows City and State food safety rules. The Health Department's \"How We Score and Grade\" guide assigns at least 7 points for a public health hazard (for example, food at an unsafe temperature), at least 5 points for a critical violation, and at least 2 points for a general violation, with more points as the condition is more extensive. Only sanitary violations are scored for the grade.",
  },
  {
    question: "How do NYC restaurant inspection grades work?",
    answer:
      `${HEALTH_GRADES_LEDE} Grade Pending includes Z or P in the city data. The restaurant posts the card the Department issued.`,
  },
  {
    question: "Where can I check a NYC restaurant's health inspection?",
    answer:
      "Start with the official ABCEats lookup at https://a816-health.nyc.gov/ABCEatsRestaurants. The same records are in NYC Open Data dataset 43nn-pn8j at https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j. A published listing on this directory shows the matched grade, score, and inspection date when a record is matched. The card in the window is the one the restaurant has to post.",
  },
]
