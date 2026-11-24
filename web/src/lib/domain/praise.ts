import { weekSummary } from "./tracking";
import { localIsoDate } from "./tracking";
import type { DayPlan, MealLog } from "./types";

/**
 * Praise — the reward for logging every meal, every day.
 *
 * When today's planned meals are all logged, Pip celebrates on Today with a
 * sticker that grows with the streak (Duolingo-style streak rewards). Pure
 * and deterministic: everything is computed from (plan, logs) + "now".
 */

export interface PraiseTier {
  days: number;
  sticker: string;
  title: string;
  /** Body with {name} placeholder for the baby's name. */
  body: string;
}

export const PRAISE_TIERS: readonly PraiseTier[] = [
  {
    days: 1,
    sticker: "Full day",
    title: "Every meal logged today",
    body: "{name}'s book is complete. That's exactly what makes tomorrow's plan smarter.",
  },
  {
    days: 2,
    sticker: "Two in a row",
    title: "2 days in a row",
    body: "Two complete days back to back. Pip can already see the pattern.",
  },
  {
    days: 3,
    sticker: "Hat-trick",
    title: "3-day streak!",
    body: "Three full days in a row. A hat-trick deserves a sticker.",
  },
  {
    days: 5,
    sticker: "Five streak",
    title: "5 days of logging",
    body: "Five complete days. The journal is getting rich.",
  },
  {
    days: 7,
    sticker: "Golden week",
    title: "A whole week logged",
    body: "Seven days in a row. Golden-week sticker unlocked.",
  },
  {
    days: 14,
    sticker: "Fortnight",
    title: "Two weeks straight",
    body: "Fourteen complete days. This is a habit now.",
  },
  {
    days: 30,
    sticker: "Monthly star",
    title: "30 days!",
    body: "A whole month of logged meals. Pediatrician visits will be easy.",
  },
] as const;

/** True when every planned meal of the day has a log (and at least one was planned). */
export function dayComplete(plan: DayPlan | null, logs: MealLog[], today: string): boolean {
  if (!plan || plan.date !== today) return false;
  const slots = Object.values(plan.meals).filter((m) => m != null);
  if (slots.length === 0) return false;
  return (["breakfast", "lunch", "snack", "dinner"] as const)
    .filter((s) => plan.meals[s] != null)
    .every((s) => logs.some((l) => l.date === today && l.mealSlot === s));
}

/** The highest tier a streak has earned (null below the first tier). */
export function tierFor(streak: number): PraiseTier | null {
  let out: PraiseTier | null = null;
  for (const t of PRAISE_TIERS) if (streak >= t.days) out = t;
  return out;
}

/** The next tier still to reach (null once the top tier is earned). */
export function nextTier(streak: number): PraiseTier | null {
  return PRAISE_TIERS.find((t) => t.days > streak) ?? null;
}

/** Every tier a streak has earned, oldest first. */
export function earnedTiers(streak: number): PraiseTier[] {
  return PRAISE_TIERS.filter((t) => streak >= t.days);
}

export interface Praise {
  streak: number;
  tier: PraiseTier | null;
  next: PraiseTier | null;
  /** Days still needed for the next sticker. */
  toNext: number | null;
  title: string;
  body: string;
}

export function praiseFor(streak: number, babyName: string): Praise {
  const tier = tierFor(streak);
  const next = nextTier(streak);
  return {
    streak,
    tier,
    next,
    toNext: next ? Math.max(0, next.days - streak) : null,
    title: tier?.title ?? "Keep logging",
    body: (tier?.body ?? "").replace("{name}", babyName),
  };
}

/** Streak including today, but only when today is complete. */
export function streakIncludingToday(
  plan: DayPlan | null,
  logs: MealLog[],
  now: Date = new Date(),
): { complete: boolean; streak: number } {
  const today = localIsoDate(now);
  const complete = dayComplete(plan, logs, today);
  const streak = weekSummary(logs, plan, [], now).streak;
  return { complete, streak: complete ? Math.max(1, streak) : 0 };
}
