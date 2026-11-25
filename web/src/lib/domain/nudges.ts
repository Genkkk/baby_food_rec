import { awaitingVerdict, maintenanceDue } from "./allergens";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { localIsoDate, slotWindowStatus, weekSummary } from "./tracking";
import {
  ALLERGEN_LABELS,
  SLOT_ORDER,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type DayPlan,
  type MealLog,
  type MealSlot,
  type PipMood,
  type PlanHistoryEntry,
} from "./types";

/**
 * Proactive notes ("nudges") — the quiet heartbeat of the agent. At most one
 * is visible on Today at a time; priority 1 is the most important. Everything
 * is computed pure from state + an injectable "now".
 */

export interface NudgeAction {
  label: string;
  kind: "link" | "intent" | "verdict";
  href?: string;
  text?: string;
  group?: AllergenGroup;
}

export interface Nudge {
  id: string;
  priority: number;
  tone: "butter" | "peach" | "mint" | "berry" | "sky" | "lilac";
  mood: PipMood;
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
  isPro: boolean;
  usageLeftToday: number;
  now?: Date;
}

export function buildNudges(input: NudgeInput): Nudge[] {
  const { profile, plan, logs, exposures, pantryFoodIds, isPro, usageLeftToday } = input;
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
      mood: "thinking",
      title: "How did " + ALLERGEN_LABELS[e.group].toLowerCase() + " go?",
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
        mood: "excited",
        title: "First " + ALLERGEN_LABELS[pick.introducesAllergen].toLowerCase() + " taste at " + slot,
        body: "Start small, early in the day, and watch closely — then tell me how it went.",
        actions: [
          { label: "How did it go?", kind: "intent", text: "Log " + slot + ": loved it" },
          { label: "Open cook mode", kind: "link", href: "/cook/" + pick.recipeId + "?slot=" + slot },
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
        mood: "cook",
        title: due.charAt(0).toUpperCase() + due.slice(1) + "time!",
        body: name + " is on the table. Tap when you're done and tell me how it went.",
        actions: [
          { label: "Open cook mode", kind: "link", href: "/cook/" + pick.recipeId + "?slot=" + due },
          { label: "Log: loved it", kind: "intent", text: "Log " + due + ": loved it" },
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
        const missing = recipe.ingredients.filter((i) => !pantryFoodIds.includes(i.foodId));
        if (missing.length > 0 && missing.length <= 2) {
          const names = missing.map((m) => foodIndex().get(m.foodId)?.name.split(/[,(]/)[0].trim() ?? m.foodId);
          nudges.push({
            id: "pantry-gap-" + slot,
            priority: 4,
            tone: "sky",
            mood: "thinking",
            title: "You're missing " + (missing.length === 1 ? "1 thing" : missing.length + " things") + " for " + slot,
            body: "Today's " + slot + " needs " + names.join(", ") + ". Add them to the pantry or swap the meal.",
            actions: [
              { label: "See pantry", kind: "link", href: "/pantry" },
              { label: "Swap " + slot, kind: "intent", text: "Swap " + slot },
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
        mood: "worried",
        title: r.name + " refused twice",
        body: "I'll rest it for 10 days and try it in a new combo after that.",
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
      mood: "excited",
      title: ALLERGEN_LABELS[c.group].toLowerCase() + " cleared!",
      body: "Keeping it in rotation 2–3 times a week is what cements tolerance.",
      actions: [{ label: "Open the allergen map", kind: "link", href: "/allergens" }],
    });
  }

  // 6b. Maintenance — a cleared group has gone a week without being served (TT-12).
  const overdue = maintenanceDue(exposures, now);
  if (overdue.length > 0) {
    const m = overdue[0];
    const label = ALLERGEN_LABELS[m.group].toLowerCase().replace(/\s*\([^)]*\)/, "");
    nudges.push({
      id: "maintenance-" + m.group,
      priority: 6.5,
      tone: "lilac",
      mood: "thinking",
      title: label + " in " + m.daysSince + " days?",
      body: label + " hasn't been served in " + m.daysSince + " days — keep it in rotation 2–3× a week.",
      actions: [{ label: "We have " + label, kind: "intent", text: "We have " + label }],
    });
  }

  // 7. Quota (free tier, after the plan exists).
  if (!isPro && usageLeftToday <= 0 && plan?.date === today) {
    nudges.push({
      id: "quota",
      priority: 7,
      tone: "butter",
      mood: "happy",
      title: "Today's free plan is already on the table",
      body: "Pro unlocks unlimited plans, swaps and the pantry planner — first 7 days free.",
      actions: [{ label: "See Pro", kind: "link", href: "/pricing" }],
    });
  }

  return nudges.sort((a, b) => a.priority - b.priority);
}

export function topNudge(nudges: Nudge[]): Nudge | null {
  return nudges[0] ?? null;
}
