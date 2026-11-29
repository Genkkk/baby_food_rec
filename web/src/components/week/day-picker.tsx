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
 * 390px), each at least 44px wide. Each shows the weekday, the date and one
 * status dot: filled sage once the day is set, hollow until then, pulsing
 * while it is being planned.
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
            {/* One status dot: filled sage once the day is set, hollow until then. */}
            <span aria-hidden className="relative flex h-2.5 items-center">
              <span
                className={cn(
                  "h-2 w-2 rounded-full transition-colors duration-200",
                  busy && "motion-safe:animate-pulse",
                  planned.length > 0
                    ? active
                      ? "bg-white"
                      : "bg-ok"
                    : active
                      ? "ring-[1.5px] ring-inset ring-white/80"
                      : "ring-[1.5px] ring-inset ring-fg/30",
                )}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
