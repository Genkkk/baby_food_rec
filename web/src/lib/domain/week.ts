import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { localIsoDate } from "./tracking";
import { missingForPlan, nextDay, NOT_SHOPPED, sectionShopping } from "./tomorrow";
import { SLOT_ORDER, type DayPlan, type FoodCategory, type MealSlot, type Recipe } from "./types";

/**
 * "Plan the week" (TT-09) and the Sunday batch session (TT-23) — pure
 * functions over a handful of DayPlans: the week's dates, one consolidated
 * store-order list, a batch-cook queue, the staples row and the freezer.
 * Nothing here touches app state; the week screen owns the cache.
 */

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** "Mon"…"Sun" for an ISO date (UTC-safe for date-only strings). */
export function weekdayShortOf(iso: string): string {
  return WEEKDAYS[(new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7];
}

const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** "Monday"…"Sunday" for an ISO date. */
export function weekdayLongOf(iso: string): string {
  return WEEKDAYS_LONG[(new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7];
}

function dayIndex(label: string): number {
  return WEEKDAYS.indexOf(label as (typeof WEEKDAYS)[number]);
}

/**
 * The seven ISO dates the week planner covers, Monday first: the coming Monday is tomorrow
 * on a Sunday (the "plan the week" moment), today on a Monday, and otherwise
 * next Monday — so the week is never mostly in the past.
 */
export function weekRange(anchor: Date = new Date()): string[] {
  const today = localIsoDate(anchor);
  const dow = anchor.getDay(); // 0 = Sunday … 6 = Saturday
  const offset = dow === 0 ? 1 : dow === 1 ? 0 : 8 - dow;
  let d = today;
  for (let i = 0; i < offset; i++) d = nextDay(d);
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    out.push(d);
    d = nextDay(d);
  }
  return out;
}

export interface WeekDay {
  date: string;
  weekday: string;
  isToday: boolean;
  isPast: boolean;
  plan: DayPlan | null;
}

/** One row per day of the week, plans matched by date (later plans win). */
export function mergeWeek(plans: DayPlan[], today: string = localIsoDate(), dates: string[] = weekRange()): WeekDay[] {
  const byDate = new Map<string, DayPlan>();
  for (const p of plans) if (p?.date) byDate.set(p.date, p);
  return dates.map((date) => ({
    date,
    weekday: weekdayShortOf(date),
    isToday: date === today,
    isPast: date < today,
    plan: byDate.get(date) ?? null,
  }));
}

export interface WeekShoppingItem {
  foodId: string;
  name: string;
  category: FoodCategory;
  slots: MealSlot[];
  /** Weekdays that need it, in week order, e.g. ["Mon","Thu"]. */
  days: string[];
  /** How many days need it. */
  count: number;
}

export interface WeekShoppingSection {
  name: string;
  items: WeekShoppingItem[];
}

/** Dedupe the plans themselves (one per date) before folding them together. */
function uniqueByDate(plans: DayPlan[]): DayPlan[] {
  const seen = new Set<string>();
  const out: DayPlan[] = [];
  for (const p of plans) {
    if (!p?.date || seen.has(p.date)) continue;
    seen.add(p.date);
    out.push(p);
  }
  return out;
}

/**
 * Everything the week's plans need that the pantry lacks, merged per food
 * and tagged with the weekdays that need it (reuses tomorrow's per-plan logic).
 */
export function consolidatedShopping(plans: DayPlan[], pantryFoodIds: string[]): WeekShoppingItem[] {
  const byFood = new Map<string, WeekShoppingItem>();
  for (const plan of uniqueByDate(plans)) {
    const day = weekdayShortOf(plan.date);
    for (const item of missingForPlan(plan, pantryFoodIds)) {
      const existing = byFood.get(item.foodId);
      if (existing) {
        for (const s of item.slots) if (!existing.slots.includes(s)) existing.slots.push(s);
        if (!existing.days.includes(day)) existing.days.push(day);
      } else {
        byFood.set(item.foodId, { ...item, days: [day], count: 1 });
      }
    }
  }
  for (const it of byFood.values()) {
    it.days.sort((a, b) => dayIndex(a) - dayIndex(b));
    it.count = it.days.length;
  }
  return [...byFood.values()];
}

/** Supermarket order (produce → meat & fish → dairy & eggs → pantry), busiest items first. */
export function consolidatedSections(items: WeekShoppingItem[]): WeekShoppingSection[] {
  const byId = new Map(items.map((it) => [it.foodId, it] as const));
  return sectionShopping(items).map((s) => ({
    name: s.name,
    items: s.items
      .map((it) => byId.get(it.foodId) ?? { ...it, days: [], count: 0 })
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  }));
}

/** Plain text for the clipboard or a message, weekdays included. */
export function weekShoppingText(items: WeekShoppingItem[], babyName: string, weekStart: string): string {
  if (items.length === 0) return babyName + "'s week of " + weekStart + ": you have everything.";
  const lines = consolidatedSections(items).map(
    (s) => s.name + ":\n" + s.items.map((i) => "  - " + i.name + (i.days.length > 1 ? " (" + i.days.join(", ") + ")" : "")).join("\n"),
  );
  return babyName + "'s shopping for the week of " + weekStart + "\n" + lines.join("\n");
}

/** The most-used ingredients across the week that the pantry lacks — the "staples" row. */
export function staplesRow(plans: DayPlan[], pantryFoodIds: string[], limit = 8): string[] {
  const counts = new Map<string, number>();
  const foods = foodIndex();
  for (const plan of uniqueByDate(plans)) {
    const used = new Set<string>();
    for (const slot of SLOT_ORDER) {
      const pick = plan.meals[slot];
      const r = pick ? RECIPES.find((x) => x.id === pick.recipeId) : null;
      if (!r) continue;
      for (const ing of r.ingredients) if (!pantryFoodIds.includes(ing.foodId) && !NOT_SHOPPED.has(ing.foodId)) used.add(ing.foodId);
    }
    for (const id of used) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const name = (id: string) => foods.get(id)?.name ?? id;
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || name(a[0]).localeCompare(name(b[0])))
    .slice(0, limit)
    .map(([id]) => id);
}

// ---------------- batch session (TT-23) ----------------

export interface BatchItem {
  recipeId: string;
  name: string;
  /** Stated minutes; 0 when the source gives no time (see recipe-time.ts). */
  totalMin: number;
  servingsPerBatch: number;
  /** Weekdays this recipe is planned, in week order. */
  days: string[];
}

/** Recipes tagged batch-cook or freezer-friendly that make more than one serving, quickest first. */
export function batchQueue(plans: DayPlan[]): BatchItem[] {
  const byRecipe = new Map<string, BatchItem>();
  for (const plan of uniqueByDate(plans)) {
    const day = weekdayShortOf(plan.date);
    for (const slot of SLOT_ORDER) {
      const pick = plan.meals[slot];
      const r = pick ? RECIPES.find((x) => x.id === pick.recipeId) : null;
      if (!r || !r.servingsPerBatch || r.servingsPerBatch <= 1) continue;
      if (!r.tags.includes("batch-cook") && !r.tags.includes("freezer-friendly")) continue;
      const existing = byRecipe.get(r.id);
      if (existing) {
        if (!existing.days.includes(day)) existing.days.push(day);
      } else {
        byRecipe.set(r.id, { recipeId: r.id, name: r.name, totalMin: r.prepMin + r.cookMin, servingsPerBatch: r.servingsPerBatch, days: [day] });
      }
    }
  }
  const out = [...byRecipe.values()];
  for (const b of out) b.days.sort((a, b2) => dayIndex(a) - dayIndex(b2));
  // Unknown times (0) sort after every stated time.
  const key = (b: BatchItem) => (b.totalMin > 0 ? b.totalMin : Number.POSITIVE_INFINITY);
  return out.sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name));
}

// --- amounts: "1/2 cup (60 g)" → { qty: 1/2, unit: "cup" } so like units can be summed ---

const AMOUNT_RE = /^\s*([\d./\s]+?)\s*([a-z][a-z ]*?)\s*(?:\(.*\))?\s*$/i;

export function parseAmount(s: string): { qty: number | null; unit: string | null } {
  const m = AMOUNT_RE.exec(s);
  if (!m) return { qty: null, unit: null };
  const parts = m[1].trim().split(/\s+/);
  let total = 0;
  for (const p of parts) {
    const [a, b] = p.split("/");
    const n = b !== undefined ? Number(a) / Number(b) : Number(a);
    if (!Number.isFinite(n)) return { qty: null, unit: null };
    total += n;
  }
  return { qty: total, unit: (m[2] ?? "").toLowerCase() };
}

function formatQty(n: number): string {
  if (Number.isInteger(n)) return String(n);
  const whole = Math.floor(n);
  const frac = n - whole;
  const fractions: [number, string][] = [[0.25, "1/4"], [0.5, "1/2"], [0.75, "3/4"], [1 / 3, "1/3"], [2 / 3, "2/3"]];
  const hit = fractions.find(([v]) => Math.abs(frac - v) < 0.02);
  if (hit) return (whole > 0 ? whole + " " : "") + hit[1];
  return String(Math.round(n * 10) / 10);
}

/** "1/2 cup" + "1 cup" → "1 1/2 cup"; different units or unparseable → both, listed. */
export function sumAmounts(amounts: string[]): string {
  const parsed = amounts.map(parseAmount);
  const first = parsed[0];
  if (parsed.length > 1 && first?.qty !== null && first.unit && parsed.every((p) => p.qty !== null && p.unit === first.unit)) {
    const total = parsed.reduce((s, p) => s + (p.qty ?? 0), 0);
    return formatQty(total) + " " + first.unit;
  }
  return amounts.join(" + ");
}

export interface BatchIngredient {
  foodId: string;
  name: string;
  /** Original amount strings, one per recipe. */
  amounts: string[];
  /** Summed when the units matched, otherwise the parts listed. */
  display: string;
  /** Recipes that use it. */
  recipes: string[];
}

/** One consolidated ingredient checklist for the batch recipes, deduped per food. */
export function batchChecklist(recipeIds: string[]): BatchIngredient[] {
  const foods = foodIndex();
  const recipes = recipeIds.map((id) => RECIPES.find((r) => r.id === id)).filter((r): r is Recipe => !!r);
  const order: string[] = [];
  const byFood = new Map<string, BatchIngredient>();
  for (const r of recipes) {
    for (const ing of r.ingredients) {
      let row = byFood.get(ing.foodId);
      if (!row) {
        row = {
          foodId: ing.foodId,
          name: foods.get(ing.foodId)?.name.split(/[,(]/)[0].trim() ?? ing.foodId,
          amounts: [],
          display: "",
          recipes: [],
        };
        byFood.set(ing.foodId, row);
        order.push(ing.foodId);
      }
      row.amounts.push(ing.amountUs);
      row.display = sumAmounts(row.amounts);
      if (!row.recipes.includes(r.name)) row.recipes.push(r.name);
    }
  }
  return order.map((id) => byFood.get(id)).filter((r): r is BatchIngredient => !!r);
}

// ---------------- freezer inventory ----------------

export interface FreezerPortion {
  recipeId: string;
  name: string;
  portions: number;
}

/** What's in the freezer, by recipe id → portions; anything at 0 is dropped. */
export function freezerList(freezer: Record<string, number>): FreezerPortion[] {
  return Object.entries(freezer ?? {})
    .filter(([, n]) => typeof n === "number" && n > 0)
    .map(([recipeId, portions]) => ({ recipeId, name: RECIPES.find((r) => r.id === recipeId)?.name ?? recipeId, portions }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface ReheatHint {
  recipeId: string;
  name: string;
  portions: number;
  /** First weekday this week the recipe is planned. */
  day: string;
}

/** "Reheat tonight" hints: frozen recipes that this week's plans call for. */
export function reheatHints(freezer: Record<string, number>, plans: DayPlan[]): ReheatHint[] {
  const out: ReheatHint[] = [];
  for (const day of uniqueByDate(plans).sort((a, b) => a.date.localeCompare(b.date))) {
    const label = weekdayShortOf(day.date);
    for (const slot of SLOT_ORDER) {
      const pick = day.meals[slot];
      const portions = pick ? freezer[pick.recipeId] ?? 0 : 0;
      if (!pick || portions <= 0 || out.some((h) => h.recipeId === pick.recipeId)) continue;
      const r = RECIPES.find((x) => x.id === pick.recipeId);
      if (!r) continue;
      out.push({ recipeId: r.id, name: r.name, portions, day: label });
    }
  }
  return out;
}
