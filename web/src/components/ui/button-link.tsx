import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A link that looks exactly like a Button — without nesting interactive
 * elements (never `<a><button>`).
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
  variant?: "primary" | "secondary" | "ghost" | "mint" | "lilac" | "berry";
  size?: "sm" | "md" | "lg";
  full?: boolean;
  className?: string;
}) {
  const tone = {
    primary: "btn-edge-primary bg-peach text-white hover:bg-peach-deep",
    secondary: "btn-edge-secondary bg-paper text-cocoa border-2 border-line-strong hover:border-peach",
    ghost: "bg-transparent text-cocoa-soft hover:bg-cream-deep hover:text-cocoa",
    mint: "btn-edge-mint bg-mint text-cocoa hover:brightness-95",
    lilac: "btn-edge-lilac bg-lilac text-cocoa hover:brightness-95",
    berry: "btn-edge-berry bg-berry text-white hover:bg-berry-deep",
  }[variant];
  const h = { sm: "h-9 px-3.5 text-[13px]", md: "h-11 px-4 text-[15px]", lg: "h-13 px-6 text-[17px]" }[size];
  return (
    <Link
      href={href}
      className={
        "inline-flex select-none items-center justify-center gap-2 rounded-full font-display font-bold tracking-tight no-underline transition-[transform,box-shadow,background-color,border-color] duration-150 ease-out shadow-pop active:translate-y-[4px] active:shadow-none " +
        tone +
        " " +
        h +
        (full ? " w-full" : "") +
        (className ? " " + className : "")
      }
    >
      {children}
    </Link>
  );
}
