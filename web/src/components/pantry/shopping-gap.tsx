"use client";

/**
 * ShoppingGap: today's plan minus the pantry (brief §4.6).
 * Every ingredient in today's picks that isn't marked on hand, as one tidy
 * list so the parent knows what to grab before the meal. One tap marks an
 * item as bought (it joins the pantry).
 */

import { CheckCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Dish, List, ListItem, Panel, Section, SectionHeader, useToast } from "@/components/ds";
import { FOOD_INDEX } from "@/components/explore/lookup-engine";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, type MealSlot } from "@/lib/domain/types";
import { slotLabel } from "@/lib/format";

export function ShoppingGap() {
  const app = useApp();
  const toast = useToast();
  const { state } = app;
  const today = localIsoDate();
  const plan = state.plan?.date === today ? state.plan : null;

  let body: ReactNode;
  let description: string | undefined;
  if (!plan) {
    body = (
      <Panel tone="sunken" className="t-callout text-fg-muted">
        Once today&rsquo;s table is set, anything you&rsquo;re missing shows up here.{" "}
        <Link href="/today" className="font-semibold text-brand underline underline-offset-2">
          Set today&rsquo;s plan
        </Link>
      </Panel>
    );
  } else {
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
      body = (
        <Panel tone="brand" className="t-callout flex items-center gap-3 font-semibold">
          <CheckCircleIcon size={22} weight="fill" className="shrink-0 text-brand" aria-hidden />
          You have everything for today&rsquo;s plan.
        </Panel>
      );
    } else {
      const entries = [...missing.entries()];
      description = (entries.length === 1 ? "1 thing" : entries.length + " things") + ". Tick what you've got.";
      body = (
        <List label="Missing for today">
          {entries.map(([foodId, slots]) => (
            <ListItem
              key={foodId}
              leading={<Dish foodId={foodId} size={44} />}
              title={foodName(foodId)}
              subtitle={"For " + joinSlots(slots)}
              trailing={
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={false}
                  aria-label={"Got " + foodName(foodId) + ", add to pantry"}
                  onClick={() => {
                    app.togglePantryFood(foodId);
                    toast.show({
                      message: foodName(foodId) + " added to your pantry",
                      action: { label: "Undo", onClick: () => app.togglePantryFood(foodId) },
                    });
                  }}
                  className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-fg/[0.05] active:scale-95"
                >
                  <span aria-hidden className="h-6 w-6 rounded-full ring-2 ring-inset ring-hairline-strong" />
                </button>
              }
            />
          ))}
        </List>
      );
    }
  }

  return (
    <Section aria-labelledby="gap-title">
      <SectionHeader id="gap-title" title="Missing for today" description={description} />
      {body}
    </Section>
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
