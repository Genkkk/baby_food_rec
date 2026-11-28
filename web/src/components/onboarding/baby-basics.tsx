"use client";

/**
 * Onboarding step 1 fields (brief §4.8): baby name (optional) + birthday,
 * with a live age and stage line. Shared with Me's edit sheet (§4.7), so the
 * wizard and the profile editor can never drift apart.
 */

import { CakeIcon } from "@phosphor-icons/react";
import { TextField } from "@/components/ds";
import { formatAge } from "@/lib/format";
import { ageInMonths, stageForAge } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";

export interface BabyBasics {
  name: string;
  birthDate: string;
}

export const EMPTY_BABY_BASICS: BabyBasics = { name: "", birthDate: "" };

/** Inline validation for the one field that can't be skipped. */
export function validateBirthDate(value: string): string | null {
  if (!value) return "Add a birthday so Pip can plan safely.";
  if (value > localIsoDate()) return "Birth date can't be in the future";
  return null;
}

/** Stage name for any age: domain stages start at 6 months, so pad the edges. */
export function stageNameFor(birthDate: string): string {
  const age = ageInMonths(birthDate);
  if (age < 6) return "Not started yet";
  return stageForAge(age)?.name ?? "Big-kid table";
}

export function BabyBasicsFields({
  value,
  onChange,
  attempted = false,
}: {
  value: BabyBasics;
  onChange: (next: BabyBasics) => void;
  /** Show the "required" error even before the field was touched (Next pressed). */
  attempted?: boolean;
}) {
  const birthError = attempted || value.birthDate !== "" ? validateBirthDate(value.birthDate) : null;
  const birthOk = value.birthDate !== "" && birthError === null;
  const age = birthOk ? ageInMonths(value.birthDate) : null;

  return (
    <div className="flex flex-col gap-5">
      <TextField
        label="Baby's name"
        optional
        placeholder="First name or nickname"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
        autoComplete="off"
        maxLength={30}
        enterKeyHint="next"
      />
      <TextField
        label="Birthday"
        type="date"
        value={value.birthDate}
        max={localIsoDate()}
        onChange={(e) => onChange({ ...value, birthDate: e.target.value })}
        error={birthError}
        hint={birthError ? undefined : "Used for safe textures, portions and food ages."}
      />
      <div aria-live="polite">
        {birthOk && age !== null ? (
          <div className="flex items-center gap-3.5 rounded-panel bg-brand-soft px-4 py-3.5 motion-safe:animate-enter">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
              <CakeIcon size={22} weight="fill" />
            </span>
            <div className="min-w-0">
              <p className="t-body-strong tabular text-fg">
                {formatAge(value.birthDate)} <span className="font-medium text-brand-fg">· {stageNameFor(value.birthDate)}</span>
              </p>
              {age < 4 ? (
                <p className="t-footnote mt-0.5 text-fg-muted">Under 4 months. Readiness signs come next.</p>
              ) : age < 6 ? (
                <p className="t-footnote mt-0.5 text-fg-muted">First tastes usually start around 6 months. We&apos;ll keep it gentle.</p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
