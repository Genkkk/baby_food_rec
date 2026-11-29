import { FOODS } from "@/data/foods";
import { ageInMonths, stageForAge } from "./stages";
import { foodsInRecipe, isIronRichLog, localIsoDate } from "./tracking";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type MealLog,
  type PlanHistoryEntry,
} from "./types";

/**
 * Well-visit companion (TT-07) — pure date + data maths around the AAP /
 * Bright Futures well-child schedule. The visits are the calendar US parents
 * already think in; the app uses them as moments to hand over a clean one-pager.
 */

/** AAP well-child visits inside TinyTable's window, in completed months. */
export const WELL_VISIT_MONTHS = [6, 9, 12, 15, 18, 24, 30, 36] as const;

export interface Visit {
  months: number;
  /** ISO date of the visit (birth date + N months, clamped to the month end). */
  date: string;
  /** Positive when the visit is still ahead, 0 on the day, negative after. */
  daysUntil: number;
  label: string;
}

const DAY_MS = 86400000;
const utc = (iso: string) => new Date(iso + "T00:00:00Z");
const isoOf = (d: Date) => d.toISOString().slice(0, 10);

/** `birthDate` plus N completed months; the 31st becomes the 30th in short months. */
export function addMonthsClamped(iso: string, months: number): string {
  const b = utc(iso);
  const y = b.getUTCFullYear();
  const m = b.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return isoOf(new Date(Date.UTC(y, m, Math.min(b.getUTCDate(), lastDay))));
}

function daysBetween(a: string, b: string): number {
  return Math.round((utc(b).getTime() - utc(a).getTime()) / DAY_MS);
}

/** Every scheduled visit with its date and how far away it is from `today`. */
export function visits(birthDate: string, today: Date = new Date()): Visit[] {
  const t = localIsoDate(today);
  return WELL_VISIT_MONTHS.map((months) => {
    const date = addMonthsClamped(birthDate, months);
    return { months, date, daysUntil: daysBetween(t, date), label: months + "-month checkup" };
  });
}

/** The visit that is today or in the next 3 days — the prep window — or null. */
export function upcomingVisit(birthDate: string, today: Date = new Date()): Visit | null {
  return visits(birthDate, today).find((v) => v.daysUntil >= 0 && v.daysUntil <= 3) ?? null;
}

export interface VisitPrep {
  baby: { name: string; ageMonths: number; stage: string };
  /** Average meals per logged day over the last 7 days (0 when nothing is logged). */
  mealsPerDay: number;
  loggedDays7: number;
  ironDays7: number;
  avoided: AllergenGroup[];
  /** The whole Big-9 board with dates, for the visit. */
  allergens: {
    group: AllergenGroup;
    status: "untried" | "observing" | "cleared" | "reacted" | "avoided";
    firstTriedDate?: string;
    resolvedAt?: string;
    lastServedDate?: string;
    note?: string;
  }[];
  reactions: MealLog[];
  /** Food names loved ≥ 2 times / refused ≥ 2 times in the last 14 days. */
  lovedFoods: string[];
  refusedFoods: string[];
  questions: string[];
}

const label = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/** Foods a parent would name to a doctor — never a seasoning or a pure oil. */
function worthMentioning(foodId: string): boolean {
  const f = FOODS.find((x) => x.id === foodId);
  return f !== undefined && f.category !== "herb_spice" && foodId !== "olive-oil" && foodId !== "avocado-oil";
}

/**
 * Everything a pediatrician asks about feeding, in one object (TT-07):
 * age, meals a day, iron days, the allergen board with dates, reactions,
 * what's loved and refused, and the questions worth asking. Pure; `history`
 * is accepted so callers pass the same bundle the planner gets.
 */
export function visitPrep(
  profile: BabyProfile,
  exposures: AllergenExposure[],
  logs: MealLog[],
  history: PlanHistoryEntry[] = [],
  today: Date = new Date(),
): VisitPrep {
  void history;
  const t = localIsoDate(today);
  const ageMonths = ageInMonths(profile.birthDate, utc(t));
  const since7 = isoOf(new Date(utc(t).getTime() - 6 * DAY_MS));
  const since14 = isoOf(new Date(utc(t).getTime() - 13 * DAY_MS));
  const inWindow = (l: MealLog, since: string) => l.date >= since && l.date <= t;

  // Meals per day over days the parent actually logged (honest when logging is sparse).
  const days7 = new Map<string, number>();
  for (const l of logs) if (inWindow(l, since7)) days7.set(l.date, (days7.get(l.date) ?? 0) + 1);
  const loggedDays7 = days7.size;
  const mealsPerDay = loggedDays7 === 0 ? 0 : Math.round(([...days7.values()].reduce((a, b) => a + b, 0) / loggedDays7) * 10) / 10;

  const byDate7 = new Map<string, MealLog[]>();
  for (const l of logs) if (inWindow(l, since7)) byDate7.set(l.date, [...(byDate7.get(l.date) ?? []), l]);
  const ironDays7 = [...byDate7.values()].filter((day) => day.some(isIronRichLog)).length;

  const byGroup = new Map(exposures.map((e) => [e.group, e] as const));
  const allergens: VisitPrep["allergens"] = ALLERGEN_GROUPS.map((group) => {
    const e = byGroup.get(group);
    const status = e?.status === "reacted" ? "reacted" : profile.allergenAvoid.includes(group) ? "avoided" : (e?.status ?? "untried");
    return {
      group,
      status,
      ...(e?.firstTriedDate ? { firstTriedDate: e.firstTriedDate } : {}),
      ...(e?.resolvedAt ? { resolvedAt: e.resolvedAt } : {}),
      ...(e?.lastServedDate ? { lastServedDate: e.lastServedDate } : {}),
      ...(e?.note ? { note: e.note } : {}),
    };
  });

  // Loved / refused foods, last 14 days — same evidence bar as the journal notes.
  const stats = new Map<string, { loved: number; none: number }>();
  for (const l of logs) {
    if (l.reaction || !inWindow(l, since14)) continue;
    for (const id of foodsInRecipe(l.recipeId, l.foodIds)) {
      if (!worthMentioning(id)) continue; // not olive oil or cinnamon
      const s = stats.get(id) ?? { loved: 0, none: 0 };
      if (l.amount === "loved") s.loved++;
      else if (l.amount === "none") s.none++;
      stats.set(id, s);
    }
  }
  const names = new Map(FOODS.map((f) => [f.id, f.name.replace(/\s*\([^)]*\)/, "")]));
  const lovedFoods = [...stats].filter(([, s]) => s.loved >= 2 && s.loved > s.none).map(([id]) => names.get(id) ?? id).sort();
  const refusedFoods = [...stats].filter(([, s]) => s.none >= 2 && s.none > s.loved).map(([id]) => names.get(id) ?? id).sort();

  const questions: string[] = [];
  const firstName = profile.name || "the baby";
  if (ironDays7 < 5) questions.push(`Is ${firstName} getting enough iron? ${ironDays7} iron-rich day${ironDays7 === 1 ? "" : "s"} this week.`);
  if (allergens.some((a) => a.status === "observing")) questions.push("Any group we should introduce sooner, or hold back for now?");
  if (allergens.some((a) => a.status === "reacted")) questions.push("The reaction we logged: do we need a referral or a test?");
  if (refusedFoods.length > 0) questions.push(`${firstName} refuses ${refusedFoods.slice(0, 3).join(", ")}, normal for this age?`);
  if (loggedDays7 > 0 && mealsPerDay < 3) questions.push(`Is about ${mealsPerDay} meals a day plus milk enough at ${ageMonths} months?`);
  questions.push("Weight and length: are we on the curve you want?");

  return {
    baby: { name: profile.name, ageMonths, stage: stageForAge(ageMonths)?.name ?? "Not started yet" },
    mealsPerDay,
    loggedDays7,
    ironDays7,
    avoided: profile.allergenAvoid,
    allergens,
    reactions: logs
      .filter((l) => l.reaction)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    lovedFoods,
    refusedFoods,
    questions: questions.slice(0, 5),
  };
}

function shortDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return Number(m) + "/" + Number(d);
}

/** The one-pager as plain text — ready for navigator.share, the clipboard or a portal upload. */
export function buildOnePagerText(data: VisitPrep, visit?: Visit | null, today: Date = new Date()): string {
  const lines: string[] = [];
  const title = visit ? `${data.baby.name}'s ${visit.months}-month checkup: feeding summary` : `${data.baby.name}: feeding summary`;
  lines.push(title);
  lines.push(`${data.baby.ageMonths} months · ${data.baby.stage}`);
  lines.push("");
  lines.push(
    `Meals: about ${data.mealsPerDay} a day (logged ${data.loggedDays7} of the last 7 days) · ${data.ironDays7} iron-rich day${data.ironDays7 === 1 ? "" : "s"}`,
  );
  lines.push("");
  lines.push("Allergens (Big 9):");
  for (const a of data.allergens) {
    const when =
      a.status === "cleared"
        ? `cleared ${a.resolvedAt ? shortDate(a.resolvedAt) : ""}${a.lastServedDate ? `, last served ${shortDate(a.lastServedDate)}` : ""}`
        : a.status === "observing"
          ? `watching, first taste ${a.firstTriedDate ? shortDate(a.firstTriedDate) : ""}`
          : a.status === "reacted"
            ? `reacted ${a.resolvedAt ? shortDate(a.resolvedAt) : ""}${a.note ? ` (${a.note})` : ""}`
            : a.status === "avoided"
              ? "on the avoid list"
              : "not tried yet";
    lines.push(`- ${label(a.group)}: ${when}`);
  }
  if (data.reactions.length > 0) {
    lines.push("");
    lines.push("Reactions logged:");
    for (const r of data.reactions.slice(0, 5)) {
      lines.push(`- ${shortDate(r.date)}: ${r.reactionNote || "reaction flagged"}`);
    }
  }
  if (data.lovedFoods.length > 0) lines.push("", "Loves: " + data.lovedFoods.join(", "));
  if (data.refusedFoods.length > 0) lines.push("", "Refuses: " + data.refusedFoods.join(", "));
  if (data.questions.length > 0) {
    lines.push("");
    lines.push("Questions for the doctor:");
    for (const q of data.questions) lines.push("- " + q);
  }
  lines.push("");
  lines.push("From TinyTable · " + localIsoDate(today));
  lines.push("Educational information, not medical advice. Always check with your pediatrician.");
  return lines.join("\n");
}