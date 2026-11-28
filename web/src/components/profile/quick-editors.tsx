"use client";

/**
 * Me: quick editors for feeding approach, diet style, allergies and units.
 * One inset grouped list; each row shows the current value and opens a sheet
 * with the same picker onboarding uses, so there is exactly one version of
 * each control in the product. Changes save as you tap.
 */

import { useState } from "react";
import { BowlFoodIcon, ForkKnifeIcon, RulerIcon, ShieldWarningIcon } from "@phosphor-icons/react";
import { AllergenPickGrid, ApproachPicker, DietStylePicker } from "@/components/onboarding/food-rules";
import { UnitsPicker } from "@/components/onboarding/units-picker";
import { Button, Sheet } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, DIET_STYLE_LABELS, type FeedingApproach } from "@/lib/domain/types";
import { GroupSection, SettingsRow } from "./settings-row";

type Editor = "approach" | "diet" | "allergies" | "units";

export const APPROACH_LABEL: Record<FeedingApproach, string> = {
  puree: "Purées",
  blw: "Finger foods",
  mixed: "A bit of both",
};

export function FoodRulesGroup() {
  const { state, updateProfile } = useApp();
  const [editing, setEditing] = useState<Editor | null>(null);
  const profile = state.profile;
  if (!profile) return null;

  const allergies =
    profile.allergenAvoid.length === 0
      ? "None"
      : profile.allergenAvoid.length <= 2
        ? profile.allergenAvoid.map((g) => ALLERGEN_LABELS[g]).join(", ")
        : profile.allergenAvoid.length + " avoided";

  const close = () => setEditing(null);
  const done = (
    <Button block onClick={close}>
      Done
    </Button>
  );

  return (
    <>
      <GroupSection
        title="Food rules"
        footer="Changes apply to the next plan right away. Allergies are blocked everywhere, instantly."
      >
        <SettingsRow
          icon={<ForkKnifeIcon size={18} />}
          label="Feeding approach"
          value={APPROACH_LABEL[profile.feedingApproach]}
          onClick={() => setEditing("approach")}
        />
        <SettingsRow
          icon={<BowlFoodIcon size={18} />}
          label="Diet style"
          value={DIET_STYLE_LABELS[profile.dietStyle]}
          onClick={() => setEditing("diet")}
        />
        <SettingsRow
          icon={<ShieldWarningIcon size={18} />}
          iconTone={profile.allergenAvoid.length > 0 ? "warn" : "neutral"}
          label="Known allergies"
          value={allergies}
          onClick={() => setEditing("allergies")}
        />
        <SettingsRow
          icon={<RulerIcon size={18} />}
          label="Units"
          value={profile.units === "us" ? "US cups" : "Metric"}
          onClick={() => setEditing("units")}
        />
      </GroupSection>

      <Sheet open={editing === "approach"} onClose={close} title="Feeding approach" footer={done}>
        <ApproachPicker value={profile.feedingApproach} onChange={(feedingApproach) => updateProfile({ feedingApproach })} />
      </Sheet>
      <Sheet open={editing === "diet"} onClose={close} title="Diet style" footer={done}>
        <DietStylePicker value={profile.dietStyle} onChange={(dietStyle) => updateProfile({ dietStyle })} />
      </Sheet>
      <Sheet
        open={editing === "allergies"}
        onClose={close}
        title="Known allergies"
        description="Anything picked here never shows up in a plan."
        footer={done}
      >
        <AllergenPickGrid value={profile.allergenAvoid} onChange={(allergenAvoid) => updateProfile({ allergenAvoid })} />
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
