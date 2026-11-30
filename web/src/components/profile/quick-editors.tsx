"use client";

/**
 * Settings: food rules, the second half of the Baby section. Onboarding only
 * asks birthday and allergies, so this is where parents refine: feeding
 * approach, diet style, foods to skip, allergies, allergen order, cooking
 * time and units. One inset grouped list; each row shows the current value
 * and opens a sheet with the same picker onboarding uses (one version of
 * each control in the product). Changes save as you tap.
 */

import { useState } from "react";
import {
  BowlFoodIcon,
  ForkKnifeIcon,
  ListNumbersIcon,
  ProhibitIcon,
  RulerIcon,
  ShieldWarningIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import { AllergenPickGrid, ApproachPicker, DietStylePicker, DislikedFoodsPicker } from "@/components/onboarding/food-rules";
import { UnitsPicker } from "@/components/onboarding/units-picker";
import { TimeBudgetControl, timeBudgetLabel } from "@/components/daycare/time-budget";
import { Button, Sheet } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, DIET_STYLE_LABELS, type FeedingApproach } from "@/lib/domain/types";
import { GroupSection, SettingsRow } from "./settings-row";

type Editor = "approach" | "diet" | "dislikes" | "allergies" | "time" | "units";

export const APPROACH_LABEL: Record<FeedingApproach, string> = {
  puree: "Purées",
  blw: "Finger foods",
  mixed: "A bit of both",
};

function countLabel(n: number, one: string, many: string): string {
  return n === 0 ? "None" : n + " " + (n === 1 ? one : many);
}

export function FoodRulesGroup() {
  const { state, updateProfile, allergenOrder } = useApp();
  const [editing, setEditing] = useState<Editor | null>(null);
  const profile = state.profile;
  if (!profile) return null;

  const allergies =
    profile.allergenAvoid.length === 0
      ? "None"
      : profile.allergenAvoid.length <= 2
        ? profile.allergenAvoid.map((g) => ALLERGEN_LABELS[g].split(" (")[0]).join(", ")
        : profile.allergenAvoid.length + " avoided";
  const firstInOrder = allergenOrder && allergenOrder.length > 0 ? ALLERGEN_LABELS[allergenOrder[0]].split(" (")[0] : null;

  const close = () => setEditing(null);
  const done = (
    <Button block onClick={close}>
      Done
    </Button>
  );

  return (
    <>
      <GroupSection
        ariaLabel="Food rules"
        footer="Changes apply to the next plan right away. Allergies are blocked everywhere, instantly."
      >
        <SettingsRow
          icon={<ShieldWarningIcon size={18} />}
          iconTone={profile.allergenAvoid.length > 0 ? "warn" : "neutral"}
          label="Allergies"
          value={allergies}
          onClick={() => setEditing("allergies")}
        />
        <SettingsRow
          icon={<ListNumbersIcon size={18} />}
          label="Allergen order"
          hint={
            firstInOrder
              ? "Your pediatrician's order, starting with " + firstInOrder + "."
              : "Change it if your pediatrician suggested a different order."
          }
          value={firstInOrder ? "Custom" : "Recommended"}
          href="/allergens"
        />
        <SettingsRow
          icon={<ProhibitIcon size={18} />}
          label="Foods to skip"
          value={countLabel(profile.dislikedFoodIds.length, "food", "foods")}
          onClick={() => setEditing("dislikes")}
        />
        <SettingsRow
          icon={<ForkKnifeIcon size={18} />}
          label="Feeding approach"
          value={APPROACH_LABEL[profile.feedingApproach]}
          onClick={() => setEditing("approach")}
        />
        <SettingsRow
          icon={<BowlFoodIcon size={18} />}
          label="Diet"
          value={DIET_STYLE_LABELS[profile.dietStyle]}
          onClick={() => setEditing("diet")}
        />
        <SettingsRow
          icon={<TimerIcon size={18} />}
          label="Cooking time"
          value={timeBudgetLabel(profile.timeBudget)}
          onClick={() => setEditing("time")}
        />
        <SettingsRow
          icon={<RulerIcon size={18} />}
          label="Units"
          value={profile.units === "us" ? "US cups" : "Metric"}
          onClick={() => setEditing("units")}
        />
      </GroupSection>

      <Sheet
        open={editing === "allergies"}
        onClose={close}
        title="Allergies"
        description="Anything picked here never shows up in a plan."
        footer={done}
      >
        <AllergenPickGrid value={profile.allergenAvoid} onChange={(allergenAvoid) => updateProfile({ allergenAvoid })} />
      </Sheet>
      <Sheet
        open={editing === "dislikes"}
        onClose={close}
        title="Foods to skip"
        description="Left out of plans for now. Not a safety rule."
        footer={done}
      >
        <DislikedFoodsPicker value={profile.dislikedFoodIds} onChange={(dislikedFoodIds) => updateProfile({ dislikedFoodIds })} />
      </Sheet>
      <Sheet open={editing === "approach"} onClose={close} title="Feeding approach" footer={done}>
        <ApproachPicker value={profile.feedingApproach} onChange={(feedingApproach) => updateProfile({ feedingApproach })} />
      </Sheet>
      <Sheet open={editing === "diet"} onClose={close} title="Diet" footer={done}>
        <DietStylePicker value={profile.dietStyle} onChange={(dietStyle) => updateProfile({ dietStyle })} />
      </Sheet>
      <Sheet
        open={editing === "time"}
        onClose={close}
        title="Cooking time"
        description="Lunch and dinner pick recipes that fit on busy weeks."
        footer={done}
      >
        <TimeBudgetControl />
      </Sheet>
      <Sheet open={editing === "units"} onClose={close} title="Units" footer={done}>
        <UnitsPicker value={profile.units} onChange={(units) => updateProfile({ units })} />
      </Sheet>
    </>
  );
}

/* Standalone editors, kept for any surface that wants one picker inline. */

export function FeedingApproachCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;
  return <ApproachPicker value={profile.feedingApproach} onChange={(feedingApproach) => updateProfile({ feedingApproach })} />;
}

export function DietStyleCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;
  return <DietStylePicker value={profile.dietStyle} onChange={(dietStyle) => updateProfile({ dietStyle })} />;
}

export function AllergiesCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;
  return <AllergenPickGrid value={profile.allergenAvoid} onChange={(allergenAvoid) => updateProfile({ allergenAvoid })} />;
}

export function UnitsCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;
  return <UnitsPicker value={profile.units} onChange={(units) => updateProfile({ units })} />;
}
