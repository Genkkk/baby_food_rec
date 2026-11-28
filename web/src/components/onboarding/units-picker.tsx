"use client";

/**
 * Units picker (onboarding step 3 + Me, brief §4.8/§4.7). v4: two big
 * choice tiles, the active one on ink.
 */

import type { BabyProfile } from "@/lib/domain/types";

const OPTIONS: { value: BabyProfile["units"]; big: string; label: string }[] = [
  { value: "us", big: "1 cup", label: "US cups & spoons" },
  { value: "metric", big: "240 ml", label: "Metric g & ml" },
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
      <div role="radiogroup" aria-label="Units" className="grid grid-cols-2 gap-2">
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
              className={
                "flex min-h-[88px] flex-col items-start justify-center gap-1 rounded-card px-4 py-3 text-left transition-[background-color,box-shadow] duration-200 ease-out active:scale-[0.97] " +
                (on ? "bg-ink text-cream shadow-float" : "bg-paper text-cocoa shadow-card hover:bg-white")
              }
            >
              <span aria-hidden className="nums font-display text-[24px] font-extrabold leading-none tracking-[-0.02em]">
                {o.big}
              </span>
              <span className={"text-[13px] font-semibold " + (on ? "text-cream/80" : "text-cocoa-soft")}>{o.label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-cocoa-faint">Recipes show both either way. This just sets the big number.</p>
    </div>
  );
}
