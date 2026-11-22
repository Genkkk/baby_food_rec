import { FOODS } from "@/data/foods";
import { OBSERVATION_DAYS } from "./agent";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
} from "./types";

/**
 * Allergen introduction scheduler + tracker.
 *
 * Modern guidance (AAP / LEAP-informed): introduce Big-9 allergens early and
 * deliberately — around 6 months, one new allergen per day at most, watch
 * closely (~2 hours), and once tolerated KEEP SERVING it 2–3×/week
 * (maintenance is what cements tolerance).
 */

/** Introduction priority: peanut & egg carry the strongest evidence. */
export const PRIORITY_ORDER: AllergenGroup[] = [
  "peanut",
  "egg",
  "milk",
  "wheat",
  "soy",
  "sesame",
  "fish",
  "tree_nut",
  "shellfish",
];

export function daysSince(date: string, today = new Date()): number {
  const t = new Date(today.toISOString().slice(0, 10) + "T00:00:00Z");
  return Math.round((t.getTime() - Date.parse(date)) / 86400000);
}

export interface GroupState {
  group: AllergenGroup;
  status: "untried" | "observing" | "cleared" | "reacted" | "avoided";
  /** Days left in the observation window (observing only). */
  daysLeft?: number;
}

export function groupStates(
  exposures: AllergenExposure[],
  avoid: AllergenGroup[],
): GroupState[] {
  const byGroup = new Map(exposures.map((e) => [e.group, e]));
  const avoidSet = new Set(avoid);
  return ALLERGEN_GROUPS.map((group): GroupState => {
    if (avoidSet.has(group)) return { group, status: "avoided" };
    const e = byGroup.get(group);
    if (!e) return { group, status: "untried" };
    if (e.status === "observing") {
      const elapsed = daysSince(e.firstTriedDate);
      const daysLeft = Math.max(0, OBSERVATION_DAYS - elapsed + 1);
      return { group, status: "observing", daysLeft };
    }
    return { group, status: e.status };
  });
}

/** True when no group is mid-observation, so a new one may start today. */
export function canIntroduceNewToday(exposures: AllergenExposure[]): boolean {
  return !exposures.some((e) => e.status === "observing");
}

/** The recommended next allergen to introduce (null = none possible). */
export function nextToIntroduce(
  exposures: AllergenExposure[],
  avoid: AllergenGroup[],
): AllergenGroup | null {
  if (!canIntroduceNewToday(exposures)) return null;
  const done = new Set([...exposures.map((e) => e.group), ...avoid]);
  return PRIORITY_ORDER.find((g) => !done.has(g)) ?? null;
}

/** Find a spotlight recipe (tagged allergen-first) that introduces a group. */
export function spotlightRecipeIdFor(group: AllergenGroup, recs: { id: string; ingredients: { foodId: string }[]; tags: string[] }[], foods = FOODS): string | null {
  for (const r of recs) {
    if (!r.tags.includes("allergen-first")) continue;
    const introduces = r.ingredients.some((i) => foods.find((f) => f.id === i.foodId)?.allergenGroup === group);
    if (introduces) return r.id;
  }
  return null;
}

export function allergenLabel(group: AllergenGroup): string {
  return ALLERGEN_LABELS[group];
}
