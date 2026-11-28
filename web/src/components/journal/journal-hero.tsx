"use client";

import Link from "next/link";
import { FOODS } from "@/data/foods";
import { foodsInRecipe, type WeekSummary } from "@/lib/domain/tracking";
import { ageInMonths } from "@/lib/domain/stages";
import type { Food, FoodCategory, MealLog } from "@/lib/domain/types";
import { Plate, type PlateTone } from "@/components/ui";
import { FoodArt } from "./art";

/**
 * Journal v4 hero + tasting passport. Progress is the retention emotion in
 * this category, so it is drawn, not written: one giant tabular number on
 * an ink field, a streak meter, a seven-bar week, and every food tried
 * collected as a stamp in a passport grid.
 */

/** Seasonings, oils and pantry staples are not "foods tried". */
const NOT_A_FIRST_FOOD: FoodCategory[] = ["herb_spice", "fat_oil", "pantry"];
const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f] as const));

/** The passport's goal: every first food in the database (same exclusions as foodsTried), so it is reachable. */
export const PASSPORT_GOAL = FOODS.filter((f) => !NOT_A_FIRST_FOOD.includes(f.category)).length;

const CATEGORY_TONE: Record<FoodCategory, PlateTone> = {
  grain: "butter",
  vegetable: "mint",
  fruit: "peach",
  meat: "berry",
  fish: "sky",
  dairy: "sky",
  legume: "lilac",
  egg: "butter",
  nut_seed: "peach",
  fat_oil: "butter",
  herb_spice: "mint",
  pantry: "paper",
};

export interface TriedFood {
  food: Food;
  firstDate: string;
}

/** Every first food that has been on a logged plate, oldest stamp first. */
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

/** Untried, age-appropriate, non-allergen foods (allergens live on the allergen map): the passport's empty pages. Iron-rich first. */
function nextFoods(tried: Set<string>, birthDate: string | undefined, count: number): Food[] {
  const age = birthDate ? ageInMonths(birthDate) : 6;
  return FOODS.filter(
    (f) =>
      !tried.has(f.id) &&
      !NOT_A_FIRST_FOOD.includes(f.category) &&
      f.allergenGroup === null &&
      // rice is rotated for arsenic (FDA), never pushed as a "next stamp"
      !f.id.includes("rice") &&
      f.minAgeMonths <= Math.max(6, age),
  )
    .sort((a, b) => Number(Boolean(b.ironRich)) - Number(Boolean(a.ironRich)))
    .slice(0, count);
}

const shortName = (f: Food) => f.name.replace(/\s*\([^)]*\)/g, "").split(",")[0].trim();

export function JournalHero({ tried, summary, babyName }: { tried: number; summary: WeekSummary; babyName?: string }) {
  const pct = Math.min(1, tried / PASSPORT_GOAL);
  const perDay = summary.days.map((d) => Object.keys(d.logs).length);
  const maxPerDay = Math.max(4, ...perDay);
  const todayIndex = summary.days.findIndex((d) => d.isToday);

  return (
    <section
      aria-label="Progress"
      data-testid="journal-hero"
      className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-cream shadow-float"
    >
      {/* a faint plate rim in the corner: the table, from above */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full border-[18px] border-cream/[0.05]"
      />

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="kicker text-butter">Foods tried</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="nums font-display text-[76px] font-extrabold leading-[0.85] tracking-[-0.04em] text-cream">
              {tried}
            </span>
            <span className="nums text-[15px] font-semibold text-cream/70">/ {PASSPORT_GOAL} foods</span>
          </p>
          <p className="mt-2 text-[14px] leading-snug text-cream/75">
            {tried === 0
              ? `${babyName ? babyName + "'s" : "The"} passport is empty. Log a meal to stamp it.`
              : `first foods on ${babyName ? babyName + "'s" : "the"} passport`}
          </p>
        </div>

        <div className="shrink-0 rounded-[20px] bg-cream/[0.07] px-3.5 py-3 text-right">
          <p className="kicker text-cream/60">Streak</p>
          <p className="mt-1 font-display leading-none">
            <span className="nums text-[34px] font-extrabold text-cream">{summary.streak}</span>{" "}
            <span className="ml-0.5 text-[13px] font-semibold text-cream/70">{summary.streak === 1 ? "day" : "days"}</span>
          </p>
          <span aria-hidden className="mt-2 flex justify-end gap-1">
            {summary.days.map((d) => (
              <span
                key={d.date}
                className={
                  "h-1.5 w-1.5 rounded-full " +
                  (d.allPlannedLogged ? "bg-butter" : d.isToday ? "bg-cream/40" : "bg-cream/15")
                }
              />
            ))}
          </span>
        </div>
      </div>

      {/* progress to the goal */}
      <div
        role="progressbar"
        aria-label={`Foods tried, out of ${PASSPORT_GOAL}`}
        aria-valuemin={0}
        aria-valuemax={PASSPORT_GOAL}
        aria-valuenow={tried}
        className="relative mt-5 h-2.5 overflow-hidden rounded-full bg-cream/10"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-butter to-peach transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(pct * 100, tried > 0 ? 3 : 0)}%` }}
        />
      </div>

      {/* this week, as seven bars */}
      <div className="relative mt-5 flex items-end justify-between gap-4">
        <div>
          <p className="kicker text-cream/60">This week</p>
          <p className="mt-1 font-display text-[20px] font-bold leading-none text-cream">
            <span className="nums">{summary.mealsLogged}</span> {summary.mealsLogged === 1 ? "meal" : "meals"}
          </p>
        </div>
        <ol aria-hidden className="flex h-12 items-end gap-1.5">
          {perDay.map((n, i) => (
            <li key={summary.days[i].date} className="flex flex-col items-center gap-1">
              <span className="flex h-9 w-3.5 items-end overflow-hidden rounded-full bg-cream/10">
                <span
                  className={"w-full rounded-full " + (i === todayIndex ? "bg-butter" : "bg-peach")}
                  style={{ height: n === 0 ? 0 : `${Math.max(22, (n / maxPerDay) * 100)}%` }}
                />
              </span>
              <span className={"text-[10px] font-bold leading-none " + (i === todayIndex ? "text-butter" : "text-cream/50")}>
                {summary.days[i].weekdayShort.charAt(0)}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * The tasting passport: every food tried as a stamp (its art on a plate in
 * the food's colour), then the next pages as faint dashed outlines, so the
 * grid is a goal and not only a trophy cabinet. Each stamp opens the food guide.
 */
export function TastingPassport({ tried, birthDate }: { tried: TriedFood[]; birthDate?: string }) {
  const SHOWN = 15;
  const stamps = tried.slice(-SHOWN).reverse();
  const hidden = tried.length - stamps.length;
  // Finish the current row, then show one (or, early on, two) rows of next pages.
  const fill = ((5 - (stamps.length % 5)) % 5) + (stamps.length < 5 ? 10 : 5);
  const outlines = nextFoods(new Set(tried.map((t) => t.food.id)), birthDate, fill);

  return (
    <section aria-labelledby="passport-heading">
      <div className="mb-3 mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="kicker text-cocoa-faint">Collected</p>
          <h2 id="passport-heading" className="font-display text-[22px] font-bold leading-tight text-cocoa">
            Tasting passport
          </h2>
        </div>
        <p className="nums pb-0.5 text-[13px] font-semibold text-cocoa-soft">
          {tried.length} stamped{hidden > 0 ? ` · latest ${SHOWN}` : ""}
        </p>
      </div>

      <ul className="grid grid-cols-5 gap-x-1 gap-y-3" aria-label="Foods tried">
        {stamps.map(({ food }) => (
          <li key={food.id}>
            <Link
              href={`/foods/${food.id}`}
              aria-label={`${shortName(food)}: tried`}
              className="group flex min-h-11 flex-col items-center gap-1.5 rounded-2xl py-1 no-underline"
            >
              <Plate size={54} tone={CATEGORY_TONE[food.category]} className="transition-transform duration-150 ease-out group-hover:-translate-y-0.5 group-active:scale-95">
                <FoodArt id={food.id} size={40} />
              </Plate>
              <span className="line-clamp-1 max-w-full px-0.5 text-center text-[11px] font-bold leading-tight text-cocoa">
                {shortName(food)}
              </span>
            </Link>
          </li>
        ))}
        {outlines.map((food) => (
          <li key={food.id}>
            <Link
              href={`/foods/${food.id}`}
              aria-label={`${shortName(food)}: not tried yet`}
              className="group flex min-h-11 flex-col items-center gap-1.5 rounded-2xl py-1 no-underline"
            >
              <Plate size={54} empty>
                <FoodArt id={food.id} size={36} className="opacity-25 grayscale transition-opacity duration-150 group-hover:opacity-60" />
              </Plate>
              <span className="line-clamp-1 max-w-full px-0.5 text-center text-[11px] font-semibold leading-tight text-cocoa-faint">
                {shortName(food)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
