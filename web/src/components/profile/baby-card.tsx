"use client";

/**
 * Me §4.7: the baby hero (initial on a placemat plate, name, age, stage) with an edit
 * sheet that reuses the onboarding step 1–2 fields, so both surfaces stay
 * identical.
 */

import { useState } from "react";
import { Pip } from "@/components/pip/pip";
import { BabyBasicsFields, stageNameFor, validateBirthDate, type BabyBasics } from "@/components/onboarding/baby-basics";
import { FoodRulesFields, type FoodRules } from "@/components/onboarding/food-rules";
import { UnitsPicker } from "@/components/onboarding/units-picker";
import { Button } from "@/components/ui/button";
import { Plate } from "@/components/ui/plate";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";
import { formatAge } from "@/lib/format";

export function BabyCard() {
  const { state } = useApp();
  const [open, setOpen] = useState(false);
  const profile = state.profile;

  if (!profile) return null;

  const initial = (profile.name.trim()[0] ?? "B").toUpperCase();
  const logged = state.logs.length;
  const cleared = state.exposures.filter((e) => e.status === "cleared").length;

  return (
    <>
      <section aria-label="Baby profile" className="relative overflow-hidden rounded-[32px] bg-butter px-5 pb-5 pt-6 text-ink">
        {/* the placemat: a big plate with the initial, Pip peeking at the rim */}
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12">
          <Plate size={210} tone="butter">
            <span className="font-display text-[96px] font-extrabold leading-none tracking-[-0.04em] text-butter-deep/90">
              {initial}
            </span>
          </Plate>
        </div>
        <span aria-hidden className="absolute right-[118px] top-[124px] flex h-12 w-12 items-center justify-center rounded-full bg-paper shadow-card">
          <Pip mood="happy" size={40} />
        </span>

        <div className="relative max-w-[62%]">
          <p className="kicker text-ink/80">At the table</p>
          <h2 className="mt-1 break-words font-display text-[40px] font-extrabold leading-[0.95] tracking-[-0.03em]">
            {profile.name}
          </h2>
          <p className="nums mt-2 text-[15px] font-semibold">{formatAge(profile.birthDate)}</p>
          <p className="mt-0.5 text-[14px] font-semibold text-ink/80">{stageNameFor(profile.birthDate)}</p>
        </div>

        <div className="relative mt-6 flex items-end justify-between gap-3">
          <dl className="flex gap-6">
            <div>
              <dt className="text-[12px] font-semibold text-ink/80">Meals logged</dt>
              <dd className="nums font-display text-[26px] font-extrabold leading-none">{logged}</dd>
            </div>
            <div>
              <dt className="text-[12px] font-semibold text-ink/80">Allergens cleared</dt>
              <dd className="nums font-display text-[26px] font-extrabold leading-none">
                {cleared}
                <span className="text-[15px] text-ink/75">/9</span>
              </dd>
            </div>
          </dl>
          <Button variant="ink" size="sm" onClick={() => setOpen(true)} className="h-11">
            Edit
          </Button>
        </div>
      </section>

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
      <div className="flex flex-col gap-8">
        <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} />
        <FoodRulesFields value={rules} onChange={setRules} />
        <div>
          <h3 className="mb-3 font-display text-[19px] font-bold text-cocoa">Units</h3>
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
