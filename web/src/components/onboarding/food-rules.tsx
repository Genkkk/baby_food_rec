"use client";

/**
 * Food rules pickers (onboarding + Me). One version of each control in the
 * product: the wizard shows them one question per screen, Me opens the same
 * picker in a sheet, and the profile editor stacks them via FoodRulesFields.
 *
 * v5: big radio rows for the approach, radio pills for the diet style, a
 * 3x3 grid of plates for the Big 9 allergens, and a plate grid for foods the
 * baby refuses. Selection language is the same everywhere: brand-soft field,
 * brand ring, filled check.
 */

import { CheckCircleIcon, ProhibitIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Dish, cn } from "@/components/ds";
import { FOODS } from "@/data/foods";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  DIET_STYLE_LABELS,
  type AllergenGroup,
  type DietStyle,
  type FeedingApproach,
} from "@/lib/domain/types";

export interface FoodRules {
  feedingApproach: FeedingApproach;
  dietStyle: DietStyle;
  allergenAvoid: AllergenGroup[];
}

export const DEFAULT_FOOD_RULES: FoodRules = {
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
};

const SELECTED = "bg-brand-soft ring-2 ring-inset ring-brand";
const IDLE = "bg-surface shadow-raised hover:bg-sunken/40";

function FieldLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-3">
      <h3 className="t-headline text-fg">{children}</h3>
      {hint ? <p className="t-footnote mt-0.5 text-fg-subtle">{hint}</p> : null}
    </div>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-150",
        on ? "text-brand" : "ring-[1.5px] ring-inset ring-hairline-strong",
      )}
    >
      {on ? <CheckCircleIcon size={24} weight="fill" /> : null}
    </span>
  );
}

/* ------------------------------------------------------------------ *
 * Feeding approach
 * ------------------------------------------------------------------ */

const APPROACHES: { value: FeedingApproach; label: string; sub: string; foodId: string }[] = [
  { value: "puree", label: "Purées", sub: "Spoon-fed, smooth to lumpy", foodId: "sweet-potato" },
  { value: "blw", label: "Finger foods", sub: "Baby-led, self-feeding", foodId: "broccoli" },
  { value: "mixed", label: "A bit of both", sub: "Mix and match by meal", foodId: "avocado" },
];

export function ApproachPicker({
  value,
  onChange,
}: {
  value: FeedingApproach;
  onChange: (next: FeedingApproach) => void;
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="Feeding approach" className="flex flex-col gap-2.5">
        {APPROACHES.map((a) => {
          const on = a.value === value;
          return (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(a.value)}
              className={cn(
                "flex min-h-[76px] w-full items-center gap-4 rounded-panel px-4 py-3 text-left transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.99]",
                on ? SELECTED : IDLE,
              )}
            >
              <Dish foodId={a.foodId} size={52} tone={on ? "brand" : "neutral"} />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block text-fg">{a.label}</span>
                <span className="t-footnote block text-fg-muted">{a.sub}</span>
              </span>
              <Check on={on} />
            </button>
          );
        })}
      </div>
      <p className="t-footnote mt-2.5 text-fg-subtle">You can change this anytime in Settings.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Diet style
 * ------------------------------------------------------------------ */

export function DietStylePicker({
  value,
  onChange,
}: {
  value: DietStyle;
  onChange: (next: DietStyle) => void;
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="Diet style" className="flex flex-wrap gap-2">
        {(Object.keys(DIET_STYLE_LABELS) as DietStyle[]).map((style) => {
          const selected = style === value;
          return (
            <button
              key={style}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(style)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
                selected ? "bg-brand text-fg-inverse" : "bg-surface text-fg ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
              )}
            >
              {selected ? <CheckCircleIcon aria-hidden size={18} weight="fill" /> : null}
              {DIET_STYLE_LABELS[style]}
            </button>
          );
        })}
      </div>
      <p className="t-footnote mt-2.5 text-fg-subtle">Every plan is built around it.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Allergies to avoid (the Big 9)
 * ------------------------------------------------------------------ */

/** The food that pictures each allergen group (matches the allergen map). */
const SIGNATURE: Record<AllergenGroup, string> = {
  milk: "milk-cows",
  egg: "egg",
  peanut: "peanut-butter",
  tree_nut: "almond-butter",
  wheat: "bread-whole-wheat",
  soy: "tofu",
  sesame: "tahini",
  fish: "cod",
  shellfish: "shrimp",
};

const SHORT: Record<AllergenGroup, string> = {
  milk: "Milk",
  egg: "Egg",
  peanut: "Peanut",
  tree_nut: "Tree nuts",
  wheat: "Wheat",
  soy: "Soy",
  sesame: "Sesame",
  fish: "Fish",
  shellfish: "Shellfish",
};

export function AllergenPickGrid({
  value,
  onChange,
}: {
  value: AllergenGroup[];
  onChange: (next: AllergenGroup[]) => void;
}) {
  const toggle = (group: AllergenGroup) =>
    onChange(value.includes(group) ? value.filter((g) => g !== group) : [...value, group]);

  return (
    <div>
      <div className="grid grid-cols-3 gap-2.5">
        {ALLERGEN_GROUPS.map((group) => {
          const on = value.includes(group);
          const label = ALLERGEN_LABELS[group];
          return (
            <button
              key={group}
              type="button"
              aria-pressed={on}
              aria-label={label + (on ? ", avoiding" : ", no allergy")}
              onClick={() => toggle(group)}
              className={cn(
                "relative flex min-h-[112px] w-full flex-col items-center justify-center gap-2 rounded-panel px-1 py-3 transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.97]",
                on ? "bg-danger-soft ring-2 ring-inset ring-danger" : IDLE,
              )}
            >
              <span className="relative">
                <Dish foodId={SIGNATURE[group]} size={52} className={on ? "opacity-60 grayscale" : undefined} />
                {on ? (
                  <ProhibitIcon aria-hidden size={26} weight="bold" className="absolute -right-1.5 -top-1.5 rounded-full bg-surface text-danger" />
                ) : null}
              </span>
              <span className={cn("text-[14px] font-semibold leading-tight", on ? "text-danger" : "text-fg")}>{SHORT[group]}</span>
            </button>
          );
        })}
      </div>
      <p className="t-footnote mt-3 text-fg-muted" aria-live="polite">
        {value.length === 0
          ? "No known allergies. Tap a group only if it must be avoided."
          : "Avoiding " +
            value.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ") +
            ". These are blocked from every plan."}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Foods they refuse (soft preference, not a safety rule)
 * ------------------------------------------------------------------ */

/** Common first foods babies push away: a quick start; refusals logged later are learned too. */
export const COMMON_DISLIKE_IDS: readonly string[] = [
  "sweet-potato",
  "carrot",
  "broccoli",
  "spinach",
  "peas",
  "zucchini",
  "avocado",
  "banana",
  "pear",
  "blueberry",
  "mango",
  "salmon",
];

export function DislikedFoodsPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const foods = COMMON_DISLIKE_IDS.flatMap((id) => {
    const f = FOODS.find((x) => x.id === id);
    return f ? [f] : [];
  });
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <div>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {foods.map((food) => {
          const on = value.includes(food.id);
          const name = food.name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
          return (
            <button
              key={food.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(food.id)}
              className={cn(
                "relative flex min-h-[104px] w-full flex-col items-center justify-center gap-2 rounded-panel px-1 py-3 transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.97]",
                on ? SELECTED : IDLE,
              )}
            >
              <Dish foodId={food.id} size={48} tone={on ? "brand" : "neutral"} />
              <span className="line-clamp-2 text-center text-[14px] font-semibold leading-tight text-fg">{name}</span>
              {on ? (
                <CheckCircleIcon aria-hidden size={22} weight="fill" className="absolute right-2 top-2 text-brand" />
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="t-footnote mt-3 text-fg-muted" aria-live="polite">
        {value.length === 0
          ? "Nothing yet? Skip it. Foods refused twice in your logs take a rest on their own."
          : value.length + (value.length === 1 ? " food" : " foods") + " left out of plans for now. Change it anytime in Settings."}
      </p>
    </div>
  );
}

/** All food rules stacked: the profile editor's long form. */
export function FoodRulesFields({
  value,
  onChange,
}: {
  value: FoodRules;
  onChange: (next: FoodRules) => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <FieldLabel>How will they eat?</FieldLabel>
        <ApproachPicker value={value.feedingApproach} onChange={(feedingApproach) => onChange({ ...value, feedingApproach })} />
      </div>
      <div>
        <FieldLabel>Diet style</FieldLabel>
        <DietStylePicker value={value.dietStyle} onChange={(dietStyle) => onChange({ ...value, dietStyle })} />
      </div>
      <div>
        <FieldLabel hint="Tap anything that must be avoided.">Known allergies</FieldLabel>
        <AllergenPickGrid value={value.allergenAvoid} onChange={(allergenAvoid) => onChange({ ...value, allergenAvoid })} />
      </div>
    </div>
  );
}
