import type { ReactNode } from "react";
import { useId } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function Segmented<T extends string>({ options, value, onChange, ariaLabel, className = "" }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={"flex w-full gap-1 rounded-full bg-cream-deep p-1 " + className}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={
              "min-h-11 flex-1 rounded-full px-3 font-display text-[14px] font-bold leading-tight transition-[background-color,color,box-shadow] duration-200 ease-out " +
              (active ? "bg-paper text-cocoa shadow-card" : "text-cocoa-soft hover:text-cocoa")
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
}

export function Toggle({ checked, onChange, label, hint }: ToggleProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <label htmlFor={id} className="block text-[15px] font-semibold text-cocoa">
          {label}
        </label>
        {hint ? <p className="text-[12px] text-cocoa-soft">{hint}</p> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative flex h-11 w-[59px] shrink-0 items-center justify-center rounded-full"
      >
        <span
          aria-hidden
          className={
            "relative h-[31px] w-[51px] rounded-full transition-colors duration-200 " +
            (checked ? "bg-mint-deep" : "bg-cocoa/15")
          }
        >
          <span
            className={
              "absolute top-1/2 h-[27px] w-[27px] -translate-y-1/2 rounded-full bg-white shadow-[0_2px_6px_rgba(42,29,23,0.25)] transition-[left] duration-200 ease-out " +
              (checked ? "left-[22px]" : "left-[2px]")
            }
          />
        </span>
      </button>
    </div>
  );
}

export function ProgressBar({
  value,
  tone = "peach",
  label,
}: {
  value: number;
  tone?: "peach" | "butter" | "mint" | "sky" | "berry" | "lilac";
  label?: string;
}) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const BAR: Record<string, string> = {
    peach: "bg-peach",
    butter: "bg-butter",
    mint: "bg-mint",
    sky: "bg-sky",
    berry: "bg-berry",
    lilac: "bg-lilac",
  };
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className="h-2.5 w-full overflow-hidden rounded-full bg-cocoa/10"
    >
      <div className={"h-full rounded-full transition-[width] duration-500 ease-out " + BAR[tone]} style={{ width: pct + "%" }} />
    </div>
  );
}
