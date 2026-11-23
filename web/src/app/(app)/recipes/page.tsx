"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths, STAGES } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { Button } from "@/components/ui";
import { ALLERGEN_LABELS, TEXTURE_LABELS, type Recipe } from "@/lib/domain/types";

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
  const [stage, setStage] = useState<number | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [texture, setTexture] = useState<string | null>(null);
  const [maxMin, setMaxMin] = useState<number | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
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
        if (stage !== null && recipe.stage !== stage) return false;
        if (tag && !recipe.tags.includes(tag)) return false;
        if (texture && recipe.texture !== texture) return false;
        if (maxMin !== null && recipe.prepMin + recipe.cookMin > maxMin) return false;
        if (savedOnly && !state.savedRecipeIds.includes(recipe.id)) return false;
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
  }, [q, stage, tag, texture, maxMin, savedOnly, onlySafe, foods, state.profile, state.exposures, ageMonths, state.savedRecipeIds]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label text-peach-deep">Recipe library</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Little meals, big love
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {RECIPES.length} recipes · every one screened for{" "}
            {state.profile ? state.profile.name + "'s exact age" : "your baby once you set up"}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search recipes or foods — try “lentil”, “salmon”, “no cook”…"
            className="field pl-11 font-semibold"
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
          <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
          {TAG_FILTERS.map((t) => (
            <FilterPill key={t.id} active={tag === t.id} onClick={() => setTag(tag === t.id ? null : t.id)}>
              {t.label}
            </FilterPill>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
          {(["puree", "mash", "soft_pieces", "chunks", "finger_food"] as const).map((tx) => (
            <FilterPill key={tx} active={texture === tx} onClick={() => setTexture(texture === tx ? null : tx)}>
              {TEXTURE_LABELS[tx]}
            </FilterPill>
          ))}
          <FilterPill active={maxMin === 15} onClick={() => setMaxMin(maxMin === 15 ? null : 15)}>≤ 15 min</FilterPill>
          <FilterPill active={maxMin === 30} onClick={() => setMaxMin(maxMin === 30 ? null : 30)}>≤ 30 min</FilterPill>
          {hydrated && state.savedRecipeIds.length > 0 && (
            <FilterPill active={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>♥ Saved ({state.savedRecipeIds.length})</FilterPill>
          )}
        </div>
        {state.profile && (
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-2 text-xs font-bold text-ink-soft">
            <input
              type="checkbox"
              checked={onlySafe}
              onChange={(e) => setOnlySafe(e.target.checked)}
              className="h-5 w-5 accent-[var(--color-sage-deep)]"
            />
            Hide recipes not yet right for {state.profile.name}
          </label>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ recipe, verdict }) => (
          <RecipeTile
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
        <div className="card px-6 py-12 text-center">
          <p className="font-display text-xl font-bold text-ink">Nothing matches all of that</p>
          <p className="mt-1.5 text-sm text-ink-soft">Too many filters at once — here&apos;s the fastest fix:</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {texture && <Button variant="secondary" size="sm" onClick={() => setTexture(null)}>Drop “{TEXTURE_LABELS[texture as keyof typeof TEXTURE_LABELS]}”</Button>}
            {maxMin !== null && <Button variant="secondary" size="sm" onClick={() => setMaxMin(null)}>Drop “≤ {maxMin} min”</Button>}
            {tag && <Button variant="secondary" size="sm" onClick={() => setTag(null)}>Drop “{TAG_FILTERS.find((t) => t.id === tag)?.label}”</Button>}
            {stage !== null && <Button variant="secondary" size="sm" onClick={() => setStage(null)}>Drop stage</Button>}
            {onlySafe && <Button variant="secondary" size="sm" onClick={() => setOnlySafe(false)}>Show blocked too</Button>}
          </div>
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setQ(""); setStage(null); setTag(null); setTexture(null); setMaxMin(null); setSavedOnly(false); setOnlySafe(false); }}>
            Clear everything
          </Button>
        </div>
      )}
    </div>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        "rounded-full border-2 px-4 py-2.5 text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
        (active ? "border-sage-deep bg-sage-deep text-white" : "border-line bg-card text-ink-soft hover:border-line-strong")
      }
    >
      {children}
    </button>
  );
}

function RecipeTile({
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
  const allergens = [...new Set(recipe.ingredients.map((i) => foods.get(i.foodId)?.allergenGroup).filter(Boolean))];
  const iron = recipe.nutritionPerServing.ironMg ?? 0;
  const emoji = recipe.mealSlots.includes("breakfast") ? "🌅" : recipe.mealSlots.includes("snack") ? "🫧" : recipe.tags.includes("omega-3") ? "🐟" : recipe.tags.includes("vegetarian") ? "🌿" : "🥣";

  return (
    <div className={"card-lift card relative flex flex-col p-5 " + (blocked ? "opacity-60 saturate-50" : "")}>
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-bg-warm px-3 py-1 text-xs font-bold text-ink-soft">
          {recipe.minAgeMonths}–{recipe.maxAgeMonths} mo
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-xl" aria-hidden>{emoji}</span>
          {hydrated && (
            <button
              type="button"
              onClick={onSave}
              aria-label={saved ? "Unsave recipe" : "Save recipe"}
              className={"flex h-9 w-9 items-center justify-center rounded-full text-xl transition-[transform,color] hover:scale-125 hover:bg-bg-warm " + (saved ? "text-rose" : "text-ink-faint/60")}
            >
              {saved ? "♥" : "♡"}
            </button>
          )}
        </div>
      </div>
      <Link href={"/recipes/" + recipe.id} className="mt-2 block">
        <h2 className="flex min-h-9 items-center font-display text-lg font-bold leading-snug text-ink hover:text-peach-deep transition-colors">
          {recipe.name}
        </h2>
      </Link>
      <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-bold">
        <span className="inline-flex items-center gap-1 rounded-full bg-bg-warm px-2 py-0.5 text-ink-soft">
          {recipe.cookMin === 0 ? "no cook" : recipe.prepMin + recipe.cookMin + " min"}
        </span>
        <span className="rounded-full bg-sage-soft px-2 py-0.5 text-sage-deep">
          {TEXTURE_LABELS[recipe.texture]}
        </span>
        {iron >= 1.5 && (
          <span className="rounded-full bg-peach-soft px-2 py-0.5 text-peach-deep">🔥 iron</span>
        )}
        {allergens.slice(0, 2).map((g) => (
          <span key={g} className="rounded-full bg-rose-soft px-2 py-0.5 text-rose">
            {ALLERGEN_LABELS[g as keyof typeof ALLERGEN_LABELS]}
          </span>
        ))}
      </div>

      {blocked ? (
        <p className="mt-3 rounded-xl bg-rose-soft px-3 py-2 text-xs font-semibold leading-relaxed text-rose">
          Not for your baby yet — open to see why.
        </p>
      ) : (
        verdict && verdict.warnings.length > 0 && (
          <p className="mt-3 rounded-xl bg-honey-soft/70 px-3 py-2 text-xs font-semibold leading-relaxed text-honey-deep">
            {verdict.warnings[0]}
          </p>
        )
      )}
    </div>
  );
}
