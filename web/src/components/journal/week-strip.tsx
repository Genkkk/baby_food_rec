"use client";

import { SLOT_ORDER, type MealLog, type MealSlot } from "@/lib/domain/types";
import type { DayCell } from "@/lib/domain/tracking";
import { LOG_FACE_LABELS, formatDateShort, slotLabel } from "@/lib/format";
import { LogFace } from "./art";

/**
 * The Journal's week strip: Monday–Sunday of the current week, four slot
 * cells per day with stamped faces, today ringed. A logged cell opens that
 * entry for editing; an empty cell (or the day heading) opens the day.
 */
const FACE_TONE: Record<MealLog["amount"], string> = {
  loved: "border-berry bg-berry-soft",
  some: "border-butter bg-butter-soft",
  none: "border-sky bg-sky-soft",
};

export function WeekStrip({
  days,
  selectedDate,
  onSelect,
}: {
  days: DayCell[];
  selectedDate: string | null;
  /** Open a day; `logId` is set when a logged cell was tapped (edit that entry). */
  onSelect: (date: string, logId?: string) => void;
}) {
  const todayIndex = days.findIndex((d) => d.isToday);

  return (
    <div role="grid" aria-label="This week" className="grid grid-cols-7 gap-1.5">
      {days.map((day, index) => {
        const future = todayIndex >= 0 && index > todayIndex;
        const logged = SLOT_ORDER.filter((s) => day.logs[s]).length;
        const total = logged + (day.logs.extra ? 1 : 0);
        const countText = future
          ? "upcoming"
          : total === 0
            ? "nothing logged"
            : `${total} meal${total === 1 ? "" : "s"} logged`;
        const [, mm, dd] = day.date.split("-");

        return (
          <div
            key={day.date}
            role="column"
            aria-label={formatDateShort(day.date)}
            data-today={day.isToday || undefined}
            className={
              "flex flex-col items-center gap-1.5 rounded-card p-1.5 transition-colors " +
              (day.isToday
                ? "bg-butter-soft ring-[3px] ring-peach"
                : selectedDate === day.date
                  ? "bg-paper ring-[3px] ring-peach/50"
                  : future
                    ? "opacity-70"
                    : "")
            }
          >
            <button
              type="button"
              onClick={() => onSelect(day.date)}
              disabled={future}
              aria-disabled={future}
              aria-label={`${formatDateShort(day.date)} — ${countText}`}
              className="flex min-h-11 w-full flex-col items-center justify-center rounded-2xl px-1 py-1 hover:bg-paper/70 disabled:hover:bg-transparent"
            >
              <span className="text-[12px] font-bold leading-none text-cocoa-soft">{day.weekdayShort}</span>
              <span className="nums mt-0.5 font-display text-[18px] font-extrabold leading-none text-cocoa">{Number(dd)}</span>
              <span className="sr-only">{mm}</span>
            </button>

            <div className="flex w-full flex-col gap-1">
              {SLOT_ORDER.map((slot) => (
                <SlotCell
                  key={slot}
                  slot={slot}
                  log={day.logs[slot]}
                  future={future}
                  onClick={() => onSelect(day.date, day.logs[slot]?.id)}
                />
              ))}
            </div>

            <div className="flex h-4 items-center">
              {future ? null : total === 0 ? (
                <span className="text-[10px] font-bold leading-none text-cocoa-faint">—</span>
              ) : day.logs.extra ? (
                <span className="rounded-full bg-lilac-soft px-1.5 text-[10px] font-extrabold leading-4 text-lilac-deep">+extra</span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SlotCell({ slot, log, future, onClick }: { slot: MealSlot; log: MealLog | undefined; future: boolean; onClick: () => void }) {
  const label = log
    ? `${slotLabel(slot)}: ${LOG_FACE_LABELS[log.amount]}${log.reaction ? ", reaction" : ""} — edit`
    : `${slotLabel(slot)}: not logged`;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={future}
      aria-disabled={future}
      aria-label={label}
      title={label}
      className={
        // 7 columns can't be 44px wide on a 390px screen (~34px cells), so the
        // tap target is widened with an invisible ::before overhang; the 4px
        // column gap and 6px cell gutters keep neighbours from overlapping.
        "relative flex min-h-11 w-full items-center justify-center rounded-lg border-2 transition-colors " +
        "before:absolute before:inset-y-0 before:-inset-x-[5px] before:content-[''] " +
        (log
          ? FACE_TONE[log.amount] + " animate-stamp hover:brightness-95"
          : "border-dashed border-line-strong hover:border-peach") +
        (future ? " cursor-default" : "")
      }
    >
      {log ? (
        <>
          <LogFace amount={log.amount} size={22} />
          {log.reaction ? (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-berry"
            />
          ) : null}
        </>
      ) : null}
    </button>
  );
}
