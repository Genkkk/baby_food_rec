"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-forest text-cream border-ink/20 hover:bg-forest-deep active:translate-y-px shadow-[0_2px_0_0_var(--color-ink)] hover:shadow-[0_1px_0_0_var(--color-ink)] hover:translate-y-[1px]",
  secondary:
    "bg-paper text-ink border-ink/25 hover:border-ink/50 hover:bg-cream-deep active:translate-y-px",
  ghost:
    "bg-transparent text-ink-soft border-transparent hover:text-ink hover:bg-cream-deep",
  danger:
    "bg-berry text-white border-ink/20 hover:brightness-95 active:translate-y-px",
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
      ? "px-3.5 py-1.5 text-sm rounded-full"
      : size === "lg"
        ? "px-7 py-3.5 text-base rounded-full"
        : "px-5 py-2.5 text-sm rounded-full";
  return (
    <button
      className={
        "inline-flex items-center justify-center gap-2 font-semibold border-2 transition-all duration-150 disabled:opacity-45 disabled:pointer-events-none " +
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

type Tone = "sage" | "apricot" | "clay" | "berry" | "sky" | "neutral";

const toneClasses: Record<Tone, string> = {
  sage: "bg-sage-soft text-forest border-forest/25",
  apricot: "bg-apricot-soft text-[#7a5410] border-[#c9973a]/40",
  clay: "bg-[#fbe4da] text-clay-deep border-clay/30",
  berry: "bg-berry-soft text-berry border-berry/30",
  sky: "bg-sky-soft text-sky-ink border-sky-ink/20",
  neutral: "bg-cream-deep text-ink-soft border-ink/15",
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
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide " +
        toneClasses[tone] +
        " " +
        className
      }
    >
      {children}
    </span>
  );
}

export function StickerBadge({
  rotate = "-rotate-3",
  tone = "apricot",
  children,
}: {
  rotate?: string;
  tone?: "apricot" | "clay" | "sage";
  children: ReactNode;
}) {
  const bg =
    tone === "clay"
      ? "bg-clay text-white"
      : tone === "sage"
        ? "bg-sage-soft text-forest"
        : "bg-apricot text-ink";
  return (
    <span
      className={
        "sticker inline-block rounded-lg px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-widest " +
        rotate +
        " " +
        bg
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
    <div
      className={
        "rounded-3xl border-2 border-ink/10 bg-paper p-5 shadow-[var(--shadow-lift)] " + className
      }
      {...rest}
    >
      {children}
    </div>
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
      {eyebrow ? (
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-clay mb-2">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
    </div>
  );
}
