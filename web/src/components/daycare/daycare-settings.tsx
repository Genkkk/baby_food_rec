/**
 * DaycareSettings (TT-10): the Settings group for daycare weeks. Which weekdays the
 * baby is at daycare, whether the classroom is nut-free, and who handles
 * lunch. With no days picked the whole config clears to null, and the two
 * day-dependent settings are disabled until a day is picked.
 */

"use client";

import { Chip, Segmented, Switch, cn } from "@/components/ds";
import { GroupSection } from "@/components/profile/settings-row";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";

/** Display order Mon to Sun; values are JS weekday indexes (0 = Sun, 6 = Sat). */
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
    // No days left: the whole daycare config clears (spec TT-10).
    write(nextDays.length > 0 ? { days: nextDays, nutFree, lunch } : null);
  };

  return (
    <GroupSection
      title="Daycare"
      footer="Daycare feeds lunch? On those days we show what to pack, or a reminder to log what daycare served."
    >
      <li className="px-4 py-3.5">
        <p className="t-body-strong text-fg" id="daycare-days-label">
          Daycare days
        </p>
        <p className="t-footnote mt-0.5 text-fg-muted">Pick the days your baby is at daycare.</p>
        <div role="group" aria-labelledby="daycare-days-label" className="mt-3 flex flex-wrap gap-2">
          {WEEKDAYS.map(({ day, label }) => (
            <Chip key={day} selected={days.includes(day)} onClick={() => toggleDay(day)} className="min-w-[3.25rem] justify-center">
              {label}
            </Chip>
          ))}
        </div>
      </li>

      <li>
        {/* Disabled only while no day is picked: then the labels go muted, the controls dim and say why. */}
        <fieldset disabled={!hasDays} className="m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">Daycare day settings</legend>
          <div className="flex min-h-14 items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className={cn("t-body-strong block", hasDays ? "text-fg" : "text-fg-muted")}>Nut-free classroom</span>
              <span className="t-footnote mt-0.5 block text-fg-muted">
                {hasDays ? "Peanut and tree nuts stay off daycare-day lunches." : "Pick daycare days first."}
              </span>
            </span>
            <Switch
              checked={nutFree}
              onChange={(v) => write({ days, nutFree: v, lunch })}
              label="Nut-free classroom"
              disabled={!hasDays}
            />
          </div>
          <div className="border-t border-hairline px-4 py-3.5">
            <p className={cn("t-body-strong mb-2.5", hasDays ? "text-fg" : "text-fg-muted")}>Lunch</p>
            <div className={cn(!hasDays && "opacity-45")}>
              <Segmented<Lunch>
                options={[
                  { value: "packed", label: "I pack it" },
                  { value: "daycare", label: "Daycare provides" },
                ]}
                value={lunch}
                onChange={(v) => write({ days, nutFree, lunch: v })}
                label="Who provides lunch on daycare days"
              />
            </div>
            {!hasDays ? <p className="t-footnote mt-2 text-fg-muted">Pick daycare days first.</p> : null}
          </div>
        </fieldset>
      </li>
    </GroupSection>
  );
}
