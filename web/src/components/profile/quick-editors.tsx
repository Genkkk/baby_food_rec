"use client";

/**
 * Me §4.7 — the quick editors for feeding approach, diet style, allergies and
 * units. They wrap the same pickers onboarding uses, so there is exactly one
 * version of each control in the product.
 */

import {
  AllergenPickGrid,
  ApproachPicker,
  DietStylePicker,
} from "@/components/onboarding/food-rules";
import { UnitsPicker } from "@/components/onboarding/units-picker";
import { Card, CardTitle } from "@/components/ui/card";
import { useApp } from "@/lib/app-state";

export function FeedingApproachCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  return (
    <Card className="p-5">
      <CardTitle sub="Change anytime">Feeding approach</CardTitle>
      <div className="mt-3">
        <ApproachPicker
          value={profile.feedingApproach}
          onChange={(feedingApproach) => updateProfile({ feedingApproach })}
        />
      </div>
    </Card>
  );
}

export function DietStyleCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  return (
    <Card className="p-5">
      <CardTitle sub="Applies to every plan">Diet style</CardTitle>
      <div className="mt-3">
        <DietStylePicker value={profile.dietStyle} onChange={(dietStyle) => updateProfile({ dietStyle })} />
      </div>
    </Card>
  );
}

export function AllergiesCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  return (
    <Card className="p-5">
      <CardTitle sub="Blocked everywhere, instantly">Known allergies</CardTitle>
      <div className="mt-3">
        <AllergenPickGrid
          value={profile.allergenAvoid}
          onChange={(allergenAvoid) => updateProfile({ allergenAvoid })}
        />
      </div>
    </Card>
  );
}

export function UnitsCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  return (
    <Card className="p-5">
      <CardTitle sub="Recipes always show both">Units</CardTitle>
      <div className="mt-3">
        <UnitsPicker value={profile.units} onChange={(units) => updateProfile({ units })} />
      </div>
    </Card>
  );
}
