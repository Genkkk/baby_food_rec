"use client";

/**
 * PantryScreen (/pantry) — what's in the house (brief §4.6).
 * A searchable, grouped food grid you tap to tick off; the Pro planner
 * button builds a plan around it; the shopping gap shows what today's
 * plan still needs. Free users can browse and select everything.
 */

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { FOODS } from "@/data/foods";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { FoodArt } from "@/components/food-art/food-art";
import { Button, EmptyState, SectionTitle, TextInput } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { CATEGORY_LABELS, type Food, type FoodCategory } from "@/lib/domain/types";
import { ShoppingGap } from "./shopping-gap";

export function PantryScreen() {
  const app = useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [paywall, setPaywall] = useState(false);

  const groups = useMemo(() => groupFoods(query), [query]);
  const onHand = app.state.pantryFoodIds.length;

  const planFromPantry = () => {
    if (app.isPro) {
      // The Today page reads ?pantry=1 and regenerates around what's on hand.
      router.push("/today?pantry=1");
    } else {
      setPaywall(true);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">
          Pantry
        </h1>
        <p className="mt-0.5 text-[15px] text-cocoa-soft">
          {onHand === 0
            ? "Tap what you have and I'll plan around it."
            : onHand === 1
              ? "1 food on hand — tap to add or remove."
              : onHand + " foods on hand — tap to add or remove."}
        </p>
      </div>

      <Button icon={<Sparkles />} full onClick={planFromPantry}>
        Plan from my pantry
      </Button>
      <PaywallSheet
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="The pantry planner — plans built around what's already in the house — is part of Pro."
      />

      <ShoppingGap />

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-faint"
          aria-hidden
        />
        <TextInput
          aria-label="Search foods"
          placeholder="Search foods…"
          className="pl-10"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {groups.length === 0 ? (
        <EmptyState
          art={<Search className="h-10 w-10" aria-hidden />}
          title="No food by that name"
          body="Try a shorter word — the list covers grains, fruit, veg, proteins and pantry staples."
        />
      ) : (
        groups.map(([category, foods]) => (
          <section key={category} aria-label={CATEGORY_LABELS[category]}>
            <SectionTitle>{CATEGORY_LABELS[category]}</SectionTitle>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {foods.map((food) => (
                <PantryTile key={food.id} food={food} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function PantryTile({ food }: { food: Food }) {
  const app = useApp();
  const selected = app.state.pantryFoodIds.includes(food.id);
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={food.name + (selected ? " — in pantry" : "")}
      onClick={() => app.togglePantryFood(food.id)}
      className={
        "flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-card border-2 bg-paper px-1 py-2 transition-colors focus-visible:outline-none " +
        (selected
          ? "border-peach bg-peach-soft ring-2 ring-peach/40"
          : "border-line hover:border-line-strong")
      }
    >
      <FoodArt id={food.id} size={40} />
      <span className="line-clamp-2 text-center text-[11px] font-bold leading-tight text-cocoa">
        {food.name}
      </span>
    </button>
  );
}

/** FOODS grouped by category in data order, narrowed by the search query. */
function groupFoods(query: string): [FoodCategory, Food[]][] {
  const q = query.trim().toLowerCase();
  const out = new Map<FoodCategory, Food[]>();
  for (const food of FOODS) {
    if (q && !food.name.toLowerCase().includes(q)) continue;
    const list = out.get(food.category);
    if (list) list.push(food);
    else out.set(food.category, [food]);
  }
  return [...out.entries()];
}
