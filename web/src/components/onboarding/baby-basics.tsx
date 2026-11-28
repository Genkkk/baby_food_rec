"use client";

/**
 * Onboarding step 1 fields (brief §4.8): baby name (optional) + birthday,
 * with a live age/stage sticker. Shared with Me's edit sheet (§4.7), so the
 * wizard and the profile editor can never drift apart.
 */

import { TextInput } from "@/components/ui/inputs";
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

/** Stage name for any age — domain stages start at 6 months, so pad the edges. */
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
      <TextInput
        label="Baby's name (optional)"
        placeholder="Baby's name"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
        autoComplete="given-name"
        maxLength={30}
        enterKeyHint="next"
      />
      <TextInput
        label="Birthday"
        type="date"
        value={value.birthDate}
        max={localIsoDate()}
        onChange={(e) => onChange({ ...value, birthDate: e.target.value })}
        error={birthError}
        hint={birthError ? undefined : "Pip uses the birthday for safe textures and portions."}
      />
      {birthOk && age !== null ? (
        <div className="flex items-center gap-4 rounded-card bg-butter-soft px-4 py-3.5 animate-pop-in" aria-live="polite">
          <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-butter font-display text-[20px] font-extrabold text-ink">
            {age}
          </span>
          <div className="min-w-0">
            <p className="nums font-display text-[19px] font-bold leading-tight text-cocoa">{formatAge(value.birthDate)}</p>
            <p className="text-[13px] font-semibold text-butter-deep">{stageNameFor(value.birthDate)}</p>
            {age < 4 ? (
              <p className="mt-1 text-[13px] leading-snug text-cocoa-soft">
                Under 4 months. We&apos;ll talk readiness signs on the next screen.
              </p>
            ) : age < 6 ? (
              <p className="mt-1 text-[13px] leading-snug text-cocoa-soft">
                First tastes usually start around 6 months. We&apos;ll keep it gentle.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
