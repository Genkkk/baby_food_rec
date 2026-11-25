/**
 * PackNote (TT-10) — the lunch-card note for daycare days. Mounted by the
 * lead inside MealCard: packable recipes get a lilac "travels well" chip,
 * fragile ones offer a swap, and daycare-provided lunches say to just log
 * what they report. Two lines max.
 */

"use client";

import { Button, Chip } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import type { MealSlot, Recipe } from "@/lib/domain/types";

/**
 * A lunch that survives a lunchbox: freezer-friendly or no-cook, or a shape
 * little fingers hold. (servingsPerBatch intentionally not counted — every
 * recipe in the data has one, which would make the "best fresh" note
 * unreachable.)
 */
export function isPackableRecipe(recipe: Recipe): boolean {
  return (
    recipe.tags.includes("freezer-friendly") ||
    recipe.tags.includes("no-cook") ||
    recipe.texture === "finger_food" ||
    recipe.texture === "soft_pieces"
  );
}

export interface PackNoteProps {
  slot: MealSlot;
  recipe: Recipe;
  /** ISO date of the meal — its weekday decides whether it is a daycare day. */
  date: string;
  onSwap: () => void;
}

export function PackNote({ slot, recipe, date, onSwap }: PackNoteProps) {
  const app = useApp();
  if (!app.hydrated) return null;
  const daycare = app.daycare;
  // Only lunch changes hands at daycare; other slots stay silent.
  if (!daycare || slot !== "lunch") return null;

  const at = new Date(date + "T12:00:00");
  const weekday = at.getDay();
  if (!daycare.days.includes(weekday)) return null;
  const dayName = at.toLocaleDateString("en-US", { weekday: "long" });

  if (daycare.lunch === "daycare") {
    return (
      <p className="mt-2 rounded-input border-2 border-sky bg-sky-soft/60 px-3 py-2 text-[13px] font-bold leading-snug text-sky-deep">
        Daycare provides lunch on {dayName} — log what they say she ate.
      </p>
    );
  }

  if (isPackableRecipe(recipe)) {
    return (
      <div className="mt-2">
        <Chip tone="lilac" className="max-w-full text-[12px] leading-snug">
          Pack for daycare: {recipe.name} travels well
        </Chip>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-input border-2 border-butter bg-butter-soft/70 px-3 py-2">
      <p className="min-w-0 flex-1 text-[13px] font-bold leading-snug text-butter-deep">
        This one is best fresh — swap for a packable lunch?
      </p>
      <Button size="sm" variant="secondary" onClick={onSwap}>
        Swap
      </Button>
    </div>
  );
}
