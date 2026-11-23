"use client";

/**
 * Onboarding step 1 fields (brief §4.8): baby name (optional) + birthday,
 * with a live age/stage sticker. Shared with Me's edit sheet (§4.7), so the
 * wizard and the profile editor can never drift apart.
 */

import { Sticker } from "@/components/ui/chip";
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
    <div className="flex flex-col gap-4">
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
        <div className="flex flex-col gap-1.5" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <Sticker tone="sky" className="animate-pop nums">
              {formatAge(value.birthDate)}
            </Sticker>
            <Sticker tone="butter" rotate={2} className="animate-pop">
              {stageNameFor(value.birthDate)}
            </Sticker>
          </div>
          {age < 4 ? (
            <p className="text-[12px] leading-relaxed text-cocoa-soft">
              Under 4 months — we&apos;ll talk readiness signs on the next screen.
            </p>
          ) : age < 6 ? (
            <p className="text-[12px] leading-relaxed text-cocoa-soft">
              First tastes usually start around 6 months — we&apos;ll keep it gentle.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
