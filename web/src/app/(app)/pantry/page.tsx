"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, ShoppingBasket, Lock } from "lucide-react";
import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { Button } from "@/components/ui";
import { CATEGORY_LABELS, TEXTURE_LABELS, type FoodCategory } from "@/lib/domain/types";

const COMMON_PANTRY = FOODS.filter((f) =>
  ["sweet-potato", "banana", "avocado", "oatmeal-infant", "egg", "yogurt-whole", "broccoli", "carrot", "peanut-butter", "lentils", "apple", "spinach", "butternut-squash", "cheese-cheddar", "pasta-small", "tofu", "salmon", "chicken"].includes(f.id),
);

export default function PantryPage() {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const [q, setQ] = useState("");

  const foods = useMemo(() => foodIndex(), []);
  const profile = state.profile;
  const ageMonths = profile ? ageInMonths(profile.birthDate) : null;

  const matches = useMemo(() => {
    if (!profile || ageMonths === null) return [];
    const pantry = new Set(state.pantryFoodIds);
    return RECIPES.map((r) => {
      const verdict = checkRecipe(r, foods, {
        ageMonths,
        profile: { allergenAvoid: profile.allergenAvoid },
        exposures: state.exposures,
      });
      const have = r.ingredients.filter((i) => pantry.has(i.foodId)).length;
      return {
        recipe: r,
        blocked: verdict.blocked,
        coverage: have / r.ingredients.length,
        missing: r.ingredients.filter((i) => !pantry.has(i.foodId)).map((i) => foods.get(i.foodId)?.name ?? i.foodId),
      };
    })
      .filter((m) => !m.blocked)
      .sort((a, b) => b.coverage - a.coverage);
  }, [profile, ageMonths, state.pantryFoodIds, state.exposures, foods]);

  const selectable = useMemo(() => {
    const query = q.trim().toLowerCase();
    const pool = query
      ? FOODS.filter((f) => f.name.toLowerCase().includes(query))
      : COMMON_PANTRY;
    const byCat = new Map<FoodCategory, typeof FOODS>();
    for (const f of pool) {
      byCat.set(f.category, [...(byCat.get(f.category) ?? []), f]);
    }
    return [...byCat.entries()];
  }, [q]);

  if (!hydrated) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-lime" aria-label="Loading" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-20 text-center">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-lime/30 bg-lime/10">
          <ShoppingBasket className="h-8 w-8 text-lime" aria-hidden />
        </span>
        <h1 className="mt-7 font-display text-4xl tracking-tight text-text-hi">Pantry-first planning</h1>
        <p className="mt-4 text-sm text-text-mid">Set up your baby first, then tell us what&apos;s in the fridge.</p>
        <Link href="/onboarding" className="mt-8 inline-block"><Button size="lg">Start setup</Button></Link>
      </div>
    );
  }

  const pantryCount = state.pantryFoodIds.length;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="hud text-text-low">Inventory · feeds the planner</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
            The pantry <em className="text-lime">scan.</em>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="panel rounded-xl px-4 py-3 text-center">
            <p className="font-mono text-xl text-lime">{String(pantryCount).padStart(2, "0")}</p>
            <p className="hud mt-0.5 text-text-low">in stock</p>
          </div>
          {pantryCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => app.setPantry([])}>Clear</Button>
          )}
        </div>
      </header>

      {/* Picker */}
      <section className="panel-raised rounded-2xl p-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-low" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search all foods…"
            className="w-full rounded-xl border border-line bg-ink-1 py-3 pl-11 pr-4 text-sm font-medium text-text-hi placeholder:text-text-low/60 focus:border-lime/50 outline-none transition-colors"
            aria-label="Search foods"
          />
        </div>
        <div className="mt-6 space-y-5">
          {selectable.map(([cat, list]) => (
            <div key={cat}>
              <p className="hud mb-2 text-text-low">{CATEGORY_LABELS[cat]}</p>
              <div className="flex flex-wrap gap-1.5">
                {list.map((f) => {
                  const on = state.pantryFoodIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => app.togglePantryFood(f.id)}
                      aria-pressed={on}
                      title={f.notes}
                      className={
                        "rounded-lg border px-3 py-2 text-xs font-semibold transition-all " +
                        (on
                          ? "border-lime/60 bg-lime/10 text-lime"
                          : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong hover:text-text-hi")
                      }
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Matches */}
      <section>
        <p className="hud text-text-low mb-4">Tonight&apos;s best pantry matches</p>
        {pantryCount === 0 ? (
          <p className="panel rounded-2xl px-6 py-10 text-center text-sm text-text-low">
            Pick a few foods above — coverage bars appear here.
          </p>
        ) : isPro ? (
          <div className="space-y-2.5">
            {matches.slice(0, 8).map(({ recipe, coverage, missing }) => (
              <div key={recipe.id} className="panel flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl px-5 py-4">
                <span className="min-w-0 flex-1">
                  <Link
                    href={"/recipes/" + recipe.id}
                    className="font-display text-lg text-text-hi hover:text-lime transition-colors"
                  >
                    {recipe.name}
                  </Link>
                  <p className="hud mt-1 text-text-low">
                    {String(recipe.minAgeMonths).padStart(2, "0")}–{String(recipe.maxAgeMonths).padStart(2, "0")} MO · {TEXTURE_LABELS[recipe.texture].toUpperCase()}
                  </p>
                </span>
                {/* coverage bar */}
                <span className="w-40">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-white/8">
                    <span
                      className={"block h-full rounded-full " + (coverage === 1 ? "bg-mint" : "bg-lime/70")}
                      style={{ width: Math.round(coverage * 100) + "%" }}
                    />
                  </span>
                  <span className={"hud mt-1.5 block " + (coverage === 1 ? 'text-mint' : 'text-text-low')}>
                    {coverage === 1 ? "COOK NOW" : Math.round(coverage * 100) + "% MATCH"}
                  </span>
                </span>
                {missing.length > 0 && (
                  <span className="w-full max-w-xs text-[11px] leading-relaxed text-text-low sm:w-auto">
                    <span className="text-apricot">need:</span> {missing.join(", ")}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="panel-raised rounded-2xl border-apricot/30 p-7">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-apricot/40 bg-apricot/10">
                  <Lock className="h-5 w-5 text-apricot" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-xl text-text-hi">Ranked pantry matching is Pro</p>
                  <p className="mt-1.5 max-w-md text-sm leading-relaxed text-text-mid">
                    Your pantry is saved ({pantryCount} items) and flows into
                    daily plans. Coverage bars with shopping gaps unlock with
                    Pro — 7 days free.
                  </p>
                </div>
              </div>
              <Link href="/pricing"><Button>Try Pro free</Button></Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
