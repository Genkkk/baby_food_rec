import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/ds/cn";
import { Logo } from "@/components/shell/logo";

/**
 * The light header for public pages (/, /privacy): the logo home, a few text
 * links (hidden on phones when there are more than fit), and one optional
 * trailing action. 64px tall, translucent over the canvas.
 */
export function PublicHeader({
  links = [],
  action,
  className,
}: {
  links?: { href: string; label: string; mobile?: boolean }[];
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md", className)}>
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-5 md:px-8">
        <Link href="/" aria-label="TinyTable home" className="-ml-1 inline-flex min-h-11 items-center rounded-full px-1">
          <Logo />
        </Link>
        <nav aria-label="Site" className="flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "min-h-11 items-center rounded-full px-3 text-[15px] font-semibold text-fg-muted transition-colors hover:bg-fg/[0.05] hover:text-fg",
                l.mobile ? "inline-flex" : "hidden md:inline-flex",
              )}
            >
              {l.label}
            </Link>
          ))}
          {action}
        </nav>
      </div>
    </header>
  );
}

/** The public footer: disclaimer, privacy, and the few links a visitor looks for. */
export function PublicFooter() {
  return (
    <footer className="bg-gradient-to-b from-canvas to-sunken/40">
      <div className="mx-auto grid w-full max-w-[1120px] gap-6 px-5 py-10 md:grid-cols-[1fr_auto] md:px-8">
        <div className="max-w-[62ch]">
          <Logo size={24} />
          <p className="t-footnote mt-3 text-fg-muted">
            TinyTable offers educational information, not medical advice. Always check with your pediatrician,
            especially for allergies and feeding concerns. Baby data stays on your device.
          </p>
          <p className="t-caption mt-2 font-medium text-fg-subtle">
            Recipes adapted from NHS, First Steps Nutrition Trust, US university extension and AAP sources. Food
            illustrations: Fluent Emoji by Microsoft, MIT License.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-start gap-x-1 md:justify-end">
          {[
            { href: "/explore", label: "Food guides" },
            { href: "/privacy", label: "Privacy policy" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="t-footnote inline-flex min-h-11 items-center rounded-full px-2.5 font-semibold text-fg-muted hover:text-fg hover:underline"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
