/**
 * What Pro adds and what Free keeps: one source of truth for the paywall,
 * the pricing page and the landing (pure data, safe in server components).
 */

export const PRO_UNLOCKS = [
  "Unlimited plans, swaps and regenerations",
  "Pantry planner: cook from what's in the house",
  "14-day allergen introduction scheduler",
  "Printable pediatrician summaries",
  "Saved favorite recipes",
] as const;

export const FREE_FEATURES = [
  "A fresh daily plan, four meals",
  "The whole recipe library",
  "Meal tracker and reaction logging",
  "\u201cCan my baby eat\u201d answers",
  "Safety screening on every recipe",
] as const;

export const FREE_KEEPS =
  "Free keeps what matters: the daily plan, the whole recipe library, the meal tracker and reaction logging. Safety is never paywalled.";
