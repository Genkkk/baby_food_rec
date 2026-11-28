"use client";

import Link from "next/link";
import { FlameIcon } from "@phosphor-icons/react";
import { FOODS } from "@/data/foods";
import { foodsInRecipe, type WeekSummary } from "@/lib/domain/tracking";
import { ageInMonths } from "@/lib/domain/stages";
import { tierFor } from "@/lib/domain/praise";
import type { Food, FoodCategory, MealLog } from "@/lib/domain/types";
import { Dish, Panel, SectionHeader, cn } from "@/components/ds";

/**
 * Progress hero: one number (foods tried) with the streak beside it, and
 * the "foods tried" collection below the fold. Calm on purpose: the number
 * is the reward; no confetti, no mascot.
 */

/** Seasonings, oils and pantry staples are not "foods tried". */
const NOT_A_FIRST_FOOD: FoodCategory[] = ["herb_spice", "fat_oil", "pantry"];
const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f] as const));

/** The collection's goal: every first food in the database (same exclusions as foodsTried), so it is reachable. */
export const PASSPORT_GOAL = FOODS.filter((f) => !NOT_A_FIRST_FOOD.includes(f.category)).length;

export interface TriedFood {
  food: Food;
  firstDate: string;
}

/** Every first food that has been on a logged plate, oldest first. */
export function foodsTried(logs: MealLog[]): TriedFood[] {
  const first = new Map<string, string>();
  for (const log of logs) {
    for (const id of foodsInRecipe(log.recipeId, log.foodIds)) {
      const prev = first.get(id);
      if (!prev || log.date < prev) first.set(id, log.date);
    }
  }
  const out: TriedFood[] = [];
  for (const [id, date] of first) {
    const food = FOOD_BY_ID.get(id);
    if (food && !NOT_A_FIRST_FOOD.includes(food.category)) out.push({ food, firstDate: date });
  }
  return out.sort((a, b) => (a.firstDate === b.firstDate ? a.food.name.localeCompare(b.food.name) : a.firstDate < b.firstDate ? -1 : 1));
}

/** Untried, age-appropriate, non-allergen foods (allergens live on the Allergens view). Iron-rich first. */
function nextFoods(tried: Set<string>, birthDate: string | undefined, count: number): Food[] {
  const age = birthDate ? ageInMonths(birthDate) : 6;
  return FOODS.filter(
    (f) =>
      !tried.has(f.id) &&
      !NOT_A_FIRST_FOOD.includes(f.category) &&
      f.allergenGroup === null &&
      // rice is rotated for arsenic (FDA), never pushed as a "next" food
      !f.id.includes("rice") &&
      f.minAgeMonths <= Math.max(6, age),
  )
    .sort((a, b) => Number(Boolean(b.ironRich)) - Number(Boolean(a.ironRich)))
    .slice(0, count);
}

const shortName = (f: Food) => f.name.replace(/\s*\([^)]*\)/g, "").split(",")[0].trim();
const possessive = (name?: string) => (name ? (name.endsWith("s") ? `${name}'` : `${name}'s`) : "Your baby's");

export function JournalHero({ tried, summary, babyName }: { tried: number; summary: WeekSummary; babyName?: string }) {
  const pct = Math.min(1, tried / PASSPORT_GOAL);
  const streak = summary.streak;
  // A calm reward moment: the sticker for the streak just reached, said once in a line.
  const tier = tierFor(streak);
  const justEarned = tier && tier.days === streak ? tier : null;

  return (
    <Panel as="section" aria-label="Foods tried and streak" data-testid="journal-hero" className="p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="t-footnote text-fg-subtle">Foods tried</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="tabular font-heading text-[64px] font-semibold leading-[0.95] tracking-tight text-fg">{tried}</span>
            <span className="t-callout tabular text-fg-muted">of {PASSPORT_GOAL} first foods</span>
          </p>
        </div>
        <div
          className="flex shrink-0 flex-col items-end rounded-control bg-sunken px-3.5 py-2.5"
          aria-label={`Streak: ${streak} ${streak === 1 ? "day" : "days"}`}
          role="group"
        >
          <span className="t-footnote flex items-center gap-1 text-fg-subtle">
            <FlameIcon size={14} weight="fill" aria-hidden className={streak > 0 ? "text-brand" : "text-fg-subtle"} />
            Streak
          </span>
          <span className="mt-0.5 font-heading leading-none text-fg">
            <span className="tabular text-[28px] font-semibold">{streak}</span>
            <span className="t-footnote ml-1 text-fg-muted">{streak === 1 ? "day" : "days"}</span>
          </span>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={`Foods tried, out of ${PASSPORT_GOAL}`}
        aria-valuemin={0}
        aria-valuemax={PASSPORT_GOAL}
        aria-valuenow={tried}
        className="mt-5 h-2 overflow-hidden rounded-full bg-sunken"
      >
        <span
          className="block h-full rounded-full bg-brand transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(pct * 100, tried > 0 ? 2 : 0)}%` }}
        />
      </div>

      <p className="t-callout mt-3 text-fg-muted">
        {justEarned ? (
          <>
            <span className="font-semibold text-brand-fg">{justEarned.sticker} sticker earned.</span> {justEarned.title}.
          </>
        ) : tried === 0 ? (
          `${possessive(babyName)} list is empty. Log a meal and every new food lands here.`
        ) : (
          `${summary.mealsLogged} ${summary.mealsLogged === 1 ? "meal" : "meals"} logged this week. Every new food counts.`
        )}
      </p>
    </Panel>
  );
}

/**
 * Every food tried as a small plate, newest first, then a row of faded
 * plates for what could come next, so the grid reads as a path, not a
 * trophy shelf. Each plate opens the food guide.
 */
export function TastingPassport({ tried, birthDate }: { tried: TriedFood[]; birthDate?: string }) {
  const SHOWN = 15;
  const stamps = tried.slice(-SHOWN).reverse();
  const hidden = tried.length - stamps.length;
  // Finish the current row of 5, then one row (or two, early on) of ideas.
  const fill = ((5 - (stamps.length % 5)) % 5) + (stamps.length < 5 ? 10 : 5);
  const outlines = nextFoods(new Set(tried.map((t) => t.food.id)), birthDate, fill);

  return (
    <section aria-labelledby="tried-heading">
      <SectionHeader
        id="tried-heading"
        title="Foods tried"
        description={
          tried.length === 0
            ? "Faded plates are good first foods to try."
            : `${tried.length} so far${hidden > 0 ? `, latest ${SHOWN} shown` : ""}. Faded plates are ideas for next.`
        }
      />
      <ul className="grid grid-cols-5 gap-x-1 gap-y-3" aria-label="Foods tried">
        {stamps.map(({ food }) => (
          <FoodPlate key={food.id} food={food} tried />
        ))}
        {outlines.map((food) => (
          <FoodPlate key={food.id} food={food} tried={false} />
        ))}
      </ul>
    </section>
  );
}

function FoodPlate({ food, tried }: { food: Food; tried: boolean }) {
  const name = shortName(food);
  return (
    <li>
      <Link
        href={`/foods/${food.id}`}
        aria-label={`${name}: ${tried ? "tried" : "not tried yet"}`}
        className="group flex min-h-11 flex-col items-center gap-1.5 rounded-control py-1"
      >
        <Dish
          foodId={food.id}
          size={52}
          tone={tried ? "brand" : "neutral"}
          className={cn(
            "transition-transform duration-150 ease-out group-hover:-translate-y-0.5 group-active:scale-95",
            !tried && "opacity-45 grayscale group-hover:opacity-80",
          )}
        />
        <span className={cn("t-caption line-clamp-1 max-w-full px-0.5 text-center font-medium", tried ? "text-fg" : "text-fg-subtle")}>
          {name}
        </span>
      </Link>
    </li>
  );
}
