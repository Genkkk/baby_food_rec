"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

/*
 * Lunar Kitchen primitives — dark mission-control components.
 */

type Variant = "primary" | "ghost" | "outline" | "danger";

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-lime text-ink-0 hover:bg-lime-deep hover:shadow-[0_0_28px_-6px_var(--color-lime-glow)] active:translate-y-px font-bold",
  ghost:
    "bg-transparent text-text-mid border border-transparent hover:text-text-hi hover:bg-white/5",
  outline:
    "bg-white/[0.03] text-text-hi border border-line-strong hover:border-lime/60 hover:text-lime",
  danger:
    "bg-berry/15 text-berry border border-berry/40 hover:bg-berry/25",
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
      ? "px-3.5 py-1.5 text-xs rounded-lg"
      : size === "lg"
        ? "px-7 py-3.5 text-sm rounded-xl"
        : "px-5 py-2.5 text-sm rounded-xl";
  return (
    <button
      className={
        "inline-flex items-center justify-center gap-2 font-semibold tracking-tight transition-all duration-150 disabled:opacity-40 disabled:pointer-events-none " +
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

type Tone = "lime" | "apricot" | "berry" | "mint" | "neutral";

const toneClasses: Record<Tone, string> = {
  lime: "bg-lime/10 text-lime border-lime/30",
  apricot: "bg-apricot/10 text-apricot border-apricot/30",
  berry: "bg-berry/10 text-berry border-berry/30",
  mint: "bg-mint/10 text-mint border-mint/30",
  neutral: "bg-white/[0.04] text-text-mid border-line",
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
        "hud inline-flex items-center gap-1.5 rounded-md border px-2 py-1 " +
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
    <div className={"panel-raised rounded-2xl p-5 " + className} {...rest}>
      {children}
    </div>
  );
}

/** Glowing corner tag — replaces the old sticker. */
export function CornerTag({
  tone = "lime",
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
        "hud inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 " +
        toneClasses[tone] +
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
      {eyebrow ? <p className="hud text-lime mb-3">{eyebrow}</p> : null}
      <h2 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-text-hi">
        {title}
      </h2>
    </div>
  );
}
