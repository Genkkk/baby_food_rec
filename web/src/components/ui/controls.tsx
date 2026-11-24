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
      className={"flex w-full gap-1 rounded-full border-2 border-line bg-cream p-1 " + className}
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
              "min-h-11 flex-1 rounded-full px-3 font-display text-[14px] font-bold leading-tight transition-colors " +
              (active ? "btn-edge-primary bg-peach text-white shadow-pop" : "text-cocoa-soft hover:bg-cream-deep hover:text-cocoa")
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
        <label htmlFor={id} className="block text-[15px] font-bold text-cocoa">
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
        className={
          "relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors " +
          (checked ? "border-mint-deep bg-mint" : "border-line bg-cream-deep")
        }
      >
        <span
          aria-hidden
          className={
            "absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-white shadow-sticker transition-all " +
            (checked ? "left-[calc(100%-1.75rem)]" : "left-1")
          }
        />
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
      className="h-3 w-full overflow-hidden rounded-full border-2 border-line bg-cream"
    >
      <div className={"h-full rounded-full transition-[width] duration-500 ease-out " + BAR[tone]} style={{ width: pct + "%" }} />
    </div>
  );
}
