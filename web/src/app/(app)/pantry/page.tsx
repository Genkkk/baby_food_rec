"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, ShoppingCart } from "lucide-react";
import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { Button } from "@/components/ui";
import { CATEGORY_LABELS, TEXTURE_LABELS, type FoodCategory } from "@/lib/domain/types";

const COMMON = FOODS.filter((f) =>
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
      const verdict = checkRecipe(r, foods, { ageMonths, profile: { allergenAvoid: profile.allergenAvoid }, exposures: state.exposures });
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

  const gaps = useMemo(() => {
    const seen = new Map<string, { name: string; amount: string; count: number }>();
    for (const m of matches.slice(0, 8)) {
      for (const ing of m.recipe.ingredients) {
        if (state.pantryFoodIds.includes(ing.foodId)) continue;
        const food = foods.get(ing.foodId);
        if (!food) continue;
        const prev = seen.get(ing.foodId);
        seen.set(ing.foodId, { name: food.name, amount: profile?.units === "metric" ? ing.amountMetric : ing.amountUs, count: (prev?.count ?? 0) + 1 });
      }
    }
    return [...seen.values()].sort((a, b) => b.count - a.count);
  }, [matches, state.pantryFoodIds, foods, profile?.units]);

  const selectable = useMemo(() => {
    const query = q.trim().toLowerCase();
    const pool = query ? FOODS.filter((f) => f.name.toLowerCase().includes(query)) : COMMON;
    const byCat = new Map<FoodCategory, typeof FOODS>();
    for (const f of pool) byCat.set(f.category, [...(byCat.get(f.category) ?? []), f]);
    return [...byCat.entries()];
  }, [q]);

  if (!hydrated) {
    return <div className="flex justify-center pt-24"><div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-green" aria-label="Loading" /></div>;
  }
  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Set up your baby to plan from the pantry</h1>
        <p className="mt-3 text-sm text-ink-soft">Tell us what is in the fridge once your baby has a profile.</p>
        <Link href="/onboarding" className="mt-6 inline-block"><Button>Start setup</Button></Link>
      </div>
    );
  }

  const count = state.pantryFoodIds.length;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Pantry</h1>
          <p className="mt-1.5 text-sm text-ink-soft">Tick what is on hand. Plans favor it, and Pro shows what you would still need to buy.</p>
        </div>
        <div className="flex items-center gap-2">
          {isPro && count > 0 && <Link href="/today"><Button size="sm">Plan with these</Button></Link>}
          {count > 0 && <Button variant="ghost" size="sm" onClick={() => app.setPantry([])}>Clear</Button>}
        </div>
      </header>

      <section className="card p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods" className="field pl-10" aria-label="Search foods" autoComplete="off" />
        </div>
        <div className="mt-5 space-y-4">
          {selectable.map(([cat, list]) => (
            <div key={cat}>
              <p className="mb-1.5 text-xs font-medium text-ink-faint">{CATEGORY_LABELS[cat]}</p>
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
                      className={"h-9 rounded-lg border px-3.5 text-[13px] font-medium transition-colors " + (on ? "border-clay bg-clay text-white" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft")}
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
        <h2 className="font-semibold text-ink">Best matches tonight</h2>
        {count === 0 ? (
          <p className="mt-3 text-sm text-ink-faint">Tick a few foods above to see matches.</p>
        ) : isPro ? (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-card">
            {matches.slice(0, 8).map(({ recipe, coverage, missing }) => (
              <li key={recipe.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={"/recipes/" + recipe.id} className="flex min-h-9 items-center font-semibold text-ink underline-offset-2 hover:underline">{recipe.name}</Link>
                  <p className="nums mt-0.5 text-xs text-ink-faint">{recipe.minAgeMonths} to {recipe.maxAgeMonths} mo, {TEXTURE_LABELS[recipe.texture]}</p>
                </div>
                <div className="w-36">
                  <div className="h-1.5 overflow-hidden rounded-full bg-bg-subtle">
                    <div className={"h-full rounded-full " + (coverage === 1 ? "bg-sage" : "bg-amber")} style={{ width: Math.round(coverage * 100) + "%" }} />
                  </div>
                  <p className={"nums mt-1 text-[11px] " + (coverage === 1 ? "text-sage-deep" : "text-ink-faint")}>{coverage === 1 ? "all on hand" : Math.round(coverage * 100) + "% on hand"}</p>
                </div>
                {missing.length > 0 && <p className="w-full text-xs text-ink-soft sm:w-auto"><span className="text-ink">Need:</span> {missing.join(", ")}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber/40 bg-amber-soft/40 p-5">
            <p className="text-sm text-ink-soft">
              <span className="font-semibold text-ink">Pantry matching is part of Pro.</span>{" "}
              Your {count} item{count === 1 ? "" : "s"} are saved and already flow into daily plans. Ranked matches and a shopping list are in Pro, 7 days free.
            </p>
            <Link href="/pricing"><Button>Try Pro</Button></Link>
          </div>
        )}
      </section>

      {isPro && count > 0 && gaps.length > 0 && (
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-semibold text-ink"><ShoppingCart className="h-4 w-4" aria-hidden />Still need to buy</h2>
          <p className="mt-0.5 text-xs text-ink-soft">For the top matches, in {profile.units === "metric" ? "grams and millilitres" : "cups and ounces"}.</p>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {gaps.map((g) => (
              <li key={g.name} className="flex items-center justify-between rounded-lg bg-bg-subtle px-3 py-2 text-sm">
                <span className="font-medium text-ink">{g.name}</span>
                <span className="nums text-xs text-ink-soft">{g.amount}{g.count > 1 ? ", in " + g.count + " meals" : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
