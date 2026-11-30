import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { OBSERVATION_DAYS } from "./agent";
import { ageInMonths, isoDate, stageForAge } from "./stages";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  SLOT_ORDER,
  SLOT_WINDOWS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type DayPlan,
  type ExposureStatus,
  type Food,
  type FoodCategory,
  type LogAmount,
  type LogSlot,
  type MealLog,
  type MealSlot,
  type PlanHistoryEntry,
  type Recipe,
} from "./types";

/**
 * TinyTable tracking — the pure, deterministic maths behind the Journal.
 *
 * Everything here is computed from (logs, exposures, plan) + an anchor Date.
 * No React, no storage, no clock reads except through the `anchor` parameter,
 * so the Journal renders identically for the same data and every function is
 * unit-testable with a fixed "now".
 *
 * Calendar rules (brief §6): a week is Monday–Sunday in *local* time; dates
 * travel as ISO `yyyy-mm-dd` strings. Date-only strings are parsed as UTC
 * midnight and stepped with UTC arithmetic, so a host timezone or a DST
 * transition can never shift a day (see `localIsoDate`).
 */

// ---------- lookups ----------

const FOODS_BY_ID: ReadonlyMap<string, Food> = foodIndex();
const RECIPES_BY_ID: ReadonlyMap<string, Recipe> = new Map(RECIPES.map((r) => [r.id, r]));
const ALLERGEN_RANK: ReadonlyMap<AllergenGroup, number> = new Map(
  ALLERGEN_GROUPS.map((g, i) => [g, i] as const),
);

/** Display / sort order of every slot a log can sit in ("extra" ad-hoc meals last). */
export const LOG_SLOT_ORDER: readonly LogSlot[] = [...SLOT_ORDER, "extra"];

/** Never show more than this many notes at once (brief §4.3: 1–3 cards). */
export const MAX_INSIGHTS = 4;

/** Learning window: "loved ≥ 2 of a food in 14 days → liked; none ≥ 2 → disliked". */
export const LEARNING_WINDOW_DAYS = 14;

/** A refused recipe sits out of the planner for this many days (brief §5.3). */
export const REST_COOLDOWN_DAYS = 10;

/**
 * Foods never learned as taste preferences for: a loved purée says
 * nothing about olive oil or cinnamon, and "liked: olive oil" would nudge
 * the score of nearly every recipe. Avocado is filed under fats in the
 * database but is a food babies plainly love, so only pure oils are excluded
 * by id rather than the whole category.
 */
const NON_LEARNABLE_CATEGORIES: ReadonlySet<FoodCategory> = new Set<FoodCategory>(["herb_spice"]);
const NON_LEARNABLE_FOOD_IDS: ReadonlySet<string> = new Set([
  "olive-oil",
  "avocado-oil",
  // Cooking carriers and bases from the sourced library: a refused stew says
  // nothing about the water, oil, flour or the onion it was started with, and
  // a learned dislike now EXCLUDES every recipe containing the food.
  "water",
  "breast-milk-formula",
  "vegetable-oil",
  "vegetable-oil-spread",
  "butter",
  "cornstarch",
  "wheat-flour",
  "breadcrumbs",
  "onion",
  "spring-onion",
]);

const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

// ---------- calendar helpers ----------

/**
 * The local calendar date of `d` as an ISO string, immune to the host's UTC
 * offset: the local year/month/day are rebuilt as a UTC-midnight Date before
 * `isoDate()` formats it. (A naive `toISOString().slice(0, 10)` on a Shanghai
 * 00:15 returns *yesterday*.)
 */
export function localIsoDate(d: Date = new Date()): string {
  return isoDate(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
}

/** UTC midnight for a date-only string — the only way this module parses ISO dates. */
function utcMidnight(date: string): Date {
  return new Date(date + "T00:00:00Z");
}

function daysBetween(a: string, b: string): number {
  return Math.round((utcMidnight(b).getTime() - utcMidnight(a).getTime()) / 86400000);
}

/** `date` shifted by `n` days (negative = back). DST-proof: the arithmetic runs in UTC. */
function addDays(date: string, n: number): string {
  const d = utcMidnight(date);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDate(d);
}

function weekdayOf(date: string): string {
  return WEEKDAY_LONG[utcMidnight(date).getUTCDay()];
}

/** Monday..Sunday ISO dates (local time) of the week containing `anchor`. */
export function weekDays(anchor: Date = new Date()): string[] {
  // getDay(): 0 = Sunday … 6 = Saturday → Monday-based offset 0…6.
  const mondayOffset = (anchor.getDay() + 6) % 7;
  const monday = addDays(localIsoDate(anchor), -mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

function groupByDate(logs: MealLog[]): Map<string, MealLog[]> {
  const out = new Map<string, MealLog[]>();
  for (const log of logs) {
    const list = out.get(log.date);
    if (list) list.push(log);
    else out.set(log.date, [log]);
  }
  return out;
}

/** Logs are "in the last N days" when dated within [today − (N−1), today]. */
function withinDays(date: string, today: string, windowDays: number): boolean {
  const diff = daysBetween(date, today);
  return diff >= 0 && diff < windowDays;
}

// ---------- slots ----------

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const SLOT_START: Record<MealSlot, number> = {
  breakfast: minutesOf(SLOT_WINDOWS.breakfast.start),
  lunch: minutesOf(SLOT_WINDOWS.lunch.start),
  snack: minutesOf(SLOT_WINDOWS.snack.start),
  dinner: minutesOf(SLOT_WINDOWS.dinner.start),
};
const SLOT_END: Record<MealSlot, number> = {
  breakfast: minutesOf(SLOT_WINDOWS.breakfast.end),
  lunch: minutesOf(SLOT_WINDOWS.lunch.end),
  snack: minutesOf(SLOT_WINDOWS.snack.end),
  dinner: minutesOf(SLOT_WINDOWS.dinner.end),
};

function slotRank(slot: LogSlot): number {
  return LOG_SLOT_ORDER.indexOf(slot);
}

/** All logs dated `date`, in slot order (breakfast → dinner → extra), then by creation time. */
export function logsOn(logs: MealLog[], date: string): MealLog[] {
  return logs
    .filter((l) => l.date === date)
    .sort(
      (a, b) =>
        slotRank(a.mealSlot) - slotRank(b.mealSlot) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

/**
 * Where the clock sits relative to a slot's typical window (SLOT_WINDOWS),
 * judged on the local clock time of `now`. The window is inclusive at its
 * start and exclusive at its end: 07:00 is "during" breakfast, 10:00 is "after".
 */
export function slotWindowStatus(slot: MealSlot, now: Date = new Date()): "before" | "during" | "after" {
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins < SLOT_START[slot]) return "before";
  if (mins >= SLOT_END[slot]) return "after";
  return "during";
}

export type SlotState = "upcoming" | "next" | "logged" | "missed";

/**
 * Lifecycle of one plan slot on one date.
 *
 * - `logged`  — a log exists for that slot/date.
 * - `missed`  — the slot's window has fully passed with no log (past dates
 *                without a log are always missed).
 * - `next`    — today's earliest slot that is neither logged nor missed: the
 *                meal the parent should be thinking about now, whether its
 *                window is still ahead or already open.
 * - `upcoming` — any other today/future slot.
 *
 * A future date has nothing to miss yet, so its empty slots are `upcoming`.
 */
export function slotState(
  slot: MealSlot,
  date: string,
  logs: MealLog[],
  now: Date = new Date(),
): SlotState {
  const dayLogs = logsOn(logs, date);
  if (dayLogs.some((l) => l.mealSlot === slot)) return "logged";
  const today = localIsoDate(now);
  if (date < today) return "missed";
  if (date > today) return "upcoming";
  if (slotWindowStatus(slot, now) === "after") return "missed";
  const next = SLOT_ORDER.find(
    (s) => !dayLogs.some((l) => l.mealSlot === s) && slotWindowStatus(s, now) !== "after",
  );
  return next === slot ? "next" : "upcoming";
}

// ---------- foods in a log ----------

/**
 * Every food a meal put on the table: the recipe's ingredients (when the id
 * resolves) plus anything the parent added — de-duplicated, recipe order first.
 * Falls back to `extraFoodIds` for ad-hoc meals and unknown recipe ids.
 */
export function foodsInRecipe(recipeId: string | null, extraFoodIds: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  };
  const recipe = recipeId ? RECIPES_BY_ID.get(recipeId) : undefined;
  if (recipe) for (const ing of recipe.ingredients) push(ing.foodId);
  for (const id of extraFoodIds) push(id);
  return out;
}

function foodsInLog(log: MealLog): string[] {
  return foodsInRecipe(log.recipeId, log.foodIds);
}

/**
 * Iron-rich test for a logged meal, matching the planner's day summary
 * (recipe iron ≥ 1.5 mg or tagged iron-rich). Ad-hoc meals count when any
 * food is flagged `ironRich` in the food database.
 */
export function isIronRichLog(log: MealLog): boolean {
  const recipe = log.recipeId ? RECIPES_BY_ID.get(log.recipeId) : undefined;
  if (recipe) {
    return (recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 || recipe.tags.includes("iron-rich");
  }
  return log.foodIds.some((id) => FOODS_BY_ID.get(id)?.ironRich === true);
}

/** FOODS name tidied for a sentence: "Peas (green)" → "Peas". */
function shortFoodName(food: Food): string {
  return food.name.replace(/\s*\([^)]*\)/g, "").trim();
}

function shortAllergenLabel(group: AllergenGroup): string {
  return ALLERGEN_LABELS[group].replace(/\s*\([^)]*\)/g, "").trim();
}

// ---------- week summary ----------

export interface DayCell {
  date: string;
  weekdayShort: string;
  isToday: boolean;
  /** Latest log per slot for that day (several "extra" meals collapse to the newest). */
  logs: Partial<Record<LogSlot, MealLog>>;
  /** True when at least one slot was planned and every planned slot has a log. */
  allPlannedLogged: boolean;
  plannedCount: number;
}

export interface WeekSummary {
  days: DayCell[];
  mealsLogged: number;
  lovedCount: number;
  someCount: number;
  noneCount: number;
  /** loved ÷ all logs this week (0 when nothing is logged). */
  lovedRate: number;
  /** Days this week with at least one iron-rich meal logged. */
  ironDays: number;
  newAllergensThisWeek: { group: AllergenGroup; date: string }[];
  clearedThisWeek: { group: AllergenGroup; date: string }[];
  /**
   * Consecutive days ending today where every planned slot has a log. Today
   * joins the chain only once complete — an unfinished today never breaks it.
   */
  streak: number;
}

/**
 * Which slots "count" as planned on a date: today's plan (non-empty slots)
 * when the plan is for that date, plus every non-extra slot the parent
 * actually logged. Past days have no stored plan, so their logged slots are
 * the plan; a day with only ad-hoc "extra" meals has nothing planned.
 */
function plannedSlotsFor(date: string, dayLogs: MealLog[], plan: DayPlan | null | undefined): MealSlot[] {
  const set = new Set<MealSlot>();
  if (plan?.date === date) {
    for (const slot of SLOT_ORDER) if (plan.meals[slot]) set.add(slot);
  }
  for (const log of dayLogs) if (log.mealSlot !== "extra") set.add(log.mealSlot);
  return SLOT_ORDER.filter((s) => set.has(s));
}

function dayIsComplete(date: string, dayLogs: MealLog[], plan: DayPlan | null | undefined): boolean {
  const planned = plannedSlotsFor(date, dayLogs, plan);
  return planned.length > 0 && planned.every((s) => dayLogs.some((l) => l.mealSlot === s));
}

function countIronDays(byDate: ReadonlyMap<string, MealLog[]>, week: string[]): number {
  return week.filter((date) => (byDate.get(date) ?? []).some(isIronRichLog)).length;
}

function computeStreak(
  byDate: ReadonlyMap<string, MealLog[]>,
  plan: DayPlan | null | undefined,
  today: string,
): number {
  let earliest = today;
  for (const date of byDate.keys()) if (date < earliest) earliest = date;
  let streak = 0;
  let cursor = today;
  // 400 is a generous cap on how far back a streak is worth counting.
  for (let i = 0; i < 400; i++) {
    const complete = dayIsComplete(cursor, byDate.get(cursor) ?? [], plan);
    if (complete) streak++;
    else if (cursor !== today) break; // a finished day without everything logged ends the chain
    if (cursor <= earliest) break;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Everything the Journal's "This week" card and week strip need, for the week of `anchor`. */
export function weekSummary(
  logs: MealLog[],
  plan: DayPlan | null,
  exposures: AllergenExposure[],
  anchor: Date = new Date(),
): WeekSummary {
  const today = localIsoDate(anchor);
  const week = weekDays(anchor);
  const byDate = groupByDate(logs);

  const days: DayCell[] = week.map((date, i) => {
    const dayLogs = byDate.get(date) ?? [];
    const perSlot: Partial<Record<LogSlot, MealLog>> = {};
    for (const log of dayLogs) {
      const prev = perSlot[log.mealSlot];
      if (!prev || prev.createdAt <= log.createdAt) perSlot[log.mealSlot] = log;
    }
    return {
      date,
      weekdayShort: WEEKDAY_SHORT[i],
      isToday: date === today,
      logs: perSlot,
      allPlannedLogged: dayIsComplete(date, dayLogs, plan),
      plannedCount: plannedSlotsFor(date, dayLogs, plan).length,
    };
  });

  const weekLogs = week.flatMap((date) => byDate.get(date) ?? []);
  const count = (amount: LogAmount) => weekLogs.filter((l) => l.amount === amount).length;
  const lovedCount = count("loved");
  const someCount = count("some");
  const noneCount = count("none");
  const inWeek = (date: string) => date >= week[0] && date <= week[6];
  const byDateThenGroup = (
    a: { group: AllergenGroup; date: string },
    b: { group: AllergenGroup; date: string },
  ) => a.date.localeCompare(b.date) || (ALLERGEN_RANK.get(a.group) ?? 0) - (ALLERGEN_RANK.get(b.group) ?? 0);

  return {
    days,
    mealsLogged: weekLogs.length,
    lovedCount,
    someCount,
    noneCount,
    lovedRate: weekLogs.length === 0 ? 0 : lovedCount / weekLogs.length,
    ironDays: countIronDays(byDate, week),
    newAllergensThisWeek: exposures
      .filter((e) => inWeek(e.firstTriedDate))
      .map((e) => ({ group: e.group, date: e.firstTriedDate }))
      .sort(byDateThenGroup),
    clearedThisWeek: exposures
      .filter((e) => e.status === "cleared" && e.resolvedAt !== undefined && inWeek(e.resolvedAt))
      .map((e) => ({ group: e.group, date: e.resolvedAt ?? e.firstTriedDate }))
      .sort(byDateThenGroup),
    streak: computeStreak(byDate, plan, today),
  };
}

// ---------- learning from logs ----------

interface FoodStat {
  foodId: string;
  /** Meals in the window that put this food on the table. */
  serves: number;
  loved: number;
  none: number;
}

/**
 * Per-food tallies over a window. A reaction meal is excluded: a rash after
 * egg says nothing about whether the carrots were liked, and the allergen
 * flow owns that decision.
 */
function foodStats(logs: MealLog[], today: string, windowDays: number): Map<string, FoodStat> {
  const stats = new Map<string, FoodStat>();
  for (const log of logs) {
    if (log.reaction || !withinDays(log.date, today, windowDays)) continue;
    for (const foodId of foodsInLog(log)) {
      const s = stats.get(foodId) ?? { foodId, serves: 0, loved: 0, none: 0 };
      s.serves++;
      if (log.amount === "loved") s.loved++;
      else if (log.amount === "none") s.none++;
      stats.set(foodId, s);
    }
  }
  return stats;
}

export function learnable(foodId: string): boolean {
  const f = FOODS_BY_ID.get(foodId);
  return f !== undefined && !NON_LEARNABLE_CATEGORIES.has(f.category) && !NON_LEARNABLE_FOOD_IDS.has(f.id);
}

export interface LearnedChange {
  foodId: string;
  kind: "like" | "dislike";
  count: number;
}

export interface LearnedPreferences {
  likedFoodIds: string[];
  dislikedFoodIds: string[];
  /** Only the changes that are new against the profile (what "Learned from your logs" shows + undoes). */
  changes: LearnedChange[];
}

/**
 * The visible learning rules (brief §5.3): loved ≥ 2 of a food in 14 days →
 * liked; "none" ≥ 2 → disliked. Ties (as many loves as refusals) learn
 * nothing. Returns the union of the profile's lists with the new likes /
 * dislikes, and the new changes on their own so the Journal can show them
 * with an Undo.
 */
export function learnedFromLogs(
  logs: MealLog[],
  profile: BabyProfile,
  anchor: Date = new Date(),
): LearnedPreferences {
  const today = localIsoDate(anchor);
  const stats = foodStats(logs, today, LEARNING_WINDOW_DAYS);
  const liked = new Set(profile.likedFoodIds);
  const disliked = new Set(profile.dislikedFoodIds);
  const changes: LearnedChange[] = [];

  const candidates = [...stats.values()]
    .filter((s) => learnable(s.foodId))
    .sort((a, b) => a.foodId.localeCompare(b.foodId));
  for (const s of candidates) {
    const like = s.loved >= 2 && s.loved > s.none;
    const dislike = s.none >= 2 && s.none > s.loved;
    if (like && !liked.has(s.foodId) && !disliked.has(s.foodId)) {
      liked.add(s.foodId);
      changes.push({ foodId: s.foodId, kind: "like", count: s.loved });
    } else if (dislike && !disliked.has(s.foodId) && !liked.has(s.foodId)) {
      disliked.add(s.foodId);
      changes.push({ foodId: s.foodId, kind: "dislike", count: s.none });
    }
  }
  changes.sort((a, b) => b.count - a.count || a.foodId.localeCompare(b.foodId));
  return { likedFoodIds: [...liked], dislikedFoodIds: [...disliked], changes };
}

/**
 * Recipe ids refused ("Not today") at least once in the last 10 days —
 * the planner's cooldown source. Most recent refusal first.
 */
export function restsFromLogs(logs: MealLog[], anchor: Date = new Date()): string[] {
  const today = localIsoDate(anchor);
  const refused = logs
    .filter((l) => l.recipeId !== null && l.amount === "none" && !l.reaction && withinDays(l.date, today, REST_COOLDOWN_DAYS))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const out: string[] = [];
  for (const l of refused) {
    if (l.recipeId !== null && !out.includes(l.recipeId)) out.push(l.recipeId);
  }
  return out;
}

// ---------- Journal notes ----------

export type InsightKind = "loved" | "rest" | "cleared" | "streak" | "iron" | "first_taste";
export type InsightTone = "butter" | "peach" | "mint" | "berry" | "sky" | "lilac";

export interface Insight {
  kind: InsightKind;
  title: string;
  body: string;
  /** Foods the note is about (render FoodArt chips). */
  foodIds?: string[];
  group?: AllergenGroup;
  tone: InsightTone;
}

/** Which note shows first when more than MAX_INSIGHTS apply. */
export const INSIGHT_PRIORITY: readonly InsightKind[] = ["cleared", "rest", "loved", "first_taste", "streak", "iron"];

function refusedWord(n: number): string {
  return n === 2 ? "twice" : n + " times";
}

/**
 * Notes for the Journal (at most MAX_INSIGHTS): foods that are keepers
 * (loved ≥ 2 in 14 days), foods at rest (refused ≥ 2), allergens cleared this
 * week, a logging streak, iron coverage, and a first taste still awaiting its
 * verdict. Computed from logs + exposures only (brief §6); `history` is
 * accepted so callers can hand over the same bundle the planner gets.
 */
export function buildInsights(
  logs: MealLog[],
  exposures: AllergenExposure[],
  history: PlanHistoryEntry[],
  anchor: Date = new Date(),
  plan: DayPlan | null = null,
): Insight[] {
  void history;
  const today = localIsoDate(anchor);
  const week = weekDays(anchor);
  // Same learnable set as learnedFromLogs, so the notes never contradict what it learned.
  const stats = [...foodStats(logs, today, LEARNING_WINDOW_DAYS).values()].filter((s) => learnable(s.foodId));
  const keepers = stats.filter((s) => s.loved >= 2 && s.loved > s.none).sort(
    (a, b) => b.loved - a.loved || b.serves - a.serves || a.foodId.localeCompare(b.foodId),
  );
  const rested = stats.filter((s) => s.none >= 2 && s.none > s.loved).sort(
    (a, b) => b.none - a.none || b.serves - a.serves || a.foodId.localeCompare(b.foodId),
  );
  const inWeek = (date: string) => date >= week[0] && date <= week[6];
  const cleared = exposures
    .filter((e) => e.status === "cleared" && e.resolvedAt !== undefined && inWeek(e.resolvedAt))
    .sort((a, b) => (a.resolvedAt ?? "").localeCompare(b.resolvedAt ?? ""));
  const observing = exposures
    .filter((e) => e.status === "observing")
    .sort((a, b) => b.firstTriedDate.localeCompare(a.firstTriedDate));
  const byDate = groupByDate(logs);
  const streak = computeStreak(byDate, plan, today);
  const ironDays = countIronDays(byDate, week);

  const notes: Insight[] = [];

  if (cleared.length > 0) {
    const latest = cleared[cleared.length - 1];
    const label = shortAllergenLabel(latest.group);
    const others = cleared.slice(0, -1).map((e) => shortAllergenLabel(e.group));
    notes.push({
      kind: "cleared",
      title: label + " cleared",
      body:
        label +
        " cleared " +
        weekdayOf(latest.resolvedAt ?? latest.firstTriedDate) +
        ". Keeping it in rotation 2–3× a week." +
        (others.length > 0 ? " " + joinNames(others) + " too." : ""),
      group: latest.group,
      tone: "mint",
    });
  }

  if (rested.length > 0) {
    const top = rested[0];
    const name = shortFoodName(FOODS_BY_ID.get(top.foodId)!);
    notes.push({
      kind: "rest",
      title: name + " gets a rest",
      body:
        name +
        " was refused " +
        refusedWord(top.none) +
        ". Giving it a rest for a bit, then it comes back in a new combo.",
      foodIds: rested.map((s) => s.foodId),
      tone: "peach",
    });
  }

  if (keepers.length > 0) {
    const top = keepers[0];
    const name = shortFoodName(FOODS_BY_ID.get(top.foodId)!);
    const others = keepers.slice(1, 3).map((s) => shortFoodName(FOODS_BY_ID.get(s.foodId)!));
    notes.push({
      kind: "loved",
      title: name + " is a keeper",
      body:
        (top.loved === top.serves
          ? name + " is " + top.loved + " for " + top.serves + ", a keeper."
          : name + " was loved " + top.loved + " of " + top.serves + " times, a keeper.") +
        (others.length > 0 ? " " + joinNames(others) + " too." : ""),
      foodIds: keepers.map((s) => s.foodId),
      tone: "mint",
    });
  }

  const pending = observing[0];
  if (pending) {
    const label = shortAllergenLabel(pending.group);
    const awaiting = daysBetween(pending.firstTriedDate, today) >= OBSERVATION_DAYS;
    notes.push({
      kind: "first_taste",
      title: awaiting ? "How did " + label.toLowerCase() + " go?" : "Watching " + label.toLowerCase(),
      body: awaiting
        ? "First " + label.toLowerCase() + " taste was " + weekdayOf(pending.firstTriedDate) +
          ". Mark how it went so it can be cleared or flagged."
        : "First " + label.toLowerCase() + " taste was " + weekdayOf(pending.firstTriedDate) +
          ". Watch closely and keep serving it 2–3× a week once it goes well.",
      group: pending.group,
      tone: "lilac",
    });
  }

  if (streak >= 2) {
    notes.push({
      kind: "streak",
      title: streak + "-day streak",
      body: streak + " days in a row fully logged, nice.",
      tone: "butter",
    });
  }

  if (ironDays >= 4) {
    notes.push({
      kind: "iron",
      title: "Iron on track",
      body: "Iron-rich meals on " + ironDays + " of 7 days.",
      tone: "sky",
    });
  }

  const rank = (k: InsightKind) => INSIGHT_PRIORITY.indexOf(k);
  return notes.sort((a, b) => rank(a.kind) - rank(b.kind)).slice(0, MAX_INSIGHTS);
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// ---------- pediatrician summary ----------

export interface PediatricianSummary {
  baby: { name: string; ageMonths: number; stage: string };
  /** Confirmed/suspected allergies plus every group with a logged reaction. */
  avoided: AllergenGroup[];
  exposures: {
    group: AllergenGroup;
    status: Exclude<ExposureStatus, "untried">;
    firstTriedDate: string;
    resolvedAt?: string;
    note?: string;
  }[];
  /** Meals flagged with a reaction, most recent first. */
  recentReactions: MealLog[];
  mealsLogged14d: number;
  lovedRate14d: number;
}

/** A plain printout of the baby's feeding record for the pediatrician (brief §4.3). */
export function pediatricianSummary(
  profile: BabyProfile,
  exposures: AllergenExposure[],
  logs: MealLog[],
  history: PlanHistoryEntry[],
  anchor: Date = new Date(),
): PediatricianSummary {
  void history;
  const today = localIsoDate(anchor);
  const ageMonths = ageInMonths(profile.birthDate, utcMidnight(today));
  const stage = stageForAge(ageMonths);

  const avoided = new Set<AllergenGroup>(profile.allergenAvoid);
  for (const e of exposures) if (e.status === "reacted") avoided.add(e.group);

  const recent = logs.filter((l) => withinDays(l.date, today, LEARNING_WINDOW_DAYS));
  const loved = recent.filter((l) => l.amount === "loved").length;

  return {
    baby: { name: profile.name, ageMonths, stage: stage?.name ?? "Not started yet" },
    avoided: ALLERGEN_GROUPS.filter((g) => avoided.has(g)),
    exposures: ALLERGEN_GROUPS.flatMap((group) => {
      const e = exposures.find((x) => x.group === group);
      return e
        ? [{
            group,
            status: e.status,
            firstTriedDate: e.firstTriedDate,
            ...(e.resolvedAt !== undefined ? { resolvedAt: e.resolvedAt } : {}),
            ...(e.note !== undefined ? { note: e.note } : {}),
          }]
        : [];
    }),
    recentReactions: logs
      .filter((l) => l.reaction)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    mealsLogged14d: recent.length,
    lovedRate14d: recent.length === 0 ? 0 : loved / recent.length,
  };
}

// ---------- creating logs ----------

function newLogId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  // Insecure origins (plain http on a LAN) have no randomUUID — fall back.
  return "log-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/** Stamp a meal log with an id and creation time (`now` is injectable for tests). */
export function makeLog(input: Omit<MealLog, "id" | "createdAt">, now: Date = new Date()): MealLog {
  return { ...input, foodIds: [...input.foodIds], id: newLogId(), createdAt: now.toISOString() };
}
