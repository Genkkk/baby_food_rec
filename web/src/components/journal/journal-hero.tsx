"use client";

import Link from "next/link";
import { CheckIcon, FlameIcon, PlusIcon } from "@phosphor-icons/react";
import { FOODS } from "@/data/foods";
import { foodsInRecipe, type WeekSummary } from "@/lib/domain/tracking";
import { ageInMonths } from "@/lib/domain/stages";
import { tierFor } from "@/lib/domain/praise";
import type { Food, FoodCategory, MealLog } from "@/lib/domain/types";
import { Button, Dish, Panel, SectionHeader, cn } from "@/components/ds";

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

export function JournalHero({ tried, summary }: { tried: number; summary: WeekSummary; babyName?: string }) {
  const pct = Math.min(1, tried / PASSPORT_GOAL);
  const streak = summary.streak;
  // A calm reward moment: the sticker for the streak just reached, said once in a line.
  const tier = tierFor(streak);
  const justEarned = tier && tier.days === streak ? tier : null;

  return (
    <Panel as="section" aria-label="Foods tried and streak" data-testid="journal-hero" className="p-5 md:p-6">
      <p className="t-footnote text-fg-muted">Foods tried</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="tabular font-heading text-[64px] font-semibold leading-[0.95] tracking-tight text-fg">{tried}</span>
        <span className="t-callout tabular text-fg-muted">of {PASSPORT_GOAL} first foods</span>
      </p>

      <div
        role="progressbar"
        aria-label={`Foods tried, out of ${PASSPORT_GOAL}`}
        aria-valuemin={0}
        aria-valuemax={PASSPORT_GOAL}
        aria-valuenow={tried}
        className="mt-4 h-2 overflow-hidden rounded-full bg-sunken"
      >
        <span
          className="block h-full rounded-full bg-ok transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(pct * 100, tried > 0 ? 2 : 0)}%` }}
        />
      </div>

      <dl className={cn("mt-5 grid border-t border-hairline pt-4", streak > 0 && "grid-cols-2 divide-x divide-hairline")}>
        <div className={streak > 0 ? "pr-4" : ""}>
          <dt className="t-footnote text-fg-muted">This week</dt>
          <dd className="mt-1 font-heading leading-none text-fg">
            <span className="tabular text-[24px] font-semibold">{summary.mealsLogged}</span>
            <span className="t-footnote ml-1 text-fg-muted">{summary.mealsLogged === 1 ? "meal logged" : "meals logged"}</span>
          </dd>
        </div>
        {streak > 0 ? (
          <div role="group" aria-label={`Streak: ${streak} ${streak === 1 ? "day" : "days"}`} className="pl-4">
            <dt className="t-footnote flex items-center gap-1.5 text-fg-muted">
              <FlameIcon size={16} weight="fill" aria-hidden className="text-brand" />
              Streak
            </dt>
            <dd className="mt-1 font-heading leading-none text-fg">
              <span className="tabular text-[24px] font-semibold">{streak}</span>
              <span className="t-footnote ml-1 text-fg-muted">{streak === 1 ? "day" : "days"}</span>
            </dd>
          </div>
        ) : null}
      </dl>

      {justEarned ? (
        <p className="t-callout mt-4 rounded-control bg-ok-soft px-3.5 py-2.5 text-ok-fg">
          <span className="font-semibold">{justEarned.sticker} sticker earned.</span> {justEarned.title}.
        </p>
      ) : null}
    </Panel>
  );
}

/**
 * The zero state: nothing logged yet. Not a blank dashboard of zeros but a
 * welcome with one clear action, and three good first foods as a preview
 * of what this page fills up with.
 */
export function JournalWelcome({ babyName, birthDate, onAdd }: { babyName?: string; birthDate?: string; onAdd: () => void }) {
  const ideas = nextFoods(new Set(), birthDate, 3);
  return (
    <Panel as="section" aria-labelledby="welcome-heading" data-testid="journal-welcome" className="p-5 md:p-6">
      <div aria-hidden className="flex -space-x-3">
        {ideas.map((f, i) => (
          <Dish key={f.id} foodId={f.id} size={64} tone={(["breakfast", "lunch", "snack"] as const)[i % 3]} className="ring-4 ring-surface" />
        ))}
      </div>
      <h2 id="welcome-heading" className="t-title mt-4 text-fg">
        {possessive(babyName)} food story starts with one meal
      </h2>
      <p className="t-body mt-2 max-w-[46ch] text-fg-muted">
        {`Log what ${babyName ?? "your baby"} ate, even a few spoonfuls. Foods tried, the week and the pediatrician summary all fill in from there.`}
      </p>
      <Button size="lg" className="mt-5" icon={<PlusIcon size={18} weight="bold" />} onClick={onAdd}>
        Log the first meal
      </Button>
    </Panel>
  );
}

/**
 * Every food tried as a small plate, newest first, then a row of faded
 * plates for what could come next, so the grid reads as a path, not a
 * trophy shelf. Each plate opens the food guide.
 */
export function TastingPassport({ tried, birthDate }: { tried: TriedFood[]; birthDate?: string }) {
  const SHOWN = 16;
  const stamps = tried.slice(-SHOWN).reverse();
  const hidden = tried.length - stamps.length;
  // Finish the current row of 4, then one row (or two, early on) of ideas.
  const fill = ((4 - (stamps.length % 4)) % 4) + (stamps.length < 4 ? 8 : 4);
  const outlines = nextFoods(new Set(tried.map((t) => t.food.id)), birthDate, fill);

  return (
    <section aria-labelledby="tried-heading">
      <SectionHeader
        id="tried-heading"
        title={tried.length === 0 ? "Good first foods" : "On the plate so far"}
        description={
          tried.length === 0
            ? "Iron-rich picks for the first weeks. Tap one for how to serve it."
            : `Newest first${hidden > 0 ? `, latest ${SHOWN} shown` : ""}. The rest are ideas for next.`
        }
      />
      <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-6 lg:grid-cols-4" aria-label="Foods tried">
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

const CATEGORY_TONE: Partial<Record<FoodCategory, "breakfast" | "lunch" | "snack" | "dinner">> = {
  grain: "breakfast",
  egg: "breakfast",
  dairy: "breakfast",
  fruit: "snack",
  vegetable: "lunch",
  legume: "lunch",
  meat: "dinner",
  fish: "dinner",
};

function FoodPlate({ food, tried }: { food: Food; tried: boolean }) {
  const name = shortName(food);
  return (
    <li>
      <Link
        href={`/foods/${food.id}`}
        aria-label={`${name}: ${tried ? "tried" : "not tried yet"}`}
        className="group flex min-h-11 flex-col items-center gap-1.5 rounded-control py-1"
      >
        <span className="relative">
          <Dish
            foodId={food.id}
            size={52}
            tone={CATEGORY_TONE[food.category] ?? "neutral"}
            className="transition-transform duration-150 ease-out group-hover:-translate-y-0.5 group-active:scale-95"
          />
          {tried ? (
            <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ok text-fg-inverse ring-2 ring-canvas">
              <CheckIcon size={11} weight="bold" />
            </span>
          ) : null}
        </span>
        <span className={cn("t-caption line-clamp-3 max-w-full break-words px-0.5 text-center font-medium leading-tight", tried ? "text-fg" : "text-fg-muted")}>
          {name}
        </span>
      </Link>
    </li>
  );
}
