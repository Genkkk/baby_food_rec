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
    const e = byGroup.get(group);
    // A logged reaction shows as reacted even while the group sits on the
    // avoid list (that is how the engine blocks it); "avoided" stays for
    // declared, never-tried allergies from onboarding.
    if (e?.status === "reacted") return { group, status: "reacted" };
    if (avoidSet.has(group)) return { group, status: "avoided" };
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

/** US-22: observing groups whose window has elapsed and await a verdict. */
export function awaitingVerdict(exposures: AllergenExposure[], today = new Date()): AllergenExposure[] {
  return exposures.filter((e) => e.status === "observing" && daysSince(e.firstTriedDate, today) >= OBSERVATION_DAYS);
}

/**
 * US-26: week-by-week introduction timeline. One new group per available
 * day (skipping observing days), in priority order, plus maintenance
 * servings for cleared groups at ~2–3×/week cadence.
 */
export interface SchedulerDay {
  date: string;
  introduce: AllergenGroup | null;
  maintenance: AllergenGroup[];
}

export function buildScheduler(
  exposures: AllergenExposure[],
  avoid: AllergenGroup[],
  startDate: string,
  days = 14,
  order?: readonly AllergenGroup[] | null,
): SchedulerDay[] {
  const cleared = PRIORITY_ORDER.filter((g) => exposures.some((e) => e.group === g && e.status === "cleared") && !avoid.includes(g));
  const pending = resolveOrder(order).filter(
    (g) => !exposures.some((e) => e.group === g && e.status !== "reacted") && !avoid.includes(g),
  );
  const observingToday = exposures.some((e) => e.status === "observing");
  const out: SchedulerDay[] = [];
  // Maintenance: rotate cleared groups so each appears ~every 3 days.
  let maintIdx = 0;
  for (let d = 0; d < days; d++) {
    const dt = new Date(startDate + "T00:00:00Z");
    dt.setUTCDate(dt.getUTCDate() + d);
    const date = dt.toISOString().slice(0, 10);
    // A new introduction every other day (observe day 1, verdict day 2).
    const canIntro = (d === 0 ? !observingToday : true) && d % 2 === (observingToday ? 1 : 0) && pending.length > 0;
    const introduce = canIntro ? (pending.shift() ?? null) : null;
    const maintenance: AllergenGroup[] = [];
    if (cleared.length > 0 && d % 3 !== 2) {
      maintenance.push(cleared[maintIdx % cleared.length]);
      if (cleared.length > 1 && d % 2 === 0) maintenance.push(cleared[(maintIdx + 1) % cleared.length]);
      maintIdx++;
    }
    out.push({ date, introduce, maintenance });
  }
  return out;
}

/**
 * "Pediatrician said X first?" (TT-15) — the priority order with `group`
 * moved to the front. The one-new-allergen-per-day rule is untouched; only
 * the sequence changes.
 */
export function orderWithFirst(group: AllergenGroup): AllergenGroup[] {
  return [group, ...PRIORITY_ORDER.filter((g) => g !== group)];
}

/** A usable priority list from a stored order: keep its sequence, drop junk, append anything missing. */
export function resolveOrder(order?: readonly AllergenGroup[] | null): AllergenGroup[] {
  if (!order || order.length === 0) return PRIORITY_ORDER;
  const out: AllergenGroup[] = [];
  for (const g of order) {
    if (ALLERGEN_GROUPS.includes(g) && !out.includes(g)) out.push(g);
  }
  for (const g of PRIORITY_ORDER) if (!out.includes(g)) out.push(g);
  return out;
}

/** The recommended next allergen to introduce (null = none possible). `order` overrides the default priority. */
export function nextToIntroduce(
  exposures: AllergenExposure[],
  avoid: AllergenGroup[],
  order?: readonly AllergenGroup[] | null,
): AllergenGroup | null {
  if (!canIntroduceNewToday(exposures)) return null;
  const done = new Set([...exposures.map((e) => e.group), ...avoid]);
  return resolveOrder(order).find((g) => !done.has(g)) ?? null;
}

/** Foods that carry a Big-9 group — so "we have egg" can widen to the foods the pantry knows. */
export function foodsForGroup(group: AllergenGroup): string[] {
  return FOODS.filter((f) => f.allergenGroup === group).map((f) => f.id);
}

/** Days a cleared group may go unserved before a tip nudges — 2–3× a week means never a full week off. */
export const MAINTENANCE_INTERVAL_DAYS = 7;

export interface MaintenanceDue {
  group: AllergenGroup;
  /** Days since the last serving after clearing (or since it was cleared, if never served since). */
  daysSince: number;
  /** Null when the group has not been served since it was cleared. */
  lastServedDate: string | null;
}

/**
 * Maintenance check (TT-12): cleared groups that have gone a week without
 * being served, or were never served after being cleared. Most overdue first.
 */
export function maintenanceDue(exposures: AllergenExposure[], today: Date = new Date()): MaintenanceDue[] {
  const out: MaintenanceDue[] = [];
  for (const e of exposures) {
    if (e.status !== "cleared") continue;
    const clearedOn = e.resolvedAt ?? e.firstTriedDate;
    const servedAfter = e.lastServedDate !== undefined && e.lastServedDate >= clearedOn ? e.lastServedDate : null;
    const since = daysSince(servedAfter ?? clearedOn, today);
    if (since >= MAINTENANCE_INTERVAL_DAYS) out.push({ group: e.group, daysSince: since, lastServedDate: servedAfter });
  }
  return out.sort((x, y) => y.daysSince - x.daysSince);
}

/**
 * Find a spotlight recipe that introduces a group: preferably one tagged
 * allergen-first (the group is its only Big-9 allergen), otherwise any recipe
 * containing the group. Null when the library has none (tree nuts, shellfish).
 */
export function spotlightRecipeIdFor(group: AllergenGroup, recs: { id: string; ingredients: { foodId: string }[]; tags: string[] }[], foods = FOODS): string | null {
  const has = (r: { ingredients: { foodId: string }[] }) =>
    r.ingredients.some((i) => foods.find((f) => f.id === i.foodId)?.allergenGroup === group);
  return recs.find((r) => r.tags.includes("allergen-first") && has(r))?.id ?? recs.find(has)?.id ?? null;
}

export function allergenLabel(group: AllergenGroup): string {
  return ALLERGEN_LABELS[group];
}
