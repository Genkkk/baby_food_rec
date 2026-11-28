"use client";

/**
 * ShoppingGap — today's plan minus the pantry (brief §4.6).
 * Every ingredient in today's picks that isn't marked on hand, as one
 * tidy list so the parent knows what to grab before the meal.
 */

import Link from "next/link";
import { RECIPES } from "@/data/recipes";
import { FoodArt } from "@/components/food-art/food-art";
import { FOOD_INDEX } from "@/components/explore/lookup-engine";
import { Card, CardTitle, Plate } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { slotLabel } from "@/lib/format";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, type MealSlot } from "@/lib/domain/types";

export function ShoppingGap() {
  const { state } = useApp();
  const today = localIsoDate();
  const plan = state.plan?.date === today ? state.plan : null;

  if (!plan) {
    return (
      <Card tone="creamDeep" className="p-4">
        <p className="text-[14px] leading-relaxed text-cocoa-soft">
          Once today&rsquo;s table is set, I&rsquo;ll list anything you&rsquo;re missing.{" "}
          <Link href="/today" className="font-bold text-peach-deep underline underline-offset-2">
            Set today&rsquo;s plan
          </Link>
        </p>
      </Card>
    );
  }

  const pantry = new Set(state.pantryFoodIds);
  const missing = new Map<string, MealSlot[]>();
  for (const slot of SLOT_ORDER) {
    const pick = plan.meals[slot];
    if (!pick) continue;
    const recipe = RECIPES.find((r) => r.id === pick.recipeId);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      if (pantry.has(ing.foodId)) continue;
      const slots = missing.get(ing.foodId) ?? [];
      if (!slots.includes(slot)) slots.push(slot);
      missing.set(ing.foodId, slots);
    }
  }

  if (missing.size === 0) {
    return (
      <Card tone="mint" className="flex items-center gap-3 p-4">
        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-mint-deep" />
        <p className="text-[14px] font-bold text-mint-deep">
          You have everything for today&rsquo;s plan ✓
        </p>
      </Card>
    );
  }

  const entries = [...missing.entries()];
  return (
    <Card className="px-5 pb-2 pt-4">
      <CardTitle sub={entries.length === 1 ? "1 thing" : entries.length + " things"}>
        Missing for today
      </CardTitle>
      <ul className="mt-2 divide-y divide-line">
        {entries.map(([foodId, slots]) => (
          <li key={foodId} className="flex min-h-14 items-center gap-3 py-2">
            <Plate size={40} tone="paper">
              <FoodArt id={foodId} size={30} />
            </Plate>
            <span className="min-w-0 flex-1 text-[15px] font-bold text-cocoa">{foodName(foodId)}</span>
            <span className="text-right text-[13px] text-cocoa-soft">for {joinSlots(slots)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function foodName(foodId: string): string {
  return FOOD_INDEX.get(foodId)?.name ?? foodId;
}

function joinSlots(slots: MealSlot[]): string {
  const words = slots.map((s) => slotLabel(s).toLowerCase());
  if (words.length <= 1) return words.join("") || "today";
  return words.slice(0, -1).join(", ") + " and " + words[words.length - 1];
}
