"use client";

/**
 * Library: the filterable recipe grid (brief §4.5, v5 spec §5 Foods).
 *
 * Chips filter meal, stage and traits; the profile's feeding approach and
 * diet style are always applied underneath (the same gates the planner
 * uses), and search matches recipe or ingredient names. An impossible
 * combination teaches its way out (FR-08 AC5): loosen filters, never a
 * dead end.
 */

import { HeartIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo, useState, type ReactNode } from "react";
import { Button, Chip, EmptyState, SearchField, Section, SectionHeader } from "@/components/ds";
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
import { CHIP_RAIL } from "./display";
import { RecipeCard } from "./recipe-card";

const STAGES: { value: StageId; label: string }[] = [
  // Plain names, not stage numbers (no jargon in chrome).
  { value: 1, label: "First tastes" },
  { value: 2, label: "New textures" },
  { value: 3, label: "Self-feeding" },
  { value: 4, label: "Toddler table" },
];

const SLOTS: { value: MealSlot; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "snack", label: "Snack" },
  { value: "dinner", label: "Dinner" },
];

/** First page of tiles; "Show more" adds a page at a time. */
const PAGE = 12;

export function Library() {
  const { state } = useApp();
  const profile = state.profile;
  const saved = state.savedRecipeIds;
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_LIBRARY_FILTERS);
  const [savedOnly, setSavedOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const recipes = useMemo(() => {
    const list = filterRecipes(allRecipes(), filters, FOOD_INDEX, profile);
    return savedOnly ? list.filter((r) => saved.includes(r.id)) : list;
  }, [filters, profile, savedOnly, saved]);

  /** One verdict fn per (profile, exposures): the engine speaks per card. */
  const verdictFor = useMemo(() => {
    if (!profile) return null;
    const ctx = {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    };
    return (recipe: Recipe): SafetyVerdict => checkRecipe(recipe, FOOD_INDEX, ctx);
  }, [profile, state.exposures]);

  const set = (patch: Partial<LibraryFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
  };
  const clearAll = () => {
    setFilters(DEFAULT_LIBRARY_FILTERS);
    setSavedOnly(false);
    setLimit(PAGE);
  };
  const shown = recipes.slice(0, limit);
  const rest = recipes.length - shown.length;
  const babyName = profile?.name?.trim();

  return (
    <Section aria-labelledby="library-title">
      <SectionHeader
        id="library-title"
        title="Recipes"
        description={
          recipes.length === 1
            ? "1 recipe" + (babyName ? " for " + babyName : "")
            : recipes.length + " recipes" + (babyName ? " for " + babyName : "")
        }
      />

      <div className="md:max-w-[calc(50%-12px)]">
        <SearchField
          label="Search recipes"
          icon={<MagnifyingGlassIcon size={20} aria-hidden />}
          placeholder="Recipe or ingredient"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
        />
      </div>

      <ChipRow label="Meal">
        {SLOTS.map((s) => (
          <Chip key={s.value} selected={filters.slot === s.value} onClick={() => set({ slot: filters.slot === s.value ? "any" : s.value })}>
            {s.label}
          </Chip>
        ))}
        {saved.length > 0 ? (
          <Chip
            selected={savedOnly}
            onClick={() => {
              setSavedOnly((v) => !v);
              setLimit(PAGE);
            }}
            icon={<HeartIcon size={14} weight={savedOnly ? "fill" : "regular"} aria-hidden />}
          >
            Favorites
          </Chip>
        ) : null}
      </ChipRow>

      <ChipRow label="Stage and traits">
        {STAGES.filter((st) => allRecipes().some((r) => r.stage === st.value)).map((s) => (
          <Chip key={s.value} selected={filters.stage === s.value} onClick={() => set({ stage: filters.stage === s.value ? "all" : s.value })}>
            {s.label}
          </Chip>
        ))}
        <span aria-hidden className="mx-1 h-6 w-px shrink-0 self-center bg-hairline-strong" />
        <Chip selected={filters.quick} onClick={() => set({ quick: !filters.quick })}>
          15 min or less
        </Chip>
        <Chip selected={filters.iron} onClick={() => set({ iron: !filters.iron })}>
          Iron-rich
        </Chip>
        <Chip selected={filters.freezer} onClick={() => set({ freezer: !filters.freezer })}>
          Freezer-friendly
        </Chip>
        <Chip selected={filters.vegetarian} onClick={() => set({ vegetarian: !filters.vegetarian })}>
          Vegetarian
        </Chip>
      </ChipRow>

      {recipes.length > 0 ? (
        <>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Recipes">
            {shown.map((r) => (
              <li key={r.id}>
                <RecipeCard recipe={r} verdict={verdictFor ? verdictFor(r) : null} />
              </li>
            ))}
          </ul>
          {rest > 0 ? (
            <div className="mt-6 flex flex-col items-center gap-2">
              <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
                Show {Math.min(PAGE, rest)} more
              </Button>
              <p className="t-caption tabular text-fg-subtle">
                Showing {shown.length} of {recipes.length}
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          art={
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sunken text-fg-subtle">
              <MagnifyingGlassIcon size={28} aria-hidden />
            </span>
          }
          title="Nothing matches yet"
          body="No recipes fit everything you picked. Loosen a filter or two, or clear the search, and the shelf fills back up."
          action={
            <Button variant="secondary" onClick={clearAll}>
              Clear filters
            </Button>
          }
        />
      )}
    </Section>
  );
}

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} data-scroll-x className={"mt-3 " + CHIP_RAIL}>
      {children}
    </div>
  );
}
