"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variantClasses: Record<Variant, string> = {
  primary: "bg-clay text-white border-clay hover:bg-clay-deep active:scale-[0.98]",
  secondary: "bg-card text-ink border-line-strong hover:border-ink-soft",
  ghost: "bg-transparent text-ink-soft border-transparent hover:text-ink hover:bg-bg-subtle",
  danger: "bg-berry-soft text-berry border-berry/30 hover:bg-berry hover:text-white",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
}) {
  const sizeCls =
    size === "sm"
      ? "h-9 px-3.5 text-[13px] rounded-[10px]"
      : size === "lg"
        ? "h-12 px-6 text-[15px] rounded-[10px]"
        : "h-10 px-4 text-sm rounded-[10px]";
  return (
    <button
      className={
        "inline-flex items-center justify-center gap-2 font-semibold border transition-[background-color,border-color,color,transform] duration-150 disabled:opacity-40 disabled:pointer-events-none " +
        sizeCls + " " + variantClasses[variant] + " " + className
      }
      {...props}
    >
      {children}
    </button>
  );
}

/** Tone names describe meaning, not color: sage = safe, clay = accent, amber = attention, berry = alert. */
type Tone = "sage" | "clay" | "amber" | "berry" | "sky" | "neutral";

const toneClasses: Record<Tone, string> = {
  sage: "bg-sage-soft text-sage-deep",
  clay: "bg-clay-soft text-clay-deep",
  amber: "bg-amber-soft text-amber-deep",
  berry: "bg-berry-soft text-berry",
  sky: "bg-sky-soft text-sky",
  neutral: "bg-bg-subtle text-ink-soft",
};

export function Chip({ tone = "neutral", className = "", children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={"inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium " + toneClasses[tone] + " " + className}>
      {children}
    </span>
  );
}

export function Card({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={"card p-5 " + className} {...rest}>
      {children}
    </div>
  );
}

export function Tag({ tone = "amber", rotate = "", className = "", children }: { tone?: Tone; rotate?: string; className?: string; children: ReactNode }) {
  const solid: Record<Tone, string> = {
    sage: "bg-sage text-white",
    clay: "bg-clay text-white",
    amber: "bg-amber text-white",
    berry: "bg-berry text-white",
    sky: "bg-sky text-white",
    neutral: "bg-bg-subtle text-ink-soft",
  };
  return (
    <span className={"inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold " + solid[tone] + " " + rotate + " " + className}>
      {children}
    </span>
  );
}

export function SectionHeading({ eyebrow, title, className = "" }: { eyebrow?: string; title: ReactNode; className?: string }) {
  return (
    <div className={className}>
      {eyebrow ? <p className="quiet mb-2">{eyebrow}</p> : null}
      <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">{title}</h2>
    </div>
  );
}
