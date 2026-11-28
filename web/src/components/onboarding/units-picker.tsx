"use client";

/**
 * Units picker (onboarding + Me quick editor). v5: two big radio tiles, the
 * chosen one on a brand-soft field with a check. The tile shows the number a
 * parent will actually see in recipes, so the choice is concrete.
 */

import { CheckCircleIcon } from "@phosphor-icons/react";
import { cn } from "@/components/ds";
import type { BabyProfile } from "@/lib/domain/types";

const OPTIONS: { value: BabyProfile["units"]; big: string; label: string }[] = [
  { value: "us", big: "1/2 cup", label: "US cups & spoons" },
  { value: "metric", big: "120 ml", label: "Metric g & ml" },
];

export function UnitsPicker({
  value,
  onChange,
}: {
  value: BabyProfile["units"];
  onChange: (next: BabyProfile["units"]) => void;
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="Units" className="grid grid-cols-2 gap-3">
        {OPTIONS.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={o.label}
              onClick={() => onChange(o.value)}
              className={cn(
                "relative flex min-h-[104px] flex-col items-start justify-end gap-1 rounded-panel px-4 pb-4 pt-9 text-left",
                "transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98]",
                on ? "bg-brand-soft ring-2 ring-inset ring-brand" : "bg-surface shadow-raised hover:bg-sunken/40",
              )}
            >
              <CheckCircleIcon
                aria-hidden
                size={22}
                weight="fill"
                className={cn("absolute right-3 top-3 transition-opacity duration-150", on ? "text-brand opacity-100" : "opacity-0")}
              />
              <span aria-hidden className="tabular font-heading text-[24px] font-semibold leading-none tracking-[-0.02em] text-fg">
                {o.big}
              </span>
              <span className={cn("t-footnote", on ? "text-brand-fg" : "text-fg-muted")}>{o.label}</span>
            </button>
          );
        })}
      </div>
      <p className="t-footnote mt-2.5 text-fg-subtle">Recipes show both. This sets which one comes first.</p>
    </div>
  );
}
