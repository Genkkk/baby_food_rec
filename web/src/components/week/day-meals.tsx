"use client";

import { LockSimpleIcon, ShuffleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo } from "react";
import { Badge, Dish, IconButton, Skeleton, cn } from "@/components/ds";
import { shortAllergen } from "@/components/today/meal-facts";
import { RECIPES } from "@/data/recipes";
import { SLOT_ORDER, TEXTURE_LABELS, type MealSlot } from "@/lib/domain/types";
import { weekdayLongOf, type WeekDay } from "@/lib/domain/week";
import { slotLabel, slotWindowLabel } from "@/lib/format";

const SLOT_TEXT: Record<MealSlot, string> = {
  breakfast: "text-breakfast",
  lunch: "text-lunch",
  snack: "text-snack",
  dinner: "text-dinner",
};

function SlotLine({ slot }: { slot: MealSlot }) {
  return (
    <span className={cn("t-footnote flex items-center gap-1.5 font-semibold", SLOT_TEXT[slot])}>
      {slotLabel(slot)}
      <span aria-hidden className="font-normal text-fg-subtle">
        ·
      </span>
      <span className="tabular font-normal text-fg-subtle">{slotWindowLabel(slot)}</span>
    </span>
  );
}

const listCls = "divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised";

/**
 * One day's four meals as an inset list: Dish thumbnail, slot and time, the
 * recipe (tap opens cook mode for that date), and a Swap button on the right
 * edge where the thumb rests. Locked (Pro) days show the four slots dimmed
 * behind a lock; days being planned show shape-matched skeletons.
 */
export function DayMeals({
  day,
  locked,
  waiting,
  swappingSlot,
  onSwap,
}: {
  day: WeekDay;
  locked: boolean;
  /** This day has no plan yet and the planner will get to it. */
  waiting: boolean;
  swappingSlot: MealSlot | null;
  onSwap: (slot: MealSlot) => void;
}) {
  const recipes = useMemo(() => new Map(RECIPES.map((r) => [r.id, r] as const)), []);
  const dayName = weekdayLongOf(day.date);

  if (locked) {
    return (
      <ul className={listCls} aria-label={dayName + " meals, available with Pro"}>
        {SLOT_ORDER.map((slot) => (
          <li key={slot} className="flex min-h-[76px] items-center gap-3 px-4 py-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-sunken text-fg-subtle">
              <LockSimpleIcon size={18} weight="bold" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <SlotLine slot={slot} />
              <span className="mt-1.5 block h-3 w-32 rounded-full bg-sunken" aria-hidden />
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (!day.plan) {
    if (waiting) {
      return (
        <ul className={listCls} aria-busy="true" aria-label={"Planning " + dayName}>
          {SLOT_ORDER.map((slot) => (
            <li key={slot} className="flex min-h-[76px] items-center gap-3 px-4 py-3">
              <Skeleton className="h-14 w-14 rounded-full" />
              <span className="min-w-0 flex-1 space-y-2">
                <SlotLine slot={slot} />
                <Skeleton className="h-4 w-40" />
              </span>
            </li>
          ))}
        </ul>
      );
    }
    return (
      <div className="rounded-panel bg-sunken px-5 py-8 text-center">
        <p className="t-body-strong text-fg">{day.isPast ? dayName + " has passed" : "Nothing planned yet"}</p>
        <p className="t-footnote mt-1 text-fg-subtle">
          {day.isPast ? "Pick a day ahead to see its meals." : "This day plans itself once the planner is back."}
        </p>
      </div>
    );
  }

  return (
    <ul className={listCls} aria-label={dayName + " meals"}>
      {SLOT_ORDER.map((slot) => {
        const pick = day.plan?.meals[slot] ?? null;
        const recipe = pick ? (recipes.get(pick.recipeId) ?? null) : null;
        if (!pick || !recipe) {
          return (
            <li key={slot} className="flex min-h-[76px] items-center gap-3 px-4 py-3">
              <Dish size={56} tone="neutral" />
              <span className="min-w-0 flex-1">
                <SlotLine slot={slot} />
                <span className="t-callout mt-0.5 block text-fg-muted">{day.plan?.slotNotes?.[slot] ?? "Nothing planned for this meal."}</span>
              </span>
            </li>
          );
        }
        const swapping = swappingSlot === slot;
        const total = recipe.prepMin + recipe.cookMin;
        return (
          <li key={slot} className="flex items-center gap-1 pr-2">
            <Link
              href={"/cook/" + recipe.id + "?slot=" + slot + "&date=" + day.date}
              className="group flex min-h-[76px] min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-1 transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06]"
            >
              <span className={cn("rounded-full transition-[transform,opacity] duration-200", swapping && "scale-90 opacity-50 motion-safe:animate-pulse")}>
                <Dish recipeId={recipe.id} size={56} tone={slot} />
              </span>
              <span className="min-w-0 flex-1">
                <SlotLine slot={slot} />
                <span className="t-body-strong mt-0.5 line-clamp-2 text-fg">{recipe.name}</span>
                <span className="t-footnote tabular mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-fg-subtle">
                  <span>
                    {total} min · {TEXTURE_LABELS[recipe.texture]}
                  </span>
                  {pick.introducesAllergen ? <Badge tone="info">First {shortAllergen(pick.introducesAllergen)}</Badge> : null}
                </span>
              </span>
            </Link>
            <IconButton
              label={"Swap " + slotLabel(slot).toLowerCase() + " on " + dayName}
              onClick={() => onSwap(slot)}
              disabled={swappingSlot !== null}
              aria-busy={swapping || undefined}
              className="text-fg-muted"
            >
              <ShuffleIcon size={20} weight="bold" aria-hidden className={swapping ? "motion-safe:animate-spin" : undefined} />
            </IconButton>
          </li>
        );
      })}
    </ul>
  );
}
