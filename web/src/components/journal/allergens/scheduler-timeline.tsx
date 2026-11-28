import { Lock } from "lucide-react";
import { buildScheduler, nextToIntroduce } from "@/lib/domain/allergens";
import type { AllergenExposure, AllergenGroup } from "@/lib/domain/types";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatDateShort } from "@/lib/format";
import { Button, Chip, SectionTitle } from "@/components/ui";
import { shortAllergenLabel } from "./allergen-grid";

const label = shortAllergenLabel;

/**
 * Pro: a 14-day introduction timeline (US-26) — one new group per available
 * day in priority order plus maintenance servings for cleared groups. Free
 * users see the first days, a blurred preview and the way to Pro.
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

  const row = (d: (typeof days)[number]) => {
    const [, , dd] = d.date.split("-");
    return (
      <li key={d.date} className="flex min-h-[52px] items-center gap-3 py-2">
        <span className="flex w-11 shrink-0 flex-col items-center">
          <span className="kicker leading-none text-cocoa-faint">{formatDateShort(d.date).split(",")[0]}</span>
          <span className="nums mt-1 font-display text-[18px] font-extrabold leading-none text-cocoa">{Number(dd)}</span>
        </span>
        <span
          aria-hidden
          className={"h-2.5 w-2.5 shrink-0 rounded-full " + (d.introduce ? "bg-lilac-deep" : "bg-cocoa/15")}
        />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {d.introduce ? (
            <span className="font-display text-[15px] font-bold text-lilac-deep">New: {label(d.introduce)}</span>
          ) : (
            <span className="text-[13px] font-semibold text-cocoa-faint">{hasPending ? "watch day" : "—"}</span>
          )}
          {d.maintenance.map((g, i) => (
            <Chip key={g + i} tone="mint">
              keep: {label(g).toLowerCase()}
            </Chip>
          ))}
        </span>
      </li>
    );
  };

  return (
    <section aria-labelledby="scheduler-heading">
      <SectionTitle kicker="Two weeks ahead" action={!isPro ? <Chip tone="butter">Pro</Chip> : undefined}>
        <span id="scheduler-heading">14-day introduction plan</span>
      </SectionTitle>
      <div className="rounded-card bg-paper px-4 py-2 shadow-card" data-testid="scheduler">
        <ul className="flex flex-col divide-y divide-line">{visible.map(row)}</ul>
        {!isPro ? (
          <>
            <div className="relative">
              <ul className="flex select-none flex-col divide-y divide-line border-t border-line blur-[3px]" aria-hidden>
                {days.slice(3, 6).map(row)}
              </ul>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-paper/60">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-cream">
                  <Lock className="h-4 w-4" aria-hidden />
                </span>
                <Button variant="ink" onClick={onUnlock}>
                  Unlock with Pro
                </Button>
              </div>
            </div>
            <p className="pb-2 pt-1 text-[13px] text-cocoa-soft">
              One new group every other day, with cleared groups kept in rotation. Tracking stays free.
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
