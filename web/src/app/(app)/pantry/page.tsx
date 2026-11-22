"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card, Chip, StickerBadge } from "@/components/ui";
import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { CATEGORY_LABELS, TEXTURE_LABELS, type FoodCategory } from "@/lib/domain/types";
import { Lock, Search, ShoppingBasket } from "lucide-react";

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
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-sage border-t-forest" aria-label="Loading" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <ShoppingBasket className="mx-auto h-14 w-14 text-sage" aria-hidden />
        <h1 className="mt-5 font-display text-3xl font-semibold text-ink">Pantry-first planning</h1>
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
          <div className="mb-2"><StickerBadge tone="sage" rotate="rotate-2">Cook what you have</StickerBadge></div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Your pantry
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Tap what&apos;s on hand — plans and matches update instantly.
            {pantryCount > 0 ? " " + pantryCount + " items selected." : ""}
          </p>
        </div>
        {pantryCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => app.setPantry([])}>Clear all</Button>
        )}
      </header>

      {/* Pantry picker */}
      <Card>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/60" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search all foods…"
            className="w-full rounded-full border-2 border-ink/15 bg-cream py-2.5 pl-11 pr-4 text-sm font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest outline-none"
            aria-label="Search foods"
          />
        </div>
        <div className="mt-4 space-y-4">
          {selectable.map(([cat, list]) => (
            <div key={cat}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-ink-soft/70">
                {CATEGORY_LABELS[cat]}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                        "rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition-all " +
                        (on
                          ? "border-forest bg-forest text-cream -rotate-1"
                          : "border-ink/12 bg-cream text-ink-soft hover:border-ink/35")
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
      </Card>

      {/* Matches */}
      <section>
        <h2 className="font-display text-2xl font-semibold text-ink">
          Tonight&apos;s best pantry matches
        </h2>
        {pantryCount === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">Pick a few foods above to see matches.</p>
        ) : isPro ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {matches.slice(0, 8).map(({ recipe, coverage, missing }) => (
              <Card key={recipe.id} className={coverage === 1 ? "border-forest/40 lift" : "lift"}>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={"/recipes/" + recipe.id}
                    className="font-display text-lg font-semibold text-forest hover:underline decoration-clay decoration-2 underline-offset-4"
                  >
                    {recipe.name}
                  </Link>
                  {coverage === 1 ? (
                    <Chip tone="sage">cook now</Chip>
                  ) : (
                    <Chip tone="apricot">{Math.round(coverage * 100)}% match</Chip>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] font-bold text-ink-soft">
                  {recipe.minAgeMonths}–{recipe.maxAgeMonths} mo · {TEXTURE_LABELS[recipe.texture]}
                </p>
                {missing.length > 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                    <strong className="text-ink">Need:</strong> {missing.join(", ")}
                  </p>
                )}
              </Card>
            ))}
          </div>
        ) : (
          <Card className="mt-4 border-clay/40 bg-gradient-to-br from-[#fbe4da] to-paper">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Lock className="mt-1 h-6 w-6 shrink-0 text-clay-deep" aria-hidden />
                <div>
                  <p className="font-display text-lg font-semibold text-ink">
                    Pantry matching is a Pro feature
                  </p>
                  <p className="mt-1 max-w-md text-sm text-ink-soft">
                    Your pantry is saved ({pantryCount} items) and flows into
                    daily plans. Ranked pantry matches with shopping gaps are
                    part of Pro — 7 days free.
                  </p>
                </div>
              </div>
              <Link href="/pricing"><Button>Try Pro free</Button></Link>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}
