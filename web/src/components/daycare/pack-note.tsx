/**
 * PackNote (TT-10): the lunch note for daycare days, mounted under a lunch
 * meal. Packable recipes get a quiet "travels well" tag, fragile ones offer
 * a swap, and daycare-provided lunches say to log what they report. Two
 * lines max, never louder than the meal itself.
 */

"use client";

import { BackpackIcon, InfoIcon } from "@phosphor-icons/react";
import { Badge, Button } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import type { MealSlot, Recipe } from "@/lib/domain/types";

/**
 * A lunch that survives a lunchbox: freezer-friendly or no-cook, or a shape
 * little fingers hold. (servingsPerBatch intentionally not counted: every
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
  /** ISO date of the meal: its weekday decides whether it is a daycare day. */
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
      <p className="t-footnote mt-2 flex items-start gap-2 rounded-control bg-info-soft px-3 py-2 text-fg">
        <InfoIcon size={16} weight="fill" aria-hidden className="mt-px shrink-0 text-info" />
        <span>Daycare provides lunch on {dayName}. Log what they report back.</span>
      </p>
    );
  }

  if (isPackableRecipe(recipe)) {
    return (
      <div className="mt-2">
        <Badge tone="brand" icon={<BackpackIcon size={13} weight="bold" aria-hidden />} className="h-auto min-h-6 max-w-full whitespace-normal py-0.5 leading-snug">
          Pack for daycare: {recipe.name} travels well
        </Badge>
      </div>
    );
  }

  return (
    <div className="mt-2 flex items-center gap-2 rounded-control bg-warn-soft py-1 pl-3 pr-1">
      <BackpackIcon size={16} weight="bold" aria-hidden className="shrink-0 text-warn" />
      <p className="t-footnote min-w-0 flex-1 text-fg">This one is best fresh. Swap for a packable lunch?</p>
      <Button variant="plain" size="sm" onClick={onSwap} className="text-warn">
        Swap
      </Button>
    </div>
  );
}
