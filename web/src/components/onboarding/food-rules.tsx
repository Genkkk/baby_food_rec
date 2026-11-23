"use client";

/**
 * Onboarding step 2 fields (brief §4.8): feeding approach, diet style and
 * known allergies. Each picker is also used standalone on the Me page (§4.7)
 * so the quick editors stay identical to the wizard.
 */

import { AllergenSticker } from "@/components/safety/allergen-sticker";
import { Segmented } from "@/components/ui/controls";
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

function FieldLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-2">
      <h3 className="font-display text-[15px] font-bold text-cocoa">{children}</h3>
      {hint ? <p className="mt-0.5 text-[12px] text-cocoa-faint">{hint}</p> : null}
    </div>
  );
}

export function ApproachPicker({
  value,
  onChange,
}: {
  value: FeedingApproach;
  onChange: (next: FeedingApproach) => void;
}) {
  return (
    <div>
      <Segmented
        ariaLabel="Feeding approach"
        value={value}
        onChange={onChange}
        options={[
          { value: "puree", label: "Purées" },
          { value: "blw", label: "Finger foods" },
          { value: "mixed", label: "A bit of both" },
        ]}
      />
      <p className="mt-1.5 text-[12px] text-cocoa-faint">Spoons, self-feeding, or a mix — change it anytime.</p>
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
                "min-h-11 rounded-full border-2 px-4 font-display text-[14px] font-bold leading-tight transition-all " +
                (selected
                  ? "border-peach bg-peach text-white shadow-pop"
                  : "border-line bg-paper text-cocoa-soft hover:border-line-strong hover:text-cocoa")
              }
            >
              {DIET_STYLE_LABELS[style]}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[12px] text-cocoa-faint">Pip plans every meal around it.</p>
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
      <div className="grid grid-cols-3 justify-items-center gap-2">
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
                "flex min-h-[92px] w-full flex-col items-center justify-center rounded-card border-2 transition-colors " +
                (on ? "border-line-strong bg-cream-deep" : "border-transparent hover:bg-cream")
              }
            >
              <AllergenSticker group={group} status={on ? "avoided" : "untried"} size={52} />
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-cocoa-soft" aria-live="polite">
        {value.length === 0
          ? "No known allergies — that's the default. Tap a sticker if something must be avoided."
          : "Avoiding " +
            value.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ") +
            " — Pip will skip these in every plan."}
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
    <div className="flex flex-col gap-5">
      <div>
        <FieldLabel hint="You can change this anytime.">Feeding approach</FieldLabel>
        <ApproachPicker value={value.feedingApproach} onChange={(feedingApproach) => onChange({ ...value, feedingApproach })} />
      </div>
      <div>
        <FieldLabel>Diet style</FieldLabel>
        <DietStylePicker value={value.dietStyle} onChange={(dietStyle) => onChange({ ...value, dietStyle })} />
      </div>
      <div>
        <FieldLabel hint="Tap to mark avoided.">Known allergies</FieldLabel>
        <AllergenPickGrid value={value.allergenAvoid} onChange={(allergenAvoid) => onChange({ ...value, allergenAvoid })} />
      </div>
    </div>
  );
}
