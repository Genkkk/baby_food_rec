import { Lock } from "lucide-react";
import { buildScheduler, nextToIntroduce } from "@/lib/domain/allergens";
import type { AllergenExposure, AllergenGroup } from "@/lib/domain/types";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatDateShort } from "@/lib/format";
import { Button, Card, Chip, SectionTitle, Sticker } from "@/components/ui";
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

  const row = (d: (typeof days)[number]) => (
    <li key={d.date} className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream px-3 py-2">
      <span className="nums w-[76px] shrink-0 text-[12px] font-bold text-cocoa-soft">{formatDateShort(d.date)}</span>
      {d.introduce ? (
        <Sticker tone="lilac" rotate={-1}>
          New: {label(d.introduce)}
        </Sticker>
      ) : (
        <span className="text-[12px] font-bold text-cocoa-faint">{hasPending ? "watch day" : "—"}</span>
      )}
      <span className="flex flex-wrap gap-1">
        {d.maintenance.map((g, i) => (
          <Chip key={g + i} tone="mint">
            keep: {label(g).toLowerCase()}
          </Chip>
        ))}
      </span>
    </li>
  );

  return (
    <section aria-labelledby="scheduler-heading">
      <SectionTitle action={!isPro ? <Sticker tone="butter" rotate={3}>Pro</Sticker> : undefined}>
        <span id="scheduler-heading">14-day introduction plan</span>
      </SectionTitle>
      <Card className="p-3" data-testid="scheduler">
        <ul className="flex flex-col gap-1.5">{visible.map(row)}</ul>
        {!isPro ? (
          <>
            <div className="relative mt-1.5">
              <ul className="flex flex-col gap-1.5 blur-[3px] select-none" aria-hidden>
                {days.slice(3, 6).map(row)}
              </ul>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream/70">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-paper shadow-sticker">
                  <Lock className="h-4 w-4 text-cocoa-soft" />
                </span>
                <Button variant="primary" onClick={onUnlock}>
                  Unlock with Pro
                </Button>
              </div>
            </div>
            <p className="mt-2 text-[12px] text-cocoa-faint">
              One new group every other day, with cleared groups kept in rotation. Tracking stays free.
            </p>
          </>
        ) : null}
      </Card>
    </section>
  );
}

