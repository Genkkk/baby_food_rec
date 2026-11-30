"use client";

import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import { cn } from "./cn";

/**
 * v5 Button. Pill shape, one accent. Every variant ships default, hover,
 * focus-visible (global ring), active (press scale), disabled and loading.
 *
 *  primary    brand fill, white text: THE action of a view (max one per view)
 *  secondary  surface + hairline: the second choice
 *  tonal      brand-soft fill: positive, low-emphasis actions ("Mark served")
 *  plain      text-only, for tertiary actions and toolbars
 *  danger     danger fill: destructive/emergency confirmations only
 *  inverse    white on dark rooms (cook mode)
 */
export type ButtonVariant = "primary" | "secondary" | "tonal" | "plain" | "danger" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-brand text-fg-inverse hover:bg-brand-strong",
  secondary: "bg-surface text-fg ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
  tonal: "bg-brand-soft text-brand-fg hover:bg-brand-soft/70",
  plain: "bg-transparent text-fg hover:bg-fg/[0.05]",
  danger: "bg-danger text-fg-inverse hover:brightness-95",
  inverse: "bg-white text-[#121614] hover:bg-white/90",
};

// Heights: 36 (dense toolbars, still padded to a 44px hit area), 44, 52.
const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[14px] gap-1.5 before:absolute before:-inset-y-1 before:inset-x-0 before:content-['']",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-[52px] px-6 text-[16px] gap-2",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", block = false): string {
  return cn(
    "relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-semibold",
    "transition-[background-color,transform,box-shadow,filter] duration-150 ease-[var(--ease-snappy)]",
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
    VARIANT[variant],
    SIZE[size],
    block && "w-full",
  );
}

function Spinner() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em] animate-spin" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  /** Icon element (Phosphor) placed before the label. */
  icon?: ReactNode;
  /** Icon element placed after the label. */
  trailingIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", block, loading, icon, trailingIcon, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses(variant, size, block), className)}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
      {!loading && trailingIcon}
    </button>
  );
});

export interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function ButtonLink({ variant = "primary", size = "md", block, icon, trailingIcon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClasses(variant, size, block), className)} {...rest}>
      {icon}
      {children}
      {trailingIcon}
    </Link>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: icon-only buttons must be named. */
  label: string;
  variant?: "plain" | "secondary" | "tonal" | "primary" | "inverse";
  size?: "sm" | "md";
  children: ReactNode;
}

/** Round icon-only button. 44px hit area always (sm is 36px visual + padded hit area). */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = "plain", size = "md", className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-150 active:scale-[0.94] disabled:opacity-45",
        size === "md" ? "h-11 w-11" : "h-9 w-9 before:absolute before:-inset-1 before:content-['']",
        variant === "plain" && "text-fg hover:bg-fg/[0.06]",
        variant === "secondary" && "bg-surface text-fg ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
        variant === "tonal" && "bg-brand-soft text-brand-fg hover:bg-brand-soft/70",
        variant === "primary" && "bg-brand text-fg-inverse hover:bg-brand-strong",
        variant === "inverse" && "bg-white/10 text-white hover:bg-white/20",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
