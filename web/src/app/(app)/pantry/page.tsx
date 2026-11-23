"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { Button } from "@/components/ui";
import { CATEGORY_LABELS, TEXTURE_LABELS, type FoodCategory } from "@/lib/domain/types";
import { Wand2, ShoppingCart } from "lucide-react";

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

  // US-30: consolidated, deduplicated shopping gaps for the top matches.
  const shoppingGaps = useMemo(() => {
    const seen = new Map<string, { name: string; amount: string; count: number }>();
    for (const m of matches.slice(0, 8)) {
      for (const ing of m.recipe.ingredients) {
        if (state.pantryFoodIds.includes(ing.foodId)) continue;
        const food = foods.get(ing.foodId);
        if (!food) continue;
        const prev = seen.get(ing.foodId);
        seen.set(ing.foodId, {
          name: food.name,
          amount: profile?.units === "metric" ? ing.amountMetric : ing.amountUs,
          count: (prev?.count ?? 0) + 1,
        });
      }
    }
    return [...seen.values()].sort((a, b) => b.count - a.count);
  }, [matches, state.pantryFoodIds, foods, profile?.units]);

  const selectable = useMemo(() => {
    const query = q.trim().toLowerCase();
    const pool = query ? FOODS.filter((f) => f.name.toLowerCase().includes(query)) : COMMON_PANTRY;
    const byCat = new Map<FoodCategory, typeof FOODS>();
    for (const f of pool) byCat.set(f.category, [...(byCat.get(f.category) ?? []), f]);
    return [...byCat.entries()];
  }, [q]);

  if (!hydrated) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-sage-soft border-t-sage-deep" aria-label="Loading" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <span className="text-6xl">🧺</span>
        <h1 className="mt-5 font-display text-3xl font-bold text-ink">Cook what you have</h1>
        <p className="mt-3 text-ink-soft">Set up your baby first, then tell us what&apos;s in the fridge.</p>
        <Link href="/onboarding" className="mt-6 inline-block"><Button size="lg">Start setup</Button></Link>
      </div>
    );
  }

  const pantryCount = state.pantryFoodIds.length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label text-peach-deep">Your pantry</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            What&apos;s in the fridge?
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            Tap what&apos;s on hand — plans favor what you already have.
            {pantryCount > 0 ? " " + pantryCount + " items selected." : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isPro && pantryCount > 0 && (
            <Link href="/today">
              <Button size="sm"><Wand2 className="h-4 w-4" aria-hidden /> Plan with these</Button>
            </Link>
          )}
          {pantryCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => app.setPantry([])}>Clear all</Button>
          )}
        </div>
      </header>

      <section className="card p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search all foods…"
            className="field pl-11 font-semibold"
            aria-label="Search foods"
          />
        </div>
        <div className="mt-5 space-y-4">
          {selectable.map(([cat, list]) => (
            <div key={cat}>
              <p className="label mb-1.5 text-ink-faint">{CATEGORY_LABELS[cat]}</p>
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
                        "rounded-full border-2 px-4 py-2.5 text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                        (on
                          ? "border-sage-deep bg-sage-deep text-white -rotate-1"
                          : "border-line bg-card text-ink-soft hover:border-line-strong")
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

      <section>
        <h2 className="font-display text-2xl font-bold text-ink">Tonight&apos;s best matches</h2>
        {pantryCount === 0 ? (
          <p className="card mt-3 px-6 py-10 text-center text-sm text-ink-faint">Pick a few foods above to see matches.</p>
        ) : isPro ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {matches.slice(0, 8).map(({ recipe, coverage, missing }) => (
              <div key={recipe.id} className={"card-lift card " + (coverage === 1 ? "border-sage/50 bg-sage-soft/40" : "")}>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={"/recipes/" + recipe.id}
                    className="font-display text-lg font-bold leading-snug text-ink hover:text-peach-deep transition-colors"
                  >
                    {recipe.name}
                  </Link>
                  <span className={
                    "label shrink-0 rounded-full px-2.5 py-1 " +
                    (coverage === 1 ? "bg-sage-deep text-white" : "bg-honey-soft text-honey-deep")
                  }>
                    {coverage === 1 ? "cook now" : Math.round(coverage * 100) + "%"}
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold text-ink-soft">
                  {recipe.minAgeMonths}–{recipe.maxAgeMonths} mo · {TEXTURE_LABELS[recipe.texture]}
                </p>
                {missing.length > 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                    <strong className="text-ink">Need:</strong> {missing.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="card mt-4 border-peach/50 bg-peach-soft/50 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <span className="text-3xl">✨</span>
                <div>
                  <p className="font-display text-lg font-bold text-ink">Pantry matching is a Pro feature</p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-ink-soft">
                    Your pantry is saved ({pantryCount} items) and flows into
                    daily plans. Ranked matches with shopping gaps are part of
                    Pro — 7 days free.
                  </p>
                </div>
              </div>
              <Link href="/pricing"><Button>Try Pro free</Button></Link>
            </div>
          </div>
        )}
      </section>

      {/* US-30: one store run */}
      {isPro && pantryCount > 0 && shoppingGaps.length > 0 && (
        <section className="card border-sky/40 bg-sky-soft/40 p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-sky-deep">
            <ShoppingCart className="h-[18px] w-[18px]" aria-hidden /> Shopping gaps for these meals
          </h2>
          <p className="mt-0.5 text-xs text-ink-soft">Everything the top matches need that isn&apos;t in your pantry, in {profile.units === "metric" ? "grams & ml" : "cups & oz"}.</p>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {shoppingGaps.map((g) => (
              <li key={g.name} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 text-sm">
                <span className="font-semibold text-ink">{g.name}</span>
                <span className="text-xs text-ink-soft tabular-nums">{g.amount}{g.count > 1 ? " · in " + g.count + " meals" : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
