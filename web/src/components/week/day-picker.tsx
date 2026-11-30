"use client";

import { motion } from "motion/react";
import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/components/ds";
import { SLOT_ORDER } from "@/lib/domain/types";
import { weekdayLongOf, type WeekDay } from "@/lib/domain/week";

function monthDay(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * The 7-day picker: seven capsules in one row (no horizontal scroll at
 * 390px), each at least 44px wide: weekday and date. Legend-free: no status
 * dots, only a soft pulse while that day is being planned.
 * A WAI-ARIA tablist: arrows/Home/End move between days.
 */
export function DayPicker({
  days,
  selected,
  onSelect,
  planning,
  panelId,
}: {
  days: WeekDay[];
  selected: string;
  onSelect: (date: string) => void;
  planning: string | null;
  panelId: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (e: KeyboardEvent, i: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % days.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + days.length) % days.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = days.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onSelect(days[next].date);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label="Days this week" className="grid grid-cols-7 gap-0.5 rounded-[28px] bg-surface p-1.5 shadow-raised sm:gap-2">
      {days.map((day, i) => {
        const active = day.date === selected;
        const busy = planning === day.date;
        const planned = SLOT_ORDER.filter((s) => day.plan?.meals[s]);
        const name =
          weekdayLongOf(day.date) +
          ", " +
          monthDay(day.date) +
          (day.isToday ? ", today" : "") +
          (busy ? ", planning" : planned.length > 0 ? ", " + planned.length + " meals" : "");
        return (
          <button
            key={day.date}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={"week-tab-" + day.date}
            data-date={day.date}
            aria-selected={active}
            aria-controls={panelId}
            aria-label={name}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(day.date)}
            onKeyDown={(e) => move(e, i)}
            className={cn(
              "relative flex min-h-[76px] min-w-11 flex-col items-center justify-center gap-1 rounded-full py-2 transition-[color,transform] duration-150 active:scale-[0.96]",
              active ? "text-fg-inverse" : "text-fg hover:bg-fg/[0.04]",
              day.isPast && !active && "opacity-60",
            )}
          >
            {active ? (
              <motion.span
                layoutId="week-day-thumb"
                aria-hidden
                className="absolute inset-0 rounded-full bg-brand shadow-raised"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            ) : null}
            <span className={cn("relative text-[12px] font-semibold leading-none", active ? "text-fg-inverse/80" : day.isToday ? "text-brand" : "text-fg-subtle")}>
              {day.isToday ? "Today" : day.weekday}
            </span>
            <span className={cn("tabular relative font-heading text-[20px] font-semibold leading-none", !active && day.isToday && "text-brand")}>
              {Number(day.date.slice(8))}
            </span>
            {/* Legend-free: a planned day is the normal state and shows nothing
                extra; a soft pulsing dot appears only while a day is being planned. */}
            <span aria-hidden className="relative flex h-2 items-center">
              {busy ? <span className={cn("h-1.5 w-1.5 rounded-full motion-safe:animate-pulse", active ? "bg-white/80" : "bg-fg/30")} /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
