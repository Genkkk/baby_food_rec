"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

/*
 * Sunlit Nursery primitives — warm, rounded, tactile.
 */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "peach";

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-sage-deep text-white border-sage-deep hover:bg-sage shadow-[0_6px_0_0_var(--color-sage)] hover:translate-y-[2px] hover:shadow-[0_4px_0_0_var(--color-sage)] active:translate-y-[4px] active:shadow-[0_2px_0_0_var(--color-sage)]",
  peach:
    "bg-peach-deep text-white border-peach-deep hover:bg-peach shadow-[0_6px_0_0_var(--color-peach)] hover:translate-y-[2px] hover:shadow-[0_4px_0_0_var(--color-peach)] active:translate-y-[4px] active:shadow-[0_2px_0_0_var(--color-peach)]",
  secondary:
    "bg-card text-ink border-line hover:border-sage hover:bg-sage-soft/40",
  ghost:
    "bg-transparent text-ink-soft border-transparent hover:text-ink hover:bg-bg-warm",
  danger:
    "bg-rose-soft text-rose border-rose/30 hover:bg-rose hover:text-white",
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
      ? "px-4 py-2 text-sm rounded-full"
      : size === "lg"
        ? "px-7 py-3.5 text-base rounded-full"
        : "px-5 py-2.5 text-sm rounded-full";
  return (
    <button
      className={
        "inline-flex items-center justify-center gap-2 font-bold border-2 transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-150 disabled:opacity-40 disabled:pointer-events-none " +
        sizeCls +
        " " +
        variantClasses[variant] +
        " " +
        className
      }
      {...props}
    >
      {children}
    </button>
  );
}

type Tone = "sage" | "peach" | "honey" | "rose" | "sky" | "neutral";

const toneClasses: Record<Tone, string> = {
  sage: "bg-sage-soft text-sage-deep border-sage/40",
  peach: "bg-peach-soft text-peach-deep border-peach/50",
  honey: "bg-honey-soft text-honey-deep border-honey/50",
  rose: "bg-rose-soft text-rose border-rose/40",
  sky: "bg-sky-soft text-sky-deep border-sky/40",
  neutral: "bg-bg-warm text-ink-soft border-line",
};

export function Chip({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={
        "label inline-flex items-center gap-1.5 rounded-full border px-3 py-1 " +
        toneClasses[tone] +
        " " +
        className
      }
    >
      {children}
    </span>
  );
}

export function Card({
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
}) {
  return (
    <div className={"card p-5 " + className} {...rest}>
      {children}
    </div>
  );
}

/** A soft, tilted tag — like a hand-written label on a jar. */
export function Tag({
  tone = "honey",
  rotate = "-rotate-2",
  className = "",
  children,
}: {
  tone?: Tone;
  rotate?: string;
  className?: string;
  children: ReactNode;
}) {
  const fills: Record<Tone, string> = {
    sage: "bg-sage-deep text-white",
    peach: "bg-peach-deep text-white",
    honey: "bg-honey text-ink",
    rose: "bg-rose text-white",
    sky: "bg-sky-deep text-white",
    neutral: "bg-bg-warm text-ink-soft",
  };
  return (
    <span
      className={
        "label inline-block rounded-xl px-3 py-1.5 shadow-[0_3px_0_0_rgba(59,49,41,0.15)] " +
        rotate +
        " " +
        fills[tone] +
        " " +
        className
      }
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  className = "",
}: {
  eyebrow?: string;
  title: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {eyebrow ? <p className="label text-peach-deep mb-3">{eyebrow}</p> : null}
      <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">{title}</h2>
    </div>
  );
}
