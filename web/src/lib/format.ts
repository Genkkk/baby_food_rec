/**
 * Presentation helpers — dates, ages, greetings, amounts, slot labels.
 * Pure functions; no React.
 */

import { RECIPES } from "@/data/recipes";
import {
  MEAL_SLOT_LABELS,
  SLOT_ORDER,
  SLOT_WINDOWS,
  type LogAmount,
  type LogSlot,
  type MealSlot,
  type RecipeIngredient,
} from "@/lib/domain/types";
import { ageInMonths } from "@/lib/domain/stages";

export function greetingFor(hour: number): string {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  if (hour < 21) return "Evening";
  return "Night night";
}

/** Human age: "2 weeks old" under a month, "8 months old", then "1 year, 3 months old" (no day counts). */
export function formatAge(birthDate: string, today = new Date()): string {
  const b = new Date(birthDate + "T00:00:00Z");
  const t = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  let months = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth());
  if (t.getUTCDate() < b.getUTCDate()) months -= 1;
  months = Math.max(months, 0);
  if (months === 0) {
    const weeks = Math.max(0, Math.floor((t.getTime() - b.getTime()) / (7 * 86400000)));
    return weeks <= 1 ? "Newborn" : weeks + " weeks old";
  }
  if (months < 24) return months + (months === 1 ? " month old" : " months old");
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return years + (years === 1 ? " year" : " years") + (rest ? ", " + rest + (rest === 1 ? " month" : " months") : "") + " old";
}

export function ageLabel(birthDate: string, today = new Date()): string {
  return ageInMonths(birthDate, today) + " months";
}

export function formatDateShort(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatDateLong(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function weekdayShort(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });
}

export function slotLabel(slot: LogSlot): string {
  return slot === "extra" ? "Extra" : MEAL_SLOT_LABELS[slot];
}

/** "7–10am" style window label for a slot. */
export function slotWindowLabel(slot: MealSlot): string {
  const w = SLOT_WINDOWS[slot];
  const short = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const ampm = h < 12 ? "am" : "pm";
    const hh = h % 12 === 0 ? 12 : h % 12;
    return m === 0 ? `${hh}${ampm}` : `${hh}:${String(m).padStart(2, "0")}${ampm}`;
  };
  return `${short(w.start)}–${short(w.end)}`;
}

export function slotOrderIndex(slot: LogSlot): number {
  return slot === "extra" ? SLOT_ORDER.length : SLOT_ORDER.indexOf(slot as MealSlot);
}

/** Amount in the profile's units first, the other in parentheses. */
export function amountFor(ing: RecipeIngredient, units: "us" | "metric"): string {
  return units === "us" ? `${ing.amountUs} (${ing.amountMetric})` : `${ing.amountMetric} (${ing.amountUs})`;
}

export function recipeName(id: string | null): string {
  if (!id) return "";
  return RECIPES.find((r) => r.id === id)?.name ?? "";
}

export const LOG_FACE_LABELS: Record<LogAmount, string> = {
  loved: "Loved it",
  some: "Ate some",
  none: "Not today",
};

export function timeLabel(slot: MealSlot): string {
  return slotWindowLabel(slot);
}

/** "9 months" under 2, then "2 years" / "2½ years" style for whole years. */
export function monthsLabel(months: number): string {
  if (months >= 24 && months % 12 === 0) return months / 12 + " years";
  return months + " months";
}
