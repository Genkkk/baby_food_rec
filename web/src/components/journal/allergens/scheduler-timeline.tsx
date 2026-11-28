"use client";

import { LockSimpleIcon } from "@phosphor-icons/react";
import { buildScheduler, nextToIntroduce, type SchedulerDay } from "@/lib/domain/allergens";
import type { AllergenExposure, AllergenGroup } from "@/lib/domain/types";
import { localIsoDate } from "@/lib/domain/tracking";
import { weekdayShort } from "@/lib/format";
import { Badge, Button, SectionHeader, cn } from "@/components/ds";
import { shortAllergenLabel as label } from "./allergen-grid";

/**
 * Pro: a 14-day introduction timeline (US-26), one new group per available
 * day in priority order (the pediatrician's order when set) plus
 * maintenance servings for cleared groups. Free users see the first days,
 * a blurred preview and the way to Pro. Tracking itself is always free.
 */
export function SchedulerTimeline({
  exposures,
  avoid,
  isPro,
  order = null,
  onUnlock,
}: {
  exposures: AllergenExposure[];
  avoid: AllergenGroup[];
  isPro: boolean;
  /** The stored pediatrician order (TT-15), so the timeline introduces that group first. */
  order?: readonly AllergenGroup[] | null;
  onUnlock: () => void;
}) {
  const today = localIsoDate();
  const days = buildScheduler(exposures, avoid, today, 14, order);
  const hasPending = nextToIntroduce(exposures, avoid) !== null;
  const visible = isPro ? days : days.slice(0, 3);

  const row = (d: SchedulerDay) => {
    const dd = Number(d.date.split("-")[2]);
    const isToday = d.date === today;
    return (
      <li key={d.date} className="flex min-h-14 items-center gap-3 px-4 py-2">
        <span className="flex w-10 shrink-0 flex-col items-center">
          <span className={cn("t-caption leading-none", isToday ? "font-semibold text-brand" : "text-fg-subtle")}>
            {isToday ? "Today" : weekdayShort(d.date)}
          </span>
          <span className="tabular mt-1 font-heading text-[18px] font-semibold leading-none text-fg">{dd}</span>
        </span>
        <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", d.introduce ? "bg-brand" : "bg-fg/15")} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {d.introduce ? (
            <span className="t-body-strong text-fg">New: {label(d.introduce)}</span>
          ) : (
            <span className="t-callout text-fg-subtle">{hasPending ? "Watch day" : "No new group"}</span>
          )}
          {d.maintenance.map((g, i) => (
            <Badge key={g + i} tone="brand">
              Keep: {label(g).toLowerCase()}
            </Badge>
          ))}
        </span>
      </li>
    );
  };

  return (
    <section aria-labelledby="scheduler-heading">
      <div className="flex items-start justify-between gap-3">
        <SectionHeader id="scheduler-heading" title="14-day introduction plan" description="Two weeks ahead, one new group at a time" />
        {!isPro ? <Badge tone="warn" className="mt-1">Pro</Badge> : null}
      </div>
      <div className="overflow-hidden rounded-panel bg-surface shadow-raised" data-testid="scheduler">
        <ul className="divide-y divide-hairline">{visible.map(row)}</ul>
        {!isPro ? (
          <>
            <div className="relative">
              <ul className="pointer-events-none select-none divide-y divide-hairline border-t border-hairline blur-[3px]" aria-hidden>
                {days.slice(3, 6).map(row)}
              </ul>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface/70">
                <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-sunken text-fg">
                  <LockSimpleIcon size={18} weight="bold" />
                </span>
                <Button variant="secondary" onClick={onUnlock}>
                  Unlock with Pro
                </Button>
              </div>
            </div>
            <p className="t-footnote border-t border-hairline px-4 py-3 text-fg-subtle">
              One new group every other day, with cleared groups kept in rotation. Tracking stays free.
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
