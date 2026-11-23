"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, Heart } from "lucide-react";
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
  { id: "5-minute", label: "5 minutes" },
  { id: "batch-cook", label: "Batch" },
  { id: "freezer-friendly", label: "Freezer" },
  { id: "budget", label: "Budget" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "blw", label: "Baby-led" },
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
          ? checkRecipe(r, foods, { ageMonths, profile: { allergenAvoid: state.profile!.allergenAvoid }, exposures: state.exposures })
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
          const hay = (recipe.name + " " + recipe.tags.join(" ") + " " + recipe.ingredients.map((i) => foods.get(i.foodId)?.name ?? "").join(" ")).toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .filter(({ verdict }) => !onlySafe || verdict == null || !verdict.blocked)
      .sort((a, b) => a.recipe.stage - b.recipe.stage || a.recipe.name.localeCompare(b.recipe.name));
  }, [q, stage, tag, texture, maxMin, savedOnly, onlySafe, foods, state.profile, state.exposures, ageMonths, state.savedRecipeIds]);

  const activeFilters = [
    stage !== null && "stage",
    tag && TAG_FILTERS.find((t) => t.id === tag)?.label,
    texture && TEXTURE_LABELS[texture as keyof typeof TEXTURE_LABELS],
    maxMin !== null && "under " + maxMin + " min",
    savedOnly && "saved",
    onlySafe && "hide blocked",
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Recipes</h1>
          <p className="nums mt-1 text-sm text-ink-soft">
            {rows.length} of {RECIPES.length}{state.profile ? ", screened for " + state.profile.name + " at " + ageMonths + " months" : ""}
          </p>
        </div>
      </header>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or ingredient, like lentil, salmon, no cook" className="field pl-10" aria-label="Search recipes" autoComplete="off" />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Pill active={stage === null} onClick={() => setStage(null)}>All stages</Pill>
        {STAGES.map((s) => <Pill key={s.id} active={stage === s.id} onClick={() => setStage(s.id)}>{s.minAgeMonths}+ mo</Pill>)}
        <span className="mx-1 hidden h-4 w-px bg-line sm:block" />
        {TAG_FILTERS.map((t) => <Pill key={t.id} active={tag === t.id} onClick={() => setTag(tag === t.id ? null : t.id)}>{t.label}</Pill>)}
        <span className="mx-1 hidden h-4 w-px bg-line sm:block" />
        {(["puree", "mash", "soft_pieces", "chunks", "finger_food"] as const).map((tx) => <Pill key={tx} active={texture === tx} onClick={() => setTexture(texture === tx ? null : tx)}>{TEXTURE_LABELS[tx]}</Pill>)}
        <Pill active={maxMin === 15} onClick={() => setMaxMin(maxMin === 15 ? null : 15)}>15 min</Pill>
        <Pill active={maxMin === 30} onClick={() => setMaxMin(maxMin === 30 ? null : 30)}>30 min</Pill>
        {hydrated && state.savedRecipeIds.length > 0 && (
          <Pill active={savedOnly} onClick={() => setSavedOnly(!savedOnly)}><Heart className="h-3 w-3" aria-hidden />Saved ({state.savedRecipeIds.length})</Pill>
        )}
      </div>

      {state.profile && (
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-[13px] text-ink-soft">
          <input type="checkbox" checked={onlySafe} onChange={(e) => setOnlySafe(e.target.checked)} className="h-4 w-4 accent-[var(--color-clay)]" />
          Hide recipes not yet right for {state.profile.name}
        </label>
      )}

      {rows.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold text-ink">Nothing matches all of that</p>
          <p className="mt-1 text-sm text-ink-soft">Drop a filter or two.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {activeFilters.map((f) => (
              <Button key={f} variant="secondary" size="sm" onClick={() => { if (f === "stage") setStage(null); else if (f.startsWith("under")) setMaxMin(null); else if (f === "saved") setSavedOnly(false); else if (f === "hide blocked") setOnlySafe(false); else if (TEXTURE_LABELS[f as keyof typeof TEXTURE_LABELS]) setTexture(null); else setTag(null); }}>
                Remove {f}
              </Button>
            ))}
            <Button variant="ghost" size="sm" onClick={() => { setQ(""); setStage(null); setTag(null); setTexture(null); setMaxMin(null); setSavedOnly(false); setOnlySafe(false); }}>Clear all</Button>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card">
          {rows.map(({ recipe, verdict }) => {
            const blocked = verdict?.blocked ?? false;
            const allergens = [...new Set(recipe.ingredients.map((i) => foods.get(i.foodId)?.allergenGroup).filter(Boolean))];
            const iron = recipe.nutritionPerServing.ironMg ?? 0;
            const saved = state.savedRecipeIds.includes(recipe.id);
            return (
              <li key={recipe.id} className={"flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-card-soft " + (blocked ? "opacity-60" : "")}>
                <span className="nums mt-0.5 w-12 shrink-0 text-xs text-ink-faint">{recipe.minAgeMonths} to {recipe.maxAgeMonths}</span>
                <div className="min-w-0 flex-1">
                  <Link href={"/recipes/" + recipe.id} className="flex min-h-9 items-center font-semibold text-ink underline-offset-2 hover:underline">{recipe.name}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                    <span className="nums">{recipe.cookMin === 0 ? "no cook" : recipe.prepMin + recipe.cookMin + " min"}</span>
                    <span>{TEXTURE_LABELS[recipe.texture]}</span>
                    {iron >= 1.5 && <span className="nums text-amber-deep">{iron.toFixed(1)} mg iron</span>}
                    {allergens.slice(0, 2).map((g) => <span key={g} className="rounded-full bg-berry-soft px-2 py-0.5 text-[11px] font-medium text-berry">{ALLERGEN_LABELS[g as keyof typeof ALLERGEN_LABELS]}</span>)}
                  </div>
                  {verdict && verdict.warnings.length > 0 && !blocked && <p className="mt-1 text-[12px] text-amber-deep">{verdict.warnings[0]}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {hydrated && (
                    <button type="button" onClick={() => toggleSavedRecipe(recipe.id)} aria-label={saved ? "Unsave recipe" : "Save recipe"} aria-pressed={saved} className={"flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-bg-subtle " + (saved ? "text-berry" : "text-ink-faint")}>
                      <Heart className={"h-4 w-4 " + (saved ? "fill-current" : "")} aria-hidden />
                    </button>
                  )}
                  {blocked
                    ? <span className="rounded-full bg-berry-soft px-2 py-0.5 text-[11px] font-medium text-berry">Not yet</span>
                    : <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[11px] font-medium text-sage-deep">Safe</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={"h-9 rounded-full border px-3.5 text-xs font-medium transition-colors " + (active ? "border-clay bg-clay text-white" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft")}>
      {children}
    </button>
  );
}
