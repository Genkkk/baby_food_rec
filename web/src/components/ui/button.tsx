/** UI primitives — buttons with a Duolingo-style 3D edge in the colour's own darker shade. */

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "mint" | "berry" | "lilac";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  full?: boolean;
}

const VARIANT: Record<Variant, string> = {
  primary:
    "btn-edge-primary bg-peach text-white shadow-pop hover:bg-peach-deep active:translate-y-[4px] active:shadow-none",
  secondary:
    "btn-edge-secondary bg-paper text-cocoa border-2 border-line-strong shadow-pop hover:border-peach active:translate-y-[4px] active:shadow-none",
  ghost: "bg-transparent text-cocoa-soft hover:bg-cream-deep hover:text-cocoa active:scale-[0.97]",
  mint: "btn-edge-mint bg-mint text-cocoa shadow-pop hover:brightness-95 active:translate-y-[4px] active:shadow-none",
  berry:
    "btn-edge-berry bg-berry text-white shadow-pop hover:bg-berry-deep active:translate-y-[4px] active:shadow-none",
  lilac:
    "btn-edge-lilac bg-lilac text-cocoa shadow-pop hover:brightness-95 active:translate-y-[4px] active:shadow-none",
};

const SIZE: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-4 text-[15px] gap-2",
  lg: "h-13 px-6 text-[17px] gap-2",
};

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
        "inline-flex select-none items-center justify-center rounded-full font-display font-bold tracking-tight transition-[transform,box-shadow,background-color,border-color] duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 " +
        VARIANT[variant] +
        " " +
        SIZE[size] +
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
  primary: "bg-peach-soft text-peach-deep hover:bg-peach hover:text-white",
  secondary: "bg-paper text-cocoa border-2 border-line hover:border-line-strong",
  ghost: "bg-transparent text-cocoa-soft hover:bg-cream-deep hover:text-cocoa",
  mint: "bg-mint-soft text-mint-deep hover:bg-mint hover:text-white",
  berry: "bg-berry-soft text-berry-deep hover:bg-berry hover:text-white",
  lilac: "bg-lilac-soft text-lilac-deep hover:bg-lilac hover:text-white",
};

export function IconButton({ label, tone = "secondary", size = 44, className = "", children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={
        "inline-flex items-center justify-center rounded-full transition-[transform,background-color,color] duration-150 ease-out active:scale-90 " +
        ICON_TONE[tone] +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {children}
    </button>
  );
}
