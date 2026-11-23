import Link from "next/link";
import type { ReactNode } from "react";

const STYLE =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 font-display text-[15px] font-bold tracking-tight no-underline transition-all " +
  "shadow-pop active:translate-y-[3px] active:shadow-none";

/** A link that looks exactly like a Button — without nesting interactive elements. */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  full,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "mint" | "lilac";
  full?: boolean;
  className?: string;
}) {
  const tone = {
    primary: "bg-peach text-white hover:bg-peach-deep",
    secondary: "bg-paper text-cocoa border-2 border-line-strong hover:border-peach",
    ghost: "bg-transparent text-cocoa-soft hover:bg-cream-deep hover:text-cocoa",
    mint: "bg-mint text-cocoa hover:bg-mint-deep hover:text-white",
    lilac: "bg-lilac text-cocoa hover:bg-lilac-deep hover:text-white",
  }[variant];
  return (
    <Link href={href} className={`${STYLE} ${tone}${full ? " w-full" : ""}${className ? " " + className : ""}`}>
      {children}
    </Link>
  );
}
