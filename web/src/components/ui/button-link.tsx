import Link from "next/link";
import type { ReactNode } from "react";
import { BUTTON_BASE, BUTTON_SIZE, BUTTON_VARIANT, type ButtonSize, type ButtonVariant } from "./button";

/**
 * A link that looks exactly like a Button — without nesting interactive
 * elements (never `<a><button>`). Shares the Button style maps.
 */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  full,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={
        BUTTON_BASE +
        " no-underline " +
        BUTTON_VARIANT[variant] +
        " " +
        BUTTON_SIZE[size] +
        (full ? " w-full" : "") +
        (className ? " " + className : "")
      }
    >
      {children}
    </Link>
  );
}
