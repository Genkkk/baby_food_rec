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
import { EmptyState, Row, SectionTitle, TextInput } from "@/components/ui";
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

export function Library() {
  const { state } = useApp();
  const profile = state.profile;
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS);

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

  const chip = (patch: Partial<LibraryFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const clearAll = () => setFilters(DEFAULT_LIBRARY_FILTERS);

  return (
    <section aria-label="Recipe library">
      <SectionTitle action={<span className="text-[13px] font-bold text-cocoa-faint">{recipes.length} recipes</span>}>
        Library
      </SectionTitle>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-faint"
          aria-hidden
        />
        <TextInput
          aria-label="Search recipes"
          placeholder="Search recipes or ingredients…"
          className="pl-10"
          value={filters.query}
          onChange={(e) => chip({ query: e.target.value })}
        />
      </div>

      <div className="mt-3 space-y-2">
        <Row gap="gap-1.5">
          {STAGES.map((s) => (
            <FilterChip
              key={s.value}
              active={filters.stage === s.value}
              onClick={() => chip({ stage: filters.stage === s.value ? "all" : s.value })}
            >
              {s.label}
            </FilterChip>
          ))}
        </Row>
        <Row gap="gap-1.5">
          {SLOTS.map((s) => (
            <FilterChip
              key={s.value}
              active={filters.slot === s.value}
              onClick={() => chip({ slot: filters.slot === s.value ? "any" : s.value })}
            >
              {s.label}
            </FilterChip>
          ))}
        </Row>
        <Row gap="gap-1.5">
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
        </Row>
      </div>

      {recipes.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {recipes.map((r) => (
            <RecipeCard key={r.id} recipe={r} verdict={verdictFor ? verdictFor(r) : null} />
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState
            art={<Search className="h-10 w-10" aria-hidden />}
            title="Nothing matches yet"
            body={
              <>
                No recipes fit everything you&rsquo;ve picked. Loosen a filter or two — or clear the
                search — and the shelf fills back up.
              </>
            }
            action={
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex h-11 items-center justify-center rounded-full border-2 border-line-strong bg-paper px-4 font-display text-[15px] font-bold text-cocoa shadow-pop transition-all hover:border-peach active:translate-y-[3px] active:shadow-none"
              >
                Clear filters
              </button>
            }
          />
        </div>
      )}
    </section>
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
        "min-h-9 rounded-full border-2 px-3 text-[13px] font-bold leading-none transition-colors " +
        (active
          ? "border-peach bg-peach text-white shadow-pop"
          : "border-line bg-paper text-cocoa-soft hover:border-line-strong hover:text-cocoa")
      }
    >
      {children}
    </button>
  );
}
