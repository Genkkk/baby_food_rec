"use client";

import { AirplaneTiltIcon, CaretDownIcon, ThermometerIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { Switch, cn } from "@/components/ds";
import type { AppMode } from "@/lib/domain/types";

const MODES: { kind: AppMode; title: string; off: string; on: string; icon: typeof ThermometerIcon; tint: string }[] = [
  {
    kind: "sick",
    title: "Sick week",
    off: "Gentle purées and mashes, quick picks first, nothing new.",
    on: "Sick week is on. Gentle, quick meals and nothing new until they’re better.",
    icon: ThermometerIcon,
    tint: "bg-warn-soft text-warn",
  },
  {
    kind: "travel",
    title: "Away week",
    off: "No-cook and freezer-friendly meals while you’re away.",
    on: "Travel mode is on. Meals stay no-cook and pouch-friendly until you’re back.",
    icon: AirplaneTiltIcon,
    tint: "bg-info-soft text-info",
  },
];

/**
 * "A different week?": the sick and travel modes, demoted to one quiet
 * collapsed row (simplification plan). It opens by itself when a mode is on,
 * so the way back is always visible. Only one mode at a time.
 */
export function DifferentWeek({ mode, onChange }: { mode: AppMode | null; onChange: (next: AppMode | null) => void }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const expanded = open || mode !== null;
  const active = MODES.find((m) => m.kind === mode);

  return (
    <section aria-label="A different week" className="mt-8 md:mt-10">
      <div className="overflow-hidden rounded-panel bg-surface shadow-raised">
        {mode === null ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06]"
          >
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block text-fg">A different week?</span>
              <span className="t-footnote mt-0.5 block text-fg-subtle">{active ? active.title + " is on" : "Sick or away, the week can change with you."}</span>
            </span>
            <CaretDownIcon
              size={16}
              weight="bold"
              aria-hidden
              className={cn("shrink-0 text-fg-subtle transition-transform duration-200", expanded && "rotate-180")}
            />
          </button>
        ) : (
          <div className="flex min-h-14 items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block text-fg">A different week?</span>
              <span className="t-footnote mt-0.5 block text-fg-subtle">{active ? active.title + " is on" : "Sick or away, the week can change with you."}</span>
            </span>
          </div>
        )}
        <AnimatePresence initial={false}>
          {expanded ? (
            <motion.ul
              id={panelId}
              key="modes"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="divide-y divide-hairline border-t border-hairline"
            >
              {MODES.map((m) => {
                const on = mode === m.kind;
                const Icon = m.icon;
                return (
                  <li key={m.kind} className="flex min-h-14 items-center gap-3 px-4 py-3">
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", m.tint)}>
                      <Icon size={18} weight="bold" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong block text-fg">{m.title}</span>
                      <span className="t-footnote mt-0.5 block text-fg-subtle">{on ? m.on : m.off}</span>
                    </span>
                    <Switch
                      checked={on}
                      onChange={(next) => {
                        setOpen(true);
                        onChange(next ? m.kind : null);
                      }}
                      label={m.title}
                    />
                  </li>
                );
              })}
            </motion.ul>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}
