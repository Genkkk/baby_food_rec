"use client";

/**
 * Onboarding step 2 fields (brief §4.8): feeding approach, diet style and
 * known allergies. Each picker is also used standalone on the Me page (§4.7)
 * so the quick editors stay identical to the wizard.
 *
 * v4: the approach is three big plate tiles, the diet style a wrap of
 * pills, and allergies a tidy 3x3 grid of selectable tiles.
 */

import type { ReactNode } from "react";
import { FoodArt } from "@/components/food-art/food-art";
import { AllergenSticker } from "@/components/safety/allergen-sticker";
import { Plate } from "@/components/ui/plate";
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

function FieldLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-3">
      <h3 className="font-display text-[19px] font-bold leading-tight text-cocoa">{children}</h3>
      {hint ? <p className="mt-0.5 text-[13px] text-cocoa-faint">{hint}</p> : null}
    </div>
  );
}

const APPROACHES: { value: FeedingApproach; label: string; sub: string; art: ReactNode }[] = [
  { value: "puree", label: "Purées", sub: "Spoon-fed", art: <FoodArt id="sweet-potato" size={34} /> },
  { value: "blw", label: "Finger foods", sub: "Self-feeding", art: <FoodArt id="broccoli" size={34} /> },
  {
    value: "mixed",
    label: "A bit of both",
    sub: "Mix and match",
    art: (
      <span className="relative block h-[34px] w-[34px]">
        <span className="absolute -left-1 top-0"><FoodArt id="sweet-potato" size={24} /></span>
        <span className="absolute -right-1 bottom-0"><FoodArt id="broccoli" size={24} /></span>
      </span>
    ),
  },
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
      <div role="radiogroup" aria-label="Feeding approach" className="grid grid-cols-3 gap-2">
        {APPROACHES.map((a) => {
          const on = a.value === value;
          return (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(a.value)}
              className={
                "flex min-h-[132px] flex-col items-center justify-center gap-2 rounded-card px-1.5 py-3 text-center transition-[background-color,box-shadow,transform] duration-200 ease-out active:scale-[0.97] " +
                (on ? "bg-ink text-cream shadow-float" : "bg-paper text-cocoa shadow-card hover:bg-white")
              }
            >
              <Plate size={56} tone={on ? "butter" : "paper"}>
                {a.art}
              </Plate>
              <span className="font-display text-[15px] font-bold leading-tight">{a.label}</span>
              <span className={"text-[12px] leading-none " + (on ? "text-cream/75" : "text-cocoa-faint")}>{a.sub}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-cocoa-faint">Spoons, self-feeding, or a mix. Change it anytime.</p>
    </div>
  );
}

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
              className={
                "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-display text-[15px] font-bold leading-tight transition-[background-color,color,box-shadow] duration-150 ease-out active:scale-[0.97] " +
                (selected
                  ? "bg-ink text-cream"
                  : "bg-paper text-cocoa-soft ring-1 ring-line hover:text-cocoa hover:ring-line-strong")
              }
            >
              {selected ? (
                <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              ) : null}
              {DIET_STYLE_LABELS[style]}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-cocoa-faint">Pip plans every meal around it.</p>
    </div>
  );
}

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
      <div className="grid grid-cols-3 gap-2">
        {ALLERGEN_GROUPS.map((group) => {
          const on = value.includes(group);
          const label = ALLERGEN_LABELS[group];
          return (
            <button
              key={group}
              type="button"
              aria-pressed={on}
              aria-label={label + (on ? " — avoiding" : " — no allergy")}
              onClick={() => toggle(group)}
              className={
                "relative flex min-h-[100px] w-full flex-col items-center justify-center rounded-card transition-[background-color,box-shadow] duration-200 ease-out active:scale-[0.97] " +
                (on ? "bg-berry-soft ring-2 ring-berry" : "bg-paper shadow-card hover:bg-white")
              }
            >
              {on ? (
                <span aria-hidden className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-berry text-white">
                  <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </span>
              ) : null}
              <AllergenSticker group={group} status={on ? "avoided" : "untried"} size={52} />
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-cocoa-soft" aria-live="polite">
        {value.length === 0
          ? "No known allergies. That's the default. Tap a food group if something must be avoided."
          : "Avoiding " +
            value.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ") +
            ". Pip will skip these in every plan."}
      </p>
    </div>
  );
}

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
