"use client";

import { CheckIcon, HeartIcon, MinusIcon, WarningIcon } from "@phosphor-icons/react";
import { SLOT_ORDER, type MealLog, type MealSlot } from "@/lib/domain/types";
import type { DayCell } from "@/lib/domain/tracking";
import { LOG_FACE_LABELS, formatDateShort, slotLabel } from "@/lib/format";
import { cn } from "@/components/ds";

/**
 * The week strip: Monday to Sunday as seven columns. Each column is the
 * day (tap to open it) over four meal marks, breakfast at the top. A logged
 * mark shows how it went; a dashed ring is a meal not logged; future days
 * are quiet and locked. Tapping a logged mark edits that entry.
 */

/** Logged meals are sage (done); how it went is the small glyph inside. */
const MARK: Record<MealLog["amount"], { cls: string; Icon: typeof HeartIcon; weight: "fill" | "bold" }> = {
  loved: { cls: "bg-ok text-fg-inverse", Icon: HeartIcon, weight: "fill" },
  some: { cls: "bg-ok text-fg-inverse", Icon: CheckIcon, weight: "bold" },
  none: { cls: "bg-ok-soft text-ok-fg", Icon: MinusIcon, weight: "bold" },
};

/** An unlogged meal: a small empty dish, seen from above. */
const DISH_DOT = "block rounded-full bg-surface shadow-[inset_0_0_0_1px_rgba(60,40,20,0.08),inset_0_-2px_4px_rgba(60,40,20,0.06)]";

export function WeekStrip({
  days,
  selectedDate,
  onSelect,
}: {
  days: DayCell[];
  selectedDate: string | null;
  /** Open a day; `logId` is set when a logged mark was tapped (edit that entry). */
  onSelect: (date: string, logId?: string) => void;
}) {
  const todayIndex = days.findIndex((d) => d.isToday);

  return (
    <div>
      <div role="group" aria-label="This week" className="grid grid-cols-7 gap-0.5">
        {days.map((day, index) => {
          const future = todayIndex >= 0 && index > todayIndex;
          const logged = SLOT_ORDER.filter((s) => day.logs[s]).length;
          const total = logged + (day.logs.extra ? 1 : 0);
          const countText = future ? "upcoming" : total === 0 ? "nothing logged" : `${total} meal${total === 1 ? "" : "s"} logged`;
          const dd = Number(day.date.split("-")[2]);
          const selected = selectedDate === day.date;

          return (
            <div
              key={day.date}
              role="group"
              aria-label={formatDateShort(day.date)}
              data-today={day.isToday || undefined}
              data-day={day.date}
              className={cn(
                "flex min-w-0 flex-col items-stretch rounded-control pb-1 transition-colors duration-200",
                day.isToday ? "bg-brand-soft" : selected ? "bg-sunken" : "",
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(day.date)}
                disabled={future}
                aria-label={`${formatDateShort(day.date)}: ${countText}`}
                className="flex min-h-12 w-full flex-col items-center justify-center rounded-control transition-colors hover:bg-fg/[0.04] disabled:hover:bg-transparent"
              >
                <span className={cn("t-caption leading-none", day.isToday ? "font-semibold text-brand-fg" : "text-fg-muted")}>
                  {day.weekdayShort.slice(0, 2)}
                </span>
                <span
                  className={cn(
                    "tabular mt-1 flex h-7 min-w-7 items-center justify-center rounded-full px-1 font-heading text-[16px] font-semibold leading-none",
                    day.isToday ? "bg-brand text-fg-inverse" : future ? "text-fg-muted" : "text-fg",
                  )}
                >
                  {dd}
                </span>
              </button>

              {SLOT_ORDER.map((slot) => (
                <SlotMark
                  key={slot}
                  slot={slot}
                  log={day.logs[slot]}
                  future={future}
                  onClick={() => onSelect(day.date, day.logs[slot]?.id)}
                />
              ))}

              <span className="flex h-5 items-center justify-center">
                {!future && day.logs.extra ? (
                  <span className="t-caption rounded-full bg-surface px-1.5 font-semibold leading-4 text-brand-fg shadow-raised">+extra</span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>

      <p className="t-footnote mt-2 text-center text-fg-muted">Tap a meal to log it.</p>
    </div>
  );
}

function SlotMark({ slot, log, future, onClick }: { slot: MealSlot; log: MealLog | undefined; future: boolean; onClick: () => void }) {
  const label = log
    ? `${slotLabel(slot)}: ${LOG_FACE_LABELS[log.amount]}${log.reaction ? ", reaction" : ""}, edit`
    : `${slotLabel(slot)}: not logged`;
  const mark = log ? (log.reaction ? { cls: "bg-warn-soft text-warn", Icon: WarningIcon, weight: "fill" as const } : MARK[log.amount]) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={future}
      aria-label={label}
      title={label}
      // The full column-wide 44px row is the target; the mark is drawn inside it.
      className="group flex min-h-11 w-full items-center justify-center rounded-full disabled:cursor-default"
    >
      {mark ? (
        <span
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-150 ease-out group-hover:scale-105 group-active:scale-95",
            mark.cls,
          )}
        >
          <mark.Icon size={14} weight={mark.weight} aria-hidden />
        </span>
      ) : (
        <span
          aria-hidden
          className={cn(DISH_DOT, "h-6 w-6 transition-transform duration-150", future ? "opacity-50" : "group-hover:scale-110 group-active:scale-95")}
        />
      )}
    </button>
  );
}
