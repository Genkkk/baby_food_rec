import { awaitingVerdict, maintenanceDue } from "./allergens";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { localIsoDate, slotWindowStatus, weekSummary } from "./tracking";
import { NOT_SHOPPED } from "./tomorrow";
import {
  ALLERGEN_LABELS,
  SLOT_ORDER,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type DayPlan,
  type LogAmount,
  type MealLog,
  type MealSlot,
  type PlanHistoryEntry,
} from "./types";

/**
 * Rule-based tips ("nudges"). At most one is visible on Today at a time;
 * priority 1 is the most important. Everything is computed pure from state
 * and an injectable "now". Plain tips, no persona.
 */

/**
 * What a tip's button does:
 * - link: navigate to `href`
 * - verdict: mark allergen `group` as all good (cleared)
 * - log: log meal `slot`; with `amount` it is a one-tap log, without it the
 *   UI opens the log sheet for that slot
 * - swap: swap meal `slot` for another safe recipe
 */
export interface NudgeAction {
  label: string;
  kind: "link" | "verdict" | "log" | "swap";
  href?: string;
  group?: AllergenGroup;
  slot?: MealSlot;
  amount?: LogAmount;
}

export interface Nudge {
  id: string;
  priority: number;
  tone: "butter" | "peach" | "mint" | "berry" | "sky" | "lilac";
  title: string;
  body: string;
  actions: NudgeAction[];
}

export interface NudgeInput {
  profile: BabyProfile;
  plan: DayPlan | null;
  logs: MealLog[];
  exposures: AllergenExposure[];
  history: PlanHistoryEntry[];
  pantryFoodIds: string[];
  now?: Date;
}

/** Mealtime titles, written out (no string-building: "Breakfasttime"). */
const MEALTIME_TITLE: Record<MealSlot, string> = {
  breakfast: "Breakfast time",
  lunch: "Lunchtime",
  snack: "Snack time",
  dinner: "Dinnertime",
};

/** "Milk (dairy)" -> "milk": the plain word for an allergen inside a sentence. */
function allergenWord(g: AllergenGroup): string {
  return ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "").toLowerCase();
}

function sentenceCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function buildNudges(input: NudgeInput): Nudge[] {
  const { plan, logs, exposures, pantryFoodIds } = input;
  const now = input.now ?? new Date();
  const today = localIsoDate(now);
  const nudges: Nudge[] = [];
  const observing = awaitingVerdict(exposures, now);

  // 1. Reaction follow-up — an observation window has elapsed.
  for (const e of observing) {
    nudges.push({
      id: "verdict-" + e.group,
      priority: 1,
      tone: "butter",
      title: "How did " + allergenWord(e.group) + " go?",
      body: "The watch window is over. Mark it all good, or log a reaction so every plan skips it.",
      actions: [
        { label: "All good", kind: "verdict", group: e.group },
        { label: "Reaction", kind: "link", href: "/allergens" },
      ],
    });
  }

  // 2. First taste today in a slot whose window has passed, not yet logged.
  if (plan?.date === today) {
    for (const slot of SLOT_ORDER) {
      const pick = plan.meals[slot];
      if (!pick?.introducesAllergen) continue;
      if (logs.some((l) => l.date === today && l.mealSlot === slot)) continue;
      if (slotWindowStatus(slot, now) === "before") continue;
      nudges.push({
        id: "first-taste-" + slot,
        priority: 2,
        tone: "lilac",
        title: "First " + allergenWord(pick.introducesAllergen) + " taste at " + slot,
        body: "Start small, early in the day, and watch closely. Log how it went afterward.",
        actions: [
          { label: "How did it go?", kind: "log", slot },
          { label: "Start cooking", kind: "link", href: "/cook/" + pick.recipeId + "?slot=" + slot },
        ],
      });
      break;
    }
  }

  // 3. Meal time with a plan not logged.
  if (plan?.date === today) {
    const due = SLOT_ORDER.find(
      (s) => plan.meals[s] != null && slotWindowStatus(s, now) !== "before" && !logs.some((l) => l.date === today && l.mealSlot === s),
    );
    if (due) {
      const pick = plan.meals[due]!;
      const name = RECIPES.find((r) => r.id === pick.recipeId)?.name ?? "today's meal";
      nudges.push({
        id: "mealtime-" + due,
        priority: 3,
        tone: "peach",
        title: MEALTIME_TITLE[due],
        body: name + " is on the table. Log how it went when you're done.",
        actions: [
          { label: "Start cooking", kind: "link", href: "/cook/" + pick.recipeId + "?slot=" + due },
          { label: "Log: loved it", kind: "log", slot: due, amount: "loved" },
        ],
      });
    }
  }

  // 4. Pantry gap for the next meal.
  if (plan?.date === today && pantryFoodIds.length > 0) {
    const next = SLOT_ORDER.find((s) => slotWindowStatus(s, now) === "before" && plan.meals[s] != null);
    const slot = next ?? SLOT_ORDER.find((s) => plan.meals[s] != null);
    if (slot) {
      const pick = plan.meals[slot]!;
      const recipe = RECIPES.find((r) => r.id === pick.recipeId);
      if (recipe) {
        const missing = recipe.ingredients.filter((i) => !pantryFoodIds.includes(i.foodId) && !NOT_SHOPPED.has(i.foodId));
        if (missing.length > 0 && missing.length <= 2) {
          const names = missing.map((m) => foodIndex().get(m.foodId)?.name.split(/[,(]/)[0].trim() ?? m.foodId);
          nudges.push({
            id: "pantry-gap-" + slot,
            priority: 4,
            tone: "sky",
            title: "You're missing " + (missing.length === 1 ? "1 thing" : missing.length + " things") + " for " + slot,
            body: "Today's " + slot + " needs " + names.join(", ") + ". Add them to the pantry or swap the meal.",
            actions: [
              { label: "See pantry", kind: "link", href: "/pantry" },
              { label: "Swap " + slot, kind: "swap", slot },
            ],
          });
        }
      }
    }
  }

  // 5. Food at rest — refused twice recently.
  const refusedCounts = new Map<string, number>();
  const cutoff = Date.now() - 7 * 86400000;
  for (const l of logs) {
    if (l.amount === "none" && !l.reaction && Date.parse(l.createdAt) >= cutoff) {
      refusedCounts.set(l.recipeId ?? "", (refusedCounts.get(l.recipeId ?? "") ?? 0) + 1);
    }
  }
  const rested = [...refusedCounts.entries()].find(([rid, n]) => rid && n >= 2);
  if (rested) {
    const r = RECIPES.find((x) => x.id === rested[0]);
    if (r) {
      nudges.push({
        id: "rest-" + r.id,
        priority: 5,
        tone: "mint",
        title: r.name + " refused twice",
        body: "It sits out of plans for 10 days, then comes back.",
        actions: [{ label: "See the journal", kind: "link", href: "/journal" }],
      });
    }
  }

  // 6. Celebration — a cleared allergen this week. (Streaks are celebrated by
  // the PraiseCard on Today the moment a day is complete, not here.)
  const summary = weekSummary(logs, plan, exposures, now);
  if (summary.clearedThisWeek.length > 0) {
    const c = summary.clearedThisWeek[0];
    nudges.push({
      id: "cleared-" + c.group,
      priority: 6,
      tone: "mint",
      title: sentenceCase(allergenWord(c.group)) + " cleared",
      body: "Keeping it in rotation 2 to 3 times a week is what cements tolerance.",
      actions: [{ label: "Open the allergen map", kind: "link", href: "/allergens" }],
    });
  }

  // 6b. Maintenance — a cleared group has gone a week without being served (TT-12).
  const overdue = maintenanceDue(exposures, now);
  if (overdue.length > 0) {
    const m = overdue[0];
    const label = allergenWord(m.group);
    nudges.push({
      id: "maintenance-" + m.group,
      priority: 6.5,
      tone: "lilac",
      title: "No " + label + " in " + m.daysSince + " days",
      body: sentenceCase(label) + " hasn't been served in " + m.daysSince + " days. Keep it in rotation 2 to 3 times a week.",
      actions: [{ label: "Open the allergen map", kind: "link", href: "/allergens" }],
    });
  }

  return nudges.sort((a, b) => a.priority - b.priority);
}

export function topNudge(nudges: Nudge[]): Nudge | null {
  return nudges[0] ?? null;
}
