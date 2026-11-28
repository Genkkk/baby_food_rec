"use client";

/**
 * Library — the filterable recipe grid (brief §4.5).
 *
 * Chips filter stage, slot and traits; the profile's feeding approach and
 * diet style are always applied underneath (the same gates the planner
 * uses), and search matches recipe or ingredient names. An impossible
 * combination teaches its way out (FR-08 AC5): loosen filters, never a
 * dead end.
 */

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";
import { MealSlotIcon } from "@/components/food-art/meal-slot-icon";
import { useApp } from "@/lib/app-state";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import type { MealSlot, Recipe, SafetyVerdict, StageId } from "@/lib/domain/types";
import {
  DEFAULT_LIBRARY_FILTERS,
  FOOD_INDEX,
  allRecipes,
  filterRecipes,
  type LibraryFilters,
} from "./lookup-engine";
import { RecipeCard } from "./recipe-card";

const STAGES: { value: StageId | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: 1, label: "Stage 1" },
  { value: 2, label: "Stage 2" },
  { value: 3, label: "Stage 3" },
  { value: 4, label: "Stage 4" },
];

const SLOTS: { value: MealSlot | "any"; label: string }[] = [
  { value: "any", label: "Any meal" },
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "snack", label: "Snack" },
  { value: "dinner", label: "Dinner" },
];

/** First page of tiles; "Show more" adds a page at a time. */
const PAGE = 12;

const SLOT_TILE: Record<MealSlot, string> = {
  breakfast: "bg-butter-soft text-butter-deep",
  lunch: "bg-peach-soft text-peach-deep",
  snack: "bg-mint-soft text-mint-deep",
  dinner: "bg-plum-soft text-plum",
};

export function Library() {
  const { state } = useApp();
  const profile = state.profile;
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS);
  const [limit, setLimit] = useState(PAGE);

  const recipes = useMemo(
    () => filterRecipes(allRecipes(), filters, FOOD_INDEX, profile),
    [filters, profile],
  );

  /** One verdict fn per (profile, exposures) — the engine speaks per card. */
  const verdictFor = useMemo(() => {
    if (!profile) return null;
    const ctx = {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    };
    return (recipe: Recipe): SafetyVerdict => checkRecipe(recipe, FOOD_INDEX, ctx);
  }, [profile, state.exposures]);

  const chip = (patch: Partial<LibraryFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
  };
  const clearAll = () => {
    setFilters(DEFAULT_LIBRARY_FILTERS);
    setLimit(PAGE);
  };
  const filtered =
    filters.query.trim() !== "" ||
    filters.stage !== DEFAULT_LIBRARY_FILTERS.stage ||
    filters.slot !== DEFAULT_LIBRARY_FILTERS.slot ||
    filters.quick ||
    filters.iron ||
    filters.freezer ||
    filters.vegetarian;
  const shown = recipes.slice(0, limit);
  const rest = recipes.length - shown.length;

  return (
    <section aria-label="Recipe library" className="mt-2">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="kicker text-cocoa-faint">The shelf</p>
          <h2 className="font-display text-[28px] font-extrabold leading-none text-cocoa">Library</h2>
        </div>
        <p className="nums pb-0.5 text-[13px] font-bold text-cocoa-soft">{recipes.length} recipes</p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-cocoa-faint"
          aria-hidden
        />
        <input
          type="search"
          aria-label="Search recipes"
          placeholder="Search recipes or ingredients…"
          className="h-14 w-full rounded-full bg-paper pl-12 pr-5 text-[16px] font-medium text-cocoa shadow-card placeholder:text-cocoa-faint focus:outline-none focus:ring-2 focus:ring-peach"
          value={filters.query}
          onChange={(e) => chip({ query: e.target.value })}
        />
      </div>

      {/* Rail 1: the four meals as placemat tiles */}
      <Rail label="Meal">
        {SLOTS.map((s) => {
          const active = filters.slot === s.value;
          const tint = s.value === "any" ? "bg-paper text-cocoa ring-1 ring-line" : SLOT_TILE[s.value];
          return (
            <button
              key={s.value}
              type="button"
              aria-pressed={active}
              onClick={() => chip({ slot: active ? "any" : s.value })}
              className={
                "relative flex h-[60px] min-w-[104px] shrink-0 snap-start items-center gap-2.5 rounded-[20px] pl-2.5 pr-4 text-[14px] font-bold transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] " +
                (active ? "bg-ink text-cream" : tint)
              }
            >
              {s.value === "any" ? (
                <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-cream-deep">
                  <span className="grid grid-cols-2 gap-[3px]">
                    <span className="h-2 w-2 rounded-full bg-butter" />
                    <span className="h-2 w-2 rounded-full bg-peach" />
                    <span className="h-2 w-2 rounded-full bg-mint" />
                    <span className="h-2 w-2 rounded-full bg-plum" />
                  </span>
                </span>
              ) : (
                <span aria-hidden className={"grid h-10 w-10 place-items-center rounded-full " + (active ? "bg-ink-2" : "bg-paper/70")}>
                  <MealSlotIcon slot={s.value} size={26} />
                </span>
              )}
              {s.label}
            </button>
          );
        })}
      </Rail>

      {/* Rail 2: stage, then traits */}
      <Rail label="Stage and traits">
        {STAGES.map((s) => (
          <FilterChip
            key={s.value}
            active={filters.stage === s.value}
            onClick={() => chip({ stage: filters.stage === s.value ? "all" : s.value })}
          >
            {s.label}
          </FilterChip>
        ))}
        <span aria-hidden className="mx-1 h-6 w-px shrink-0 self-center bg-line-strong" />
        <FilterChip active={filters.quick} onClick={() => chip({ quick: !filters.quick })}>
          ≤ 15 min
        </FilterChip>
        <FilterChip active={filters.iron} onClick={() => chip({ iron: !filters.iron })}>
          Iron-rich
        </FilterChip>
        <FilterChip active={filters.freezer} onClick={() => chip({ freezer: !filters.freezer })}>
          Freezer-friendly
        </FilterChip>
        <FilterChip active={filters.vegetarian} onClick={() => chip({ vegetarian: !filters.vegetarian })}>
          Vegetarian
        </FilterChip>
      </Rail>

      {recipes.length > 0 ? (
        <>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Recipes">
            {shown.map((r, i) => {
              const feature = !filtered && i === 0;
              return (
                <li key={r.id} className={feature ? "col-span-2 sm:col-span-3" : undefined}>
                  <RecipeCard recipe={r} verdict={verdictFor ? verdictFor(r) : null} feature={feature} />
                </li>
              );
            })}
          </ul>
          {rest > 0 ? (
            <div className="mt-5 flex flex-col items-center gap-2">
              <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
                Show {Math.min(PAGE, rest)} more
              </Button>
              <p className="nums text-[12px] font-semibold text-cocoa-faint">
                Showing {shown.length} of {recipes.length}
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <div className="mt-5">
          <EmptyState
            art={<Search className="h-10 w-10" aria-hidden />}
            title="Nothing matches yet"
            body={
              <>
                No recipes fit everything you&rsquo;ve picked. Loosen a filter or two, or clear the
                search, and the shelf fills back up.
              </>
            }
            action={
              <Button variant="ink" onClick={clearAll}>
                Clear filters
              </Button>
            }
          />
        </div>
      )}
    </section>
  );
}

function Rail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      data-scroll-x
      className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={
        "min-h-11 shrink-0 snap-start whitespace-nowrap rounded-full px-4 text-[14px] font-bold leading-none transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] " +
        (active ? "bg-ink text-cream" : "bg-paper text-cocoa-soft ring-1 ring-line hover:text-cocoa hover:ring-line-strong")
      }
    >
      {children}
    </button>
  );
}
