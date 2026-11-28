"use client";

/**
 * The three one-tap log answers, shared by the Up next hero and the LogSheet.
 * Gentle, no-shame wording: "Not today" is an answer, not a failure.
 */

import { HeartIcon, SmileyIcon, SmileyMehIcon, type Icon } from "@phosphor-icons/react";
import { cn } from "@/components/ds";
import type { LogAmount } from "@/lib/domain/types";

export const LOG_AMOUNTS: readonly LogAmount[] = ["loved", "some", "none"];

export const LOG_LABELS: Record<LogAmount, string> = {
  loved: "Loved it",
  some: "Ate some",
  none: "Not today",
};

export const LOG_ICONS: Record<LogAmount, Icon> = {
  loved: HeartIcon,
  some: SmileyIcon,
  none: SmileyMehIcon,
};

/** Haptic tick on log taps. Never throws. */
export function buzz(ms = 8): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(ms);
  } catch {
    // vibration is a bonus, never a requirement
  }
}

export function LogChoices({
  value,
  onPick,
  disabled,
  labelledBy,
  label,
  size = "lg",
}: {
  value: LogAmount | null;
  onPick: (amount: LogAmount) => void;
  disabled?: boolean;
  /** id of the visible question ("How did it go?"). */
  labelledBy?: string;
  label?: string;
  size?: "md" | "lg";
}) {
  return (
    <div role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : label} className="grid grid-cols-3 gap-2">
      {LOG_AMOUNTS.map((amount) => {
        const active = value === amount;
        const IconCmp = LOG_ICONS[amount];
        return (
          <button
            key={amount}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => {
              buzz();
              onPick(amount);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-control px-1 font-semibold transition-[background-color,box-shadow,transform,color] duration-150 ease-[var(--ease-snappy)] active:scale-[0.96] disabled:opacity-45",
              size === "lg" ? "min-h-[68px] text-[14px]" : "min-h-14 text-[13px]",
              active
                ? "bg-brand-soft text-brand-fg ring-2 ring-inset ring-brand"
                : "bg-sunken text-fg hover:bg-fg/[0.08]",
            )}
          >
            <IconCmp size={size === "lg" ? 26 : 22} weight={active ? "fill" : "regular"} aria-hidden className={active ? "text-brand" : "text-fg-muted"} />
            <span className="leading-tight">{LOG_LABELS[amount]}</span>
          </button>
        );
      })}
    </div>
  );
}
