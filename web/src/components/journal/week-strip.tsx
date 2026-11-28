"use client";

import { SLOT_ORDER, type MealLog, type MealSlot } from "@/lib/domain/types";
import type { DayCell } from "@/lib/domain/tracking";
import { LOG_FACE_LABELS, formatDateShort, slotLabel } from "@/lib/format";
import { LogFace } from "./art";

/**
 * The Journal's week strip (v4): Monday to Sunday as seven columns of small
 * plates, one per slot, breakfast at the top. A logged plate is filled in
 * the face's colour with the stamped face; an empty past plate is a dashed
 * well in the slot's colour; today's column sits on an ink field.
 * A logged plate opens that entry for editing; an empty plate (or the day
 * heading) opens the day.
 */

/** Filled plate per face: loved = berry (pink = love), some = saffron, none = sky. */
const FACE_FILL: Record<MealLog["amount"], string> = {
  loved: "bg-berry-soft ring-berry/50",
  some: "bg-butter-soft ring-butter",
  none: "bg-sky-soft ring-sky",
};

/** Dashed empty-plate rim, in the slot's placemat colour. */
const SLOT_RIM: Record<MealSlot, string> = {
  breakfast: "border-butter",
  lunch: "border-peach/60",
  snack: "border-mint",
  dinner: "border-plum/45",
};

const SLOT_DOT: Record<MealSlot, string> = {
  breakfast: "bg-butter",
  lunch: "bg-peach",
  snack: "bg-mint",
  dinner: "bg-plum",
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
    <div>
      <div role="grid" aria-label="This week" className="grid grid-cols-7 gap-1">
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
          const selected = selectedDate === day.date;

          return (
            <div
              key={day.date}
              role="column"
              aria-label={formatDateShort(day.date)}
              data-today={day.isToday || undefined}
              className={
                "flex flex-col items-stretch rounded-[22px] pb-1 transition-colors duration-200 " +
                (day.isToday
                  ? "bg-ink text-cream shadow-float"
                  : selected
                    ? "bg-paper shadow-card"
                    : "")
              }
            >
              <button
                type="button"
                onClick={() => onSelect(day.date)}
                disabled={future}
                aria-disabled={future}
                aria-label={`${formatDateShort(day.date)} — ${countText}`}
                className={
                  "flex min-h-[52px] w-full flex-col items-center justify-center rounded-[20px] " +
                  (day.isToday ? "" : "hover:bg-cocoa/[0.05] disabled:hover:bg-transparent")
                }
              >
                <span
                  className={
                    "kicker leading-none " +
                    (day.isToday ? "text-butter" : "text-cocoa-faint")
                  }
                >
                  {day.weekdayShort.slice(0, 2)}
                </span>
                <span
                  className={
                    "nums mt-1 font-display text-[19px] font-extrabold leading-none " +
                    (day.isToday ? "text-cream" : future ? "text-cocoa-faint" : "text-cocoa")
                  }
                >
                  {Number(dd)}
                </span>
                <span className="sr-only">{mm}</span>
              </button>

              <div className="flex flex-col">
                {SLOT_ORDER.map((slot) => (
                  <SlotPlate
                    key={slot}
                    slot={slot}
                    log={day.logs[slot]}
                    future={future}
                    onInk={day.isToday}
                    onClick={() => onSelect(day.date, day.logs[slot]?.id)}
                  />
                ))}
              </div>

              <div className="flex h-5 items-center justify-center">
                {!future && day.logs.extra ? (
                  <span
                    className={
                      "rounded-full px-1 text-[10px] font-extrabold leading-4 " +
                      (day.isToday ? "bg-lilac text-ink" : "bg-lilac-soft text-lilac-deep")
                    }
                  >
                    +extra
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <ul aria-hidden className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] font-semibold text-cocoa-faint">
        {SLOT_ORDER.map((slot) => (
          <li key={slot} className="flex items-center gap-1.5">
            <span className={"h-2 w-2 rounded-full " + SLOT_DOT[slot]} />
            {slotLabel(slot)}
          </li>
        ))}
        <li>top to bottom</li>
      </ul>
    </div>
  );
}

function SlotPlate({
  slot,
  log,
  future,
  onInk,
  onClick,
}: {
  slot: MealSlot;
  log: MealLog | undefined;
  future: boolean;
  onInk: boolean;
  onClick: () => void;
}) {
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
      // The whole column-wide 44px row is the target; the plate is drawn inside it.
      className="group relative flex min-h-11 w-full items-center justify-center rounded-full disabled:cursor-default"
    >
      {log ? (
        <span
          className={
            "relative flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-inset shadow-[0_4px_10px_-4px_rgba(42,29,23,0.35)] transition-transform duration-150 ease-out animate-pop-in group-hover:scale-105 group-active:scale-95 " +
            FACE_FILL[log.amount]
          }
        >
          <LogFace amount={log.amount} size={24} />
          {log.reaction ? (
            <span
              aria-hidden
              className={
                "absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-berry ring-2 " + (onInk ? "ring-ink" : "ring-oat")
              }
            />
          ) : null}
        </span>
      ) : (
        <span
          aria-hidden
          className={
            "block h-8 w-8 rounded-full border-[1.5px] border-dashed transition-colors duration-150 " +
            (future
              ? "border-cocoa/15"
              : onInk
                ? SLOT_RIM[slot] + " bg-cream/[0.06] group-hover:bg-cream/15"
                : SLOT_RIM[slot] + " group-hover:bg-paper")
          }
        />
      )}
    </button>
  );
}
