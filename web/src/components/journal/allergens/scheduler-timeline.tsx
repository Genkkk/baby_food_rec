"use client";

import { buildScheduler, nextToIntroduce, type SchedulerDay } from "@/lib/domain/allergens";
import type { AllergenExposure, AllergenGroup } from "@/lib/domain/types";
import { localIsoDate } from "@/lib/domain/tracking";
import { weekdayShort } from "@/lib/format";
import { Badge, SectionHeader, cn } from "@/components/ds";
import { shortAllergenLabel as label } from "./allergen-grid";

const monthName = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "long" });

/**
 * A 14-day introduction timeline (US-26): one new group per available day
 * in priority order (the pediatrician's order when set) plus maintenance
 * servings for cleared groups. Free for everyone.
 */
export function SchedulerTimeline({
  exposures,
  avoid,
  order = null,
}: {
  exposures: AllergenExposure[];
  avoid: AllergenGroup[];
  /** The stored pediatrician order (TT-15), so the timeline introduces that group first. */
  order?: readonly AllergenGroup[] | null;
}) {
  const today = localIsoDate();
  const days = buildScheduler(exposures, avoid, today, 14, order);
  const hasPending = nextToIntroduce(exposures, avoid) !== null;

  const row = (d: SchedulerDay) => {
    const dd = Number(d.date.split("-")[2]);
    const isToday = d.date === today;
    return (
      <li key={d.date} className="flex min-h-14 items-center gap-3 px-4 py-2">
        <span className="flex w-10 shrink-0 flex-col items-center">
          <span className={cn("t-caption leading-none", isToday ? "font-semibold text-brand" : "text-fg-muted")}>
            {isToday ? "Today" : weekdayShort(d.date)}
          </span>
          <span className="tabular mt-1 font-heading text-[18px] font-semibold leading-none text-fg">{dd}</span>
          <span className="sr-only">{monthName(d.date)}</span>
        </span>
        <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", d.introduce ? "bg-brand" : "bg-fg/15")} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {d.introduce ? (
            <span className="t-body-strong text-fg">New: {label(d.introduce)}</span>
          ) : (
            <span className="t-callout text-fg-muted">{hasPending ? "Keep watching" : "No new group"}</span>
          )}
          {d.maintenance.map((g, i) => (
            <Badge key={g + i} tone="ok">
              Keep: {label(g).toLowerCase()}
            </Badge>
          ))}
        </span>
      </li>
    );
  };

  return (
    <section aria-labelledby="scheduler-heading">
      <SectionHeader id="scheduler-heading" title="14-day introduction plan" description="Two weeks ahead, one new group at a time" />
      <div className="overflow-hidden rounded-panel bg-surface shadow-raised" data-testid="scheduler">
        <ul className="divide-y divide-hairline">
          {days.flatMap((d, i) => {
            const month = d.date.slice(0, 7);
            // A month marker above the first day and wherever the plan crosses into a new month.
            const marker =
              i === 0 || month !== days[i - 1].date.slice(0, 7) ? (
                <li key={"m-" + month} aria-hidden className="t-footnote bg-sunken/60 px-4 py-1.5 font-semibold text-fg-muted">
                  {monthName(d.date)}
                </li>
              ) : null;
            return marker ? [marker, row(d)] : [row(d)];
          })}
        </ul>
      </div>
    </section>
  );
}
