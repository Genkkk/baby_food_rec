"use client";

/**
 * Onboarding step 1 fields (brief §4.8): baby name (optional) + birthday,
 * with a live age and stage line. Shared with Me's edit sheet (§4.7), so the
 * wizard and the profile editor can never drift apart.
 */

import { CakeIcon, CaretDownIcon } from "@phosphor-icons/react";
import { useEffect, useId, useState } from "react";
import { TextField, cn } from "@/components/ds";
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
  if (!value) return "Add a birthday so meals can be planned safely.";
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
      <BirthdayPicker
        value={value.birthDate}
        onChange={(birthDate) => onChange({ ...value, birthDate })}
        error={birthError}
        hint="Used for safe textures, portions and food ages."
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

/* ------------------------------------------------------------------ *
 * Birthday: Month / Day / Year selects. Locale-proof (a native date input
 * shows the OS locale's placeholder, e.g. "yyyy/mm/dd" or "年/月/日") and
 * reads the way a US parent says a date. Emits an ISO yyyy-mm-dd string
 * once all three parts are set, "" until then.
 * ------------------------------------------------------------------ */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function daysIn(year: number, month: number): number {
  // month is 1-12; a missing year falls back to a leap year so Feb 29 stays pickable.
  return new Date(Date.UTC(year || 2024, month, 0)).getUTCDate();
}

function parseIso(iso: string): { y: string; m: string; d: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? { y: String(Number(match[1])), m: String(Number(match[2])), d: String(Number(match[3])) } : { y: "", m: "", d: "" };
}

const SELECT =
  "h-12 w-full appearance-none rounded-control bg-surface pl-3.5 pr-9 text-[16px] text-fg ring-1 ring-inset ring-hairline-strong transition-shadow duration-150 focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-brand aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger";

function Part({
  label,
  value,
  onChange,
  options,
  placeholder,
  invalid,
  describedBy,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  invalid: boolean;
  describedBy?: string;
}) {
  return (
    <div className="relative min-w-0">
      <select
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(SELECT, value === "" && "text-fg-subtle")}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <CaretDownIcon aria-hidden size={16} weight="bold" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
    </div>
  );
}

export function BirthdayPicker({
  value,
  onChange,
  error,
  hint,
}: {
  value: string;
  onChange: (iso: string) => void;
  error?: string | null;
  hint?: string;
}) {
  const id = useId();
  const [parts, setParts] = useState(() => parseIso(value));

  // Follow external changes (e.g. the profile editor loading a saved birthday).
  useEffect(() => {
    const p = parseIso(value);
    if (value !== "") setParts(p);
  }, [value]);

  const thisYear = Number(localIsoDate().slice(0, 4));
  const years: string[] = [];
  for (let y = thisYear; y >= thisYear - 4; y--) years.push(String(y));
  if (parts.y && !years.includes(parts.y)) years.push(parts.y);
  const maxDay = parts.m ? daysIn(Number(parts.y), Number(parts.m)) : 31;

  function update(next: Partial<typeof parts>) {
    const p = { ...parts, ...next };
    if (p.d && p.m && Number(p.d) > daysIn(Number(p.y), Number(p.m))) p.d = "";
    setParts(p);
    onChange(p.y && p.m && p.d ? p.y.padStart(4, "0") + "-" + p.m.padStart(2, "0") + "-" + p.d.padStart(2, "0") : "");
  }

  const described = [hint && !error ? id + "-hint" : null, error ? id + "-error" : null].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="t-footnote mb-1.5 font-semibold text-fg">Birthday</legend>
      {hint && !error ? (
        <p id={id + "-hint"} className="t-footnote -mt-1 mb-0.5 text-fg-subtle">
          {hint}
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] gap-2">
        <Part
          label="Birth month"
          placeholder="Month"
          value={parts.m}
          onChange={(m) => update({ m })}
          options={MONTHS.map((name, i) => ({ value: String(i + 1), label: name }))}
          invalid={!!error}
          describedBy={described}
        />
        <Part
          label="Birth day"
          placeholder="Day"
          value={parts.d}
          onChange={(d) => update({ d })}
          options={Array.from({ length: maxDay }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
          invalid={!!error}
          describedBy={described}
        />
        <Part
          label="Birth year"
          placeholder="Year"
          value={parts.y}
          onChange={(y) => update({ y })}
          options={years.map((y) => ({ value: y, label: y }))}
          invalid={!!error}
          describedBy={described}
        />
      </div>
      {error ? (
        <p id={id + "-error"} role="alert" className="t-footnote font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
