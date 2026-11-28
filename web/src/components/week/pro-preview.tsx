"use client";

import { LockSimpleIcon } from "@phosphor-icons/react";
import { Button, Dish, Section, SectionHeader } from "@/components/ds";
import { SLOT_ORDER } from "@/lib/domain/types";
import { weekdayLongOf, type WeekDay } from "@/lib/domain/week";
import { slotLabel } from "@/lib/format";

/**
 * The free tier's locked days as a real composition: ghosted, blurred meal
 * rows (Monday's own dishes, rotated, so it is her baby's food, not stock
 * art) fading into one unlock card. One CTA, whichever view shows it.
 */

function ghost(ids: string[], i: number): string | null {
  return ids.length > 0 ? ids[i % ids.length] : null;
}

function UnlockCard({ title, body, onUnlock }: { title: string; body: string; onUnlock: () => void }) {
  return (
    <div className="relative flex flex-col items-start gap-1 px-5 pb-5 pt-2 md:px-6 md:pb-6">
      <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand text-fg-inverse shadow-raised">
        <LockSimpleIcon size={18} weight="bold" aria-hidden />
      </span>
      <p className="t-headline text-fg">{title}</p>
      <p className="t-callout max-w-[46ch] text-fg-muted">{body}</p>
      <Button className="mt-3" onClick={onUnlock}>
        Unlock with Pro
      </Button>
    </div>
  );
}

const FADE = "pointer-events-none absolute inset-0 bg-linear-to-b from-surface/10 via-surface/85 to-surface";

/** Below Monday: Tuesday to Sunday, ghosted, with the one unlock card. */
export function ProWeekPreview({ days, ghostIds, onUnlock }: { days: WeekDay[]; ghostIds: string[]; onUnlock: () => void }) {
  return (
    <Section aria-labelledby="week-pro">
      <SectionHeader id="week-pro" title="The rest of the week" description={days.length + " more days, planned with Pro"} />
      <div className="relative overflow-hidden rounded-panel bg-surface shadow-raised">
        <ul aria-hidden className="select-none divide-y divide-hairline">
          {days.map((d, i) => (
            <li key={d.date} className="flex items-center gap-3 px-4 py-2.5 md:px-5">
              <span className="t-footnote w-9 shrink-0 font-semibold text-fg-subtle">{d.weekday}</span>
              <span className="flex flex-1 items-center gap-2 opacity-75 blur-[2.5px]">
                {SLOT_ORDER.map((slot, k) => (
                  <Dish key={slot} recipeId={ghost(ghostIds, i + k + 1)} size={40} tone={slot} />
                ))}
                <span className="ml-2 hidden h-3 flex-1 rounded-full bg-sunken sm:block" />
              </span>
            </li>
          ))}
        </ul>
        <div aria-hidden className={FADE} />
        <div className="absolute inset-x-0 bottom-0">
          <UnlockCard
            title="Plan all seven days"
            body="Monday is your free preview. Pro plans the whole week, keeps one shopping list and sets up a weekend batch cook."
            onUnlock={onUnlock}
          />
        </div>
      </div>
    </Section>
  );
}

/** A locked day selected in the picker: its four slots ghosted, then the unlock card. */
export function ProDayPreview({ day, ghostIds, onUnlock }: { day: WeekDay; ghostIds: string[]; onUnlock: () => void }) {
  const name = weekdayLongOf(day.date);
  const offset = Number(day.date.slice(8));
  return (
    <div className="relative overflow-hidden rounded-panel bg-surface shadow-raised">
      <ul aria-label={name + " meals, available with Pro"} className="divide-y divide-hairline">
        {SLOT_ORDER.map((slot, k) => (
          <li key={slot} className="flex min-h-[76px] items-center gap-3 px-4 py-3">
            <span aria-hidden className="opacity-75 blur-[2.5px]">
              <Dish recipeId={ghost(ghostIds, offset + k)} size={56} tone={slot} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-footnote block font-semibold text-fg-subtle">{slotLabel(slot)}</span>
              <span aria-hidden className="mt-1.5 block h-3 w-36 rounded-full bg-sunken" />
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className={FADE} />
      <div className="absolute inset-x-0 bottom-0">
        <UnlockCard
          title={name + " is planned with Pro"}
          body="Pro plans every day of the week from what's safe for your baby, with one shopping list for all of it."
          onUnlock={onUnlock}
        />
      </div>
    </div>
  );
}
