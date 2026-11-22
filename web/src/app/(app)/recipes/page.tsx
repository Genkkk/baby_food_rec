"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths, STAGES } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, TEXTURE_LABELS, type Recipe, type StageId } from "@/lib/domain/types";

const TAG_FILTERS = [
  { id: "iron-rich", label: "Iron-rich" },
  { id: "allergen-first", label: "Allergen spotlight" },
  { id: "no-cook", label: "No cook" },
  { id: "5-minute", label: "5-minute" },
  { id: "batch-cook", label: "Batch" },
  { id: "freezer-friendly", label: "Freezer" },
  { id: "budget", label: "Budget" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "blw", label: "BLW" },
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
        if (stage && recipe.stage !== stage) return false;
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="hud text-text-low">Library · {RECIPES.length} recipes · all screened</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
            The index.
          </h1>
        </div>
        <p className="max-w-xs text-xs leading-relaxed text-text-low">
          Every row carries a live verdict for{" "}
          {state.profile ? state.profile.name + "'s exact age" : "your baby once set up"}.
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-low" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search recipes or foods — try “lentil”, “salmon”, “no cook”…"
          className="w-full rounded-xl border border-line bg-ink-1 py-3.5 pl-11 pr-4 text-sm font-medium text-text-hi placeholder:text-text-low/60 focus:border-lime/50 outline-none transition-colors"
          aria-label="Search recipes"
        />
      </div>

      {/* Filter rail */}
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterPill active={stage === null} onClick={() => setStage(null)}>All stages</FilterPill>
        {STAGES.map((s) => (
          <FilterPill key={s.id} active={stage === s.id} onClick={() => setStage(s.id)}>
            {s.minAgeMonths}+ mo
          </FilterPill>
        ))}
        <span className="mx-1.5 hidden h-4 w-px bg-line sm:block" />
        {TAG_FILTERS.map((t) => (
          <FilterPill key={t.id} active={tag === t.id} onClick={() => setTag(tag === t.id ? null : t.id)}>
            {t.label}
          </FilterPill>
        ))}
      </div>

      {state.profile && (
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-text-mid">
          <input
            type="checkbox"
            checked={onlySafe}
            onChange={(e) => setOnlySafe(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-lime)]"
          />
          Hide recipes blocked for {state.profile.name}
        </label>
      )}

      {/* Index table */}
      <div className="overflow-hidden rounded-2xl border border-line">
        <div className="hidden grid-cols-[92px_1fr_130px_110px_90px] gap-4 border-b border-line bg-white/[0.02] px-5 py-3 md:grid">
          <span className="hud text-text-low">Age</span>
          <span className="hud text-text-low">Dish</span>
          <span className="hud text-text-low">Texture</span>
          <span className="hud text-text-low">Iron</span>
          <span className="hud text-text-low text-right">Verdict</span>
        </div>
        {rows.map(({ recipe, verdict }, i) => (
          <RecipeRow
            key={recipe.id}
            recipe={recipe}
            verdict={verdict}
            blocked={verdict?.blocked ?? false}
            zebra={i % 2 === 0}
            saved={state.savedRecipeIds.includes(recipe.id)}
            onSave={() => toggleSavedRecipe(recipe.id)}
            hydrated={hydrated}
            foods={foods}
          />
        ))}
      </div>
      {rows.length === 0 && (
        <p className="panel rounded-2xl px-6 py-12 text-center text-sm text-text-low">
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
        "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all " +
        (active
          ? "border-lime/60 bg-lime/10 text-lime"
          : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong hover:text-text-hi")
      }
    >
      {children}
    </button>
  );
}

function RecipeRow({
  recipe,
  verdict,
  blocked,
  zebra,
  saved,
  onSave,
  hydrated,
  foods,
}: {
  recipe: Recipe;
  verdict: { warnings: string[] } | null;
  blocked: boolean;
  zebra: boolean;
  saved: boolean;
  onSave: () => void;
  hydrated: boolean;
  foods: Map<string, { allergenGroup: string | null; name: string }>;
}) {
  const allergens = [...new Set(recipe.ingredients.map((i) => foods.get(i.foodId)?.allergenGroup).filter(Boolean))];
  const iron = recipe.nutritionPerServing.ironMg ?? 0;

  return (
    <div
      className={
        "group grid grid-cols-[64px_1fr_auto] items-center gap-4 px-5 py-4 transition-colors md:grid-cols-[92px_1fr_130px_110px_90px] " +
        (zebra ? "bg-white/[0.015]" : "") +
        (blocked ? " opacity-45" : " hover:bg-lime/[0.04]")
      }
    >
      {/* Age */}
      <span className="font-mono text-[11px] font-medium text-text-mid">
        {String(recipe.minAgeMonths).padStart(2, "0")}–{String(recipe.maxAgeMonths).padStart(2, "0")}
      </span>

      {/* Dish */}
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <Link
            href={"/recipes/" + recipe.id}
            className="truncate font-display text-lg text-text-hi group-hover:text-lime transition-colors"
          >
            {recipe.name}
          </Link>
          {hydrated && (
            <button
              type="button"
              onClick={onSave}
              aria-label={saved ? "Unsave recipe" : "Save recipe"}
              className={
                "shrink-0 font-mono text-sm transition-all hover:scale-125 " +
                (saved ? "text-apricot" : "text-text-low/40")
              }
            >
              {saved ? "♥" : "♡"}
            </button>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {recipe.cookMin === 0 && (
            <span className="hud rounded border border-line px-1.5 py-0.5 text-text-low">NO COOK</span>
          )}
          {allergens.slice(0, 3).map((g) => (
            <span key={g} className="hud rounded border border-berry/30 bg-berry/10 px-1.5 py-0.5 text-berry">
              {ALLERGEN_LABELS[g as keyof typeof ALLERGEN_LABELS].toUpperCase()}
            </span>
          ))}
          {recipe.approach.includes("blw") && (
            <span className="hud rounded border border-line px-1.5 py-0.5 text-text-mid">BLW</span>
          )}
        </div>
        {verdict && verdict.warnings.length > 0 && !blocked && (
          <p className="mt-1.5 hidden text-[11px] text-apricot/80 md:block">{verdict.warnings[0]}</p>
        )}
      </div>

      {/* Texture */}
      <span className="hidden text-xs text-text-mid md:block">{TEXTURE_LABELS[recipe.texture]}</span>

      {/* Iron */}
      <span className="hidden md:block">
        {iron >= 1.5 ? (
          <span className="font-mono text-xs font-semibold text-lime">{iron.toFixed(1)} MG</span>
        ) : (
          <span className="font-mono text-xs text-text-low">—</span>
        )}
      </span>

      {/* Verdict */}
      <span className="justify-self-end">
        {blocked ? (
          <span className="hud rounded-md border border-berry/40 bg-berry/10 px-2 py-1 text-berry">BLOCKED</span>
        ) : (
          <span className="hud rounded-md border border-mint/40 bg-mint/10 px-2 py-1 text-mint">SAFE</span>
        )}
      </span>
    </div>
  );
}
