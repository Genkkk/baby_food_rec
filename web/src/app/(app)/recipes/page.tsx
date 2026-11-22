"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card, Chip } from "@/components/ui";
import { RECIPES } from "@/data/recipes";
import { FOODS, foodIndex } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths, STAGES } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, TEXTURE_LABELS, type Recipe, type StageId } from "@/lib/domain/types";
import { Clock, Flame, Search, ShieldAlert, ShieldCheck } from "lucide-react";

const TAG_FILTERS = [
  { id: "iron-rich", label: "Iron-rich" },
  { id: "allergen-first", label: "Allergen spotlight" },
  { id: "no-cook", label: "No cook" },
  { id: "5-minute", label: "5-minute" },
  { id: "batch-cook", label: "Batch" },
  { id: "freezer-friendly", label: "Freezer-friendly" },
  { id: "budget", label: "Budget" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "blw", label: "BLW-friendly" },
] as const;

export default function RecipesPage() {
  const { state, hydrated, toggleSavedRecipe } = useApp();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<StageId | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [onlySafe, setOnlySafe] = useState(false);

  const foods = useMemo(() => foodIndex(), []);
  const ageMonths = state.profile ? ageInMonths(state.profile.birthDate) : null;

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return RECIPES.map((r) => {
      const verdict =
        state.profile && ageMonths !== null
          ? checkRecipe(r, foods, {
              ageMonths,
              profile: { allergenAvoid: state.profile!.allergenAvoid },
              exposures: state.exposures,
            })
          : null;
      return { recipe: r, verdict };
    })
      .filter(({ recipe }) => {
        if (stage && recipe.stage !== stage && !(recipe.stage < stage && recipe.maxAgeMonths >= STAGES[stage - 1].minAgeMonths)) return false;
        if (tag && !recipe.tags.includes(tag)) return false;
        if (query) {
          const hay = (
            recipe.name + " " + recipe.tags.join(" ") + " " +
            recipe.ingredients.map((i) => foods.get(i.foodId)?.name ?? "").join(" ")
          ).toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .filter(({ verdict }) => !onlySafe || verdict == null || !verdict.blocked)
      .sort((a, b) => a.recipe.stage - b.recipe.stage || a.recipe.name.localeCompare(b.recipe.name));
  }, [q, stage, tag, onlySafe, foods, state.profile, state.exposures, ageMonths]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Recipe library
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {RECIPES.length} recipes · every one screened against{" "}
            {state.profile ? state.profile.name + "'s exact age" : "your baby's age once you set it up"}
          </p>
        </div>
      </div>

      {/* Search + filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/60" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search recipes or foods — try “lentil”, “salmon”, “no cook”…"
            className="w-full rounded-full border-2 border-ink/15 bg-paper py-3 pl-11 pr-4 text-sm font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest outline-none"
            aria-label="Search recipes"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterPill active={stage === null} onClick={() => setStage(null)}>All stages</FilterPill>
          {STAGES.map((s) => (
            <FilterPill key={s.id} active={stage === s.id} onClick={() => setStage(s.id)}>
              {s.minAgeMonths}+ mo
            </FilterPill>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-ink/15 sm:block" />
          {TAG_FILTERS.map((t) => (
            <FilterPill key={t.id} active={tag === t.id} onClick={() => setTag(tag === t.id ? null : t.id)}>
              {t.label}
            </FilterPill>
          ))}
        </div>
        {state.profile && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-soft">
            <input
              type="checkbox"
              checked={onlySafe}
              onChange={(e) => setOnlySafe(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-forest)]"
            />
            Hide recipes blocked for {state.profile.name}
          </label>
        )}
      </div>

      {/* Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ recipe, verdict }) => (
          <RecipeCardTile
            key={recipe.id}
            recipe={recipe}
            verdict={verdict}
            blocked={verdict?.blocked ?? false}
            saved={state.savedRecipeIds.includes(recipe.id)}
            onSave={() => toggleSavedRecipe(recipe.id)}
            hydrated={hydrated}
          />
        ))}
      </div>
      {rows.length === 0 && (
        <p className="rounded-3xl border-2 border-dashed border-ink/20 px-6 py-12 text-center text-sm text-ink-soft">
          Nothing matches those filters — try clearing a few.
        </p>
      )}
    </div>
  );
}

function FilterPill({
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
      onClick={onClick}
      aria-pressed={active}
      className={
        "rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition-colors " +
        (active
          ? "border-forest bg-forest text-cream"
          : "border-ink/12 bg-paper text-ink-soft hover:border-ink/30")
      }
    >
      {children}
    </button>
  );
}

function RecipeCardTile({
  recipe,
  verdict,
  blocked,
  saved,
  onSave,
  hydrated,
}: {
  recipe: Recipe;
  verdict: { warnings: string[] } | null;
  blocked: boolean;
  saved: boolean;
  onSave: () => void;
  hydrated: boolean;
}) {
  const foods = foodIndex();
  const allergens = [
    ...new Set(
      recipe.ingredients
        .map((i) => foods.get(i.foodId)?.allergenGroup)
        .filter((g): g is NonNullable<typeof g> => g != null),
    ),
  ];
  return (
    <Card
      className={
        "relative flex flex-col " + (blocked ? "opacity-60 saturate-50" : "lift")
      }
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-cream-deep px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">
          {recipe.minAgeMonths}–{recipe.maxAgeMonths} mo
        </span>
        {hydrated && (
          <button
            type="button"
            onClick={onSave}
            aria-label={saved ? "Unsave recipe" : "Save recipe"}
            className={
              "text-lg transition-transform hover:scale-125 " +
              (saved ? "text-clay" : "text-ink/20")
            }
          >
            {saved ? "♥" : "♡"}
          </button>
        )}
      </div>
      <Link href={"/recipes/" + recipe.id} className="mt-2 block">
        <h2 className="font-display text-lg font-semibold leading-snug text-forest hover:underline decoration-clay decoration-2 underline-offset-4">
          {recipe.name}
        </h2>
      </Link>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold text-ink-soft">
        <span className="inline-flex items-center gap-1 rounded-full bg-cream-deep px-2 py-0.5">
          <Clock className="h-3 w-3" aria-hidden />
          {recipe.cookMin === 0 ? "no cook" : recipe.prepMin + recipe.cookMin + " min"}
        </span>
        <span className="rounded-full bg-cream-deep px-2 py-0.5">
          {TEXTURE_LABELS[recipe.texture]}
        </span>
        {(recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#fbe4da] px-2 py-0.5 text-clay-deep">
            <Flame className="h-3 w-3" aria-hidden /> iron
          </span>
        )}
        {allergens.map((g) => (
          <span key={g} className="rounded-full bg-berry-soft px-2 py-0.5 text-berry">
            {ALLERGEN_LABELS[g]}
          </span>
        ))}
      </div>

      {blocked ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-berry-soft/70 px-3 py-2 text-[11px] font-semibold leading-relaxed text-berry">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Not for your baby yet — open to see why.
        </p>
      ) : (
        verdict &&
        verdict.warnings.length > 0 && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-apricot-soft/70 px-3 py-2 text-[11px] font-semibold leading-relaxed text-[#7a5410]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {verdict.warnings[0]}
          </p>
        )
      )}
    </Card>
  );
}
