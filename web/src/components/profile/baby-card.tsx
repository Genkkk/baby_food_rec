"use client";

/**
 * Me: the baby card. Initial avatar, name, age and feeding stage, two quiet
 * numbers, and an Edit sheet for name and birthday that reuses the onboarding
 * fields, so both surfaces stay identical. Food rules and units have their
 * own quick editors further down the page.
 */

import { useState } from "react";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { BabyBasicsFields, stageNameFor, validateBirthDate, type BabyBasics } from "@/components/onboarding/baby-basics";
import { Button, Panel, Sheet, Stat } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { formatAge } from "@/lib/format";

export function BabyCard() {
  const { state } = useApp();
  const [open, setOpen] = useState(false);
  const profile = state.profile;

  if (!profile) return null;

  const name = profile.name.trim() || "Baby";
  const initial = name[0].toUpperCase();
  const logged = state.logs.length;
  const cleared = state.exposures.filter((e) => e.status === "cleared").length;

  return (
    <>
      <Panel as="section" aria-label="Baby profile">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-soft font-heading text-[28px] font-semibold text-brand-fg"
          >
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="t-headline break-words text-fg">{name}</h2>
            <p className="t-callout tabular mt-0.5 text-fg-muted">{formatAge(profile.birthDate)}</p>
            <p className="t-footnote text-fg-subtle">{stageNameFor(profile.birthDate)}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<PencilSimpleIcon size={16} aria-hidden />}
            onClick={() => setOpen(true)}
            aria-label={"Edit " + name + "'s name and birthday"}
          >
            Edit
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4">
          <Stat value={logged} label="Meals logged" />
          <Stat
            value={
              <>
                {cleared}
                <span className="text-[1rem] text-fg-subtle">/9</span>
              </>
            }
            label="Allergens cleared"
          />
        </div>
      </Panel>

      {open ? <BabyEditSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function BabyEditSheet({ onClose }: { onClose: () => void }) {
  const { state, updateProfile } = useApp();
  const profile = state.profile;
  const [basics, setBasics] = useState<BabyBasics>({
    name: profile?.name ?? "",
    birthDate: profile?.birthDate ?? "",
  });
  const [attempted, setAttempted] = useState(false);

  const valid = validateBirthDate(basics.birthDate) === null;

  function save() {
    setAttempted(true);
    if (!valid || !profile) return;
    updateProfile({ name: basics.name.trim() || profile.name, birthDate: basics.birthDate });
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Edit profile"
      description="Age sets textures, portions and which foods are safe yet."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!valid} onClick={save}>
            Save changes
          </Button>
        </div>
      }
    >
      <BabyBasicsFields value={basics} onChange={setBasics} attempted={attempted} />
    </Sheet>
  );
}
