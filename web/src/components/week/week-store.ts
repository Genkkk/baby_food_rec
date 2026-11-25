"use client";

/**
 * week-store — the three small localStorage documents the week view owns.
 * Week-keyed caches reset themselves when the weekStart no longer matches,
 * so a stale plan can never leak into a new week. Every read is defensive
 * (missing, corrupt, SSR): a bad document just means "plan again".
 */

import type { DayPlan } from "@/lib/domain/types";

export const WEEK_PLANS_KEY = "tinytable.weekPlans";
export const WEEK_SHOPPING_KEY = "tinytable.weekShopping";
export const FREEZER_KEY = "tinytable.freezer";

export interface WeekPlansCache {
  weekStart: string;
  plans: Record<string, DayPlan>;
}

export interface WeekShoppingCache {
  weekStart: string;
  checked: string[];
}

export type Freezer = Record<string, number>;

function readJson(key: string): unknown {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked — the feature still works for this session
  }
}

function isDayPlan(p: unknown): p is DayPlan {
  return !!p && typeof p === "object" && typeof (p as DayPlan).date === "string" && !!(p as DayPlan).meals;
}

/** This week's cached plans, or {} when none / another week / corrupt. */
export function loadWeekPlans(weekStart: string): Record<string, DayPlan> {
  const doc = readJson(WEEK_PLANS_KEY) as Partial<WeekPlansCache> | null;
  if (!doc || doc.weekStart !== weekStart || !doc.plans || typeof doc.plans !== "object") return {};
  const out: Record<string, DayPlan> = {};
  for (const [date, plan] of Object.entries(doc.plans)) {
    if (isDayPlan(plan) && plan.date === date) out[date] = plan;
  }
  return out;
}

export function saveWeekPlans(weekStart: string, plans: Record<string, DayPlan>): void {
  writeJson(WEEK_PLANS_KEY, { weekStart, plans } satisfies WeekPlansCache);
}

export function clearWeekPlans(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WEEK_PLANS_KEY);
  } catch {
    // ignore
  }
}

/** Food ids ticked off this week's shopping list. */
export function loadWeekShopping(weekStart: string): string[] {
  const doc = readJson(WEEK_SHOPPING_KEY) as Partial<WeekShoppingCache> | null;
  if (!doc || doc.weekStart !== weekStart || !Array.isArray(doc.checked)) return [];
  return doc.checked.filter((x): x is string => typeof x === "string");
}

export function saveWeekShopping(weekStart: string, checked: string[]): void {
  writeJson(WEEK_SHOPPING_KEY, { weekStart, checked } satisfies WeekShoppingCache);
}

export function loadFreezer(): Freezer {
  const doc = readJson(FREEZER_KEY);
  if (!doc || typeof doc !== "object") return {};
  const out: Freezer = {};
  for (const [id, n] of Object.entries(doc as Record<string, unknown>)) {
    if (typeof n === "number" && n > 0) out[id] = Math.floor(n);
  }
  return out;
}

export function saveFreezer(freezer: Freezer): void {
  writeJson(FREEZER_KEY, freezer);
}
