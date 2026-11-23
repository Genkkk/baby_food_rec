"use client";

/**
 * Me §4.7 — the baby card (Pip avatar, name, age, stage sticker) with an edit
 * sheet that reuses the onboarding step 1–2 fields, so both surfaces stay
 * identical.
 */

import { useState } from "react";
import { Pip } from "@/components/pip/pip";
import { BabyBasicsFields, stageNameFor, validateBirthDate, type BabyBasics } from "@/components/onboarding/baby-basics";
import { FoodRulesFields, type FoodRules } from "@/components/onboarding/food-rules";
import { UnitsPicker } from "@/components/onboarding/units-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sticker } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";
import { formatAge } from "@/lib/format";

export function BabyCard() {
  const { state } = useApp();
  const [open, setOpen] = useState(false);
  const profile = state.profile;

  if (!profile) return null;

  return (
    <>
      <Card className="flex items-center gap-4 p-5">
        <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full border-2 border-butter bg-butter-soft">
          <Pip mood="happy" size={60} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[24px] font-extrabold leading-tight text-cocoa">
            {profile.name}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="nums text-[13px] font-bold text-cocoa-soft">{formatAge(profile.birthDate)}</span>
            <Sticker tone="butter">{stageNameFor(profile.birthDate)}</Sticker>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          Edit
        </Button>
      </Card>

      {open ? <BabyEditSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function BabyEditSheet({ onClose }: { onClose: () => void }) {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  const [basics, setBasics] = useState<BabyBasics>({
    name: profile?.name ?? "",
    birthDate: profile?.birthDate ?? "",
  });
  const [rules, setRules] = useState<FoodRules>({
    feedingApproach: profile?.feedingApproach ?? "mixed",
    dietStyle: profile?.dietStyle ?? "none",
    allergenAvoid: profile?.allergenAvoid ?? [],
  });
  const [units, setUnits] = useState<BabyProfile["units"]>(profile?.units ?? "us");
  const [attempted, setAttempted] = useState(false);

  const valid = validateBirthDate(basics.birthDate) === null;

  function save() {
    setAttempted(true);
    if (!valid || !profile) return;
    updateProfile({
      name: basics.name.trim() || profile.name,
      birthDate: basics.birthDate,
      feedingApproach: rules.feedingApproach,
      dietStyle: rules.dietStyle,
      allergenAvoid: rules.allergenAvoid,
      units,
    });
    onClose();
  }

  return (
    <Sheet open onClose={onClose} title="Edit profile">
      <div className="flex flex-col gap-5">
        <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} />
        <FoodRulesFields value={rules} onChange={setRules} />
        <div>
          <h3 className="mb-2 font-display text-[15px] font-bold text-cocoa">Units</h3>
          <UnitsPicker value={units} onChange={setUnits} />
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!valid} onClick={save}>
          Save changes
        </Button>
      </div>
    </Sheet>
  );
}
