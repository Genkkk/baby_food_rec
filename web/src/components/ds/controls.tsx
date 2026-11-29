"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "./cn";

/* ------------------------------------------------------------------ *
 * Segmented control (2-4 options). The thumb glides between options.
 * ------------------------------------------------------------------ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Accessible name if label is not text. */
  ariaLabel?: string;
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  block = true,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SegmentedOption<T>[];
  /** Accessible group name. */
  label: string;
  block?: boolean;
  className?: string;
}) {
  const group = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("relative inline-grid rounded-full bg-sunken p-1", block && "w-full", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.ariaLabel}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative z-0 flex min-h-11 items-center justify-center rounded-full px-3 text-[14px] font-semibold transition-colors duration-150 after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
              active ? "text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            {active ? (
              <motion.span
                layoutId={"seg-" + group}
                aria-hidden
                className="absolute inset-0 -z-10 rounded-full bg-surface shadow-raised"
                transition={{ type: "spring", stiffness: 600, damping: 42 }}
              />
            ) : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Switch
 * ------------------------------------------------------------------ */

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name (usually the row title). */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 disabled:opacity-45",
        "before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']",
        checked ? "bg-brand" : "bg-fg/15",
      )}
    >
      <motion.span
        aria-hidden
        className="block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(43,33,28,0.2)]"
        animate={{ x: checked ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 700, damping: 40 }}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * Chip: a selectable filter / choice. Badge: a static status label.
 * ------------------------------------------------------------------ */

export function Chip({
  selected,
  onClick,
  children,
  icon,
  className,
  ariaLabel,
}: {
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected ?? false}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(
        "relative inline-flex h-9 shrink-0 select-none items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
        "before:absolute before:-inset-y-1 before:inset-x-0 before:content-['']",
        selected ? "bg-brand text-fg-inverse" : "bg-surface text-fg ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
        className,
      )}
    >
      {selected && !icon ? <CheckIcon size={14} weight="bold" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export type BadgeTone = "neutral" | "brand" | "ok" | "warn" | "danger" | "info" | "breakfast" | "lunch" | "snack" | "dinner";

const BADGE: Record<BadgeTone, string> = {
  neutral: "bg-sunken text-fg-muted",
  brand: "bg-brand-soft text-brand-fg",
  ok: "bg-ok-soft text-ok-fg",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  breakfast: "bg-breakfast-soft text-breakfast",
  lunch: "bg-lunch-soft text-lunch",
  snack: "bg-snack-soft text-snack",
  dinner: "bg-dinner-soft text-dinner",
};

export function Badge({ tone = "neutral", icon, children, className }: { tone?: BadgeTone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold", BADGE[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ *
 * Progress ring (single value or segments)
 * ------------------------------------------------------------------ */

export function Ring({
  value,
  size = 64,
  stroke = 6,
  label,
  className,
  children,
  trackClass = "text-sunken",
  barClass = "text-brand",
}: {
  /** 0..1 */
  value: number;
  size?: number;
  stroke?: number;
  /** Accessible description, e.g. "3 of 9 allergens cleared". */
  label: string;
  className?: string;
  children?: ReactNode;
  trackClass?: string;
  barClass?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="img" aria-label={label} className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className={trackClass} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: "spring", stiffness: 120, damping: 24 }}
          className={barClass}
        />
      </svg>
      {children ? <div className="absolute inset-0 flex items-center justify-center">{children}</div> : null}
    </div>
  );
}
