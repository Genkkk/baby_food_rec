/**
 * UI primitives — v4 "Kitchen Table" buttons: solid pills, no 3D edge.
 * The press is a quick scale (feedback), never a translate (no fake depth).
 */

import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "ink" | "secondary" | "ghost" | "mint" | "berry" | "lilac";
type Variant = ButtonVariant;
export type ButtonSize = "sm" | "md" | "lg";
type Size = ButtonSize;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  full?: boolean;
}

/** Shared with ButtonLink so a link and a button never drift apart. */
export const BUTTON_VARIANT: Record<Variant, string> = {
  primary: "bg-peach text-white shadow-pop [--pop-under:rgba(163,58,20,0.45)] hover:bg-peach-deep",
  ink: "bg-ink text-cream shadow-pop hover:bg-ink-2",
  secondary: "bg-paper text-cocoa ring-1 ring-line-strong hover:ring-cocoa/30 hover:bg-white",
  ghost: "bg-transparent text-cocoa-soft hover:bg-cocoa/[0.06] hover:text-cocoa",
  mint: "bg-mint-soft text-mint-deep hover:bg-mint/50",
  berry: "bg-berry text-white shadow-pop [--pop-under:rgba(169,42,67,0.45)] hover:bg-berry-deep",
  lilac: "bg-lilac-soft text-lilac-deep hover:bg-lilac/50",
};

export const BUTTON_SIZE: Record<Size, string> = {
  sm: "relative h-9 px-4 text-[13px] gap-1.5 before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-14 px-7 text-[17px] gap-2",
};

export const BUTTON_BASE =
  "inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-display font-bold tracking-[-0.01em] transition-[transform,background-color,box-shadow,color] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45";

export function Button({
  variant = "primary",
  size = "md",
  icon,
  full,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={
        BUTTON_BASE +
        " " +
        BUTTON_VARIANT[variant] +
        " " +
        BUTTON_SIZE[size] +
        (full ? " w-full" : "") +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {icon ? <span className="shrink-0 [&>svg]:h-[1.15em] [&>svg]:w-[1.15em]" aria-hidden>{icon}</span> : null}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: Variant;
  size?: number;
}

const ICON_TONE: Record<Variant, string> = {
  primary: "bg-peach text-white hover:bg-peach-deep",
  ink: "bg-ink text-cream hover:bg-ink-2",
  secondary: "bg-paper text-cocoa ring-1 ring-line hover:ring-line-strong",
  ghost: "bg-transparent text-cocoa-soft hover:bg-cocoa/[0.06] hover:text-cocoa",
  mint: "bg-mint-soft text-mint-deep hover:bg-mint/50",
  berry: "bg-berry-soft text-berry-deep hover:bg-berry hover:text-white",
  lilac: "bg-lilac-soft text-lilac-deep hover:bg-lilac/50",
};

export function IconButton({ label, tone = "secondary", size = 44, className = "", children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={
        "inline-flex shrink-0 items-center justify-center rounded-full transition-[transform,background-color,color] duration-150 ease-out active:scale-90 " +
        ICON_TONE[tone] +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {children}
    </button>
  );
}
