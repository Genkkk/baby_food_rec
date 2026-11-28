/**
 * DaycareSettings (TT-10) — the Me-section card for daycare weeks: which
 * weekdays the baby is at daycare, whether the classroom is nut-free, and
 * who handles lunch. With no days picked the whole config clears to null.
 */

"use client";

import { Card, CardTitle, Segmented, Toggle } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";

/** Display order Mon–Sun; values are JS weekday indexes (0 = Sun … 6 = Sat). */
const WEEKDAYS: { day: number; label: string }[] = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

type Lunch = "packed" | "daycare";

export function DaycareSettings() {
  const app = useApp();
  if (!app.hydrated) return null;

  const daycare = app.daycare;
  const days = daycare?.days ?? [];
  const nutFree = daycare?.nutFree ?? false;
  const lunch: Lunch = daycare?.lunch ?? "packed";
  const hasDays = days.length > 0;

  const write = (next: { days: number[]; nutFree: boolean; lunch: Lunch } | null) => {
    app.setDaycare(next);
    track("daycare_set", { days: next ? next.days.length : 0 });
  };

  const toggleDay = (day: number) => {
    const nextDays = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
    // No days left → the whole daycare config clears (spec TT-10).
    write(nextDays.length > 0 ? { days: nextDays, nutFree, lunch } : null);
  };

  return (
    <Card className="p-4">
      <CardTitle sub="Someone else feeds lunch">Daycare weeks</CardTitle>
      <p className="mt-1.5 text-[13px] leading-relaxed text-cocoa-soft">
        Pick the days your baby is at daycare — lunch cards on those days get pack notes instead of
        cook-now ones.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {WEEKDAYS.map(({ day, label }) => {
          const on = days.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              onClick={() => toggleDay(day)}
              className={
                "min-h-11 min-w-11 rounded-full px-3.5 font-display text-[14px] font-bold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] " +
                (on
                  ? "bg-ink text-cream"
                  : "bg-paper text-cocoa-soft ring-1 ring-line-strong hover:text-cocoa")
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className={"mt-4 " + (hasDays ? "" : "pointer-events-none opacity-60")}>
        <Toggle
          checked={nutFree}
          onChange={(v) => write({ days, nutFree: v, lunch })}
          label="Nut-free classroom"
          hint="Pip keeps peanut and tree nuts off daycare-day plans."
        />
      </div>

      <div className={"mt-4 " + (hasDays ? "" : "pointer-events-none opacity-60")}>
        <p className="mb-1.5 text-[13px] font-bold text-cocoa-soft">Lunch</p>
        <Segmented
          options={[
            { value: "packed" as Lunch, label: "I pack it" },
            { value: "daycare" as Lunch, label: "Daycare provides" },
          ]}
          value={lunch}
          onChange={(v) => write({ days, nutFree, lunch: v })}
          ariaLabel="Who provides lunch on daycare days"
        />
        {!hasDays ? (
          <p className="mt-1.5 text-[12px] text-cocoa-faint">
            Pick daycare days first — these apply on those days.
          </p>
        ) : null}
      </div>
    </Card>
  );
}
