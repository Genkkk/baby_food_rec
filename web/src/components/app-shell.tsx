"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { useApp } from "@/lib/app-state";
import { CalendarDays, Egg, ShoppingBasket, Sparkles, Settings, BookOpen } from "lucide-react";

const NAV = [
  { href: "/today", label: "Today", icon: CalendarDays },
  { href: "/recipes", label: "Recipes", icon: BookOpen },
  { href: "/allergens", label: "Allergens", icon: Egg },
  { href: "/pantry", label: "Pantry", icon: ShoppingBasket },
] as const;

function initialOf(name: string) {
  return name.slice(0, 1).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state, isPro } = useApp();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur no-print">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="TinyTable home" className="flex min-h-9 items-center">
            <Logo compact />
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main">
            {NAV.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={
                    "rounded-lg px-3 py-2 text-sm font-medium transition-colors " +
                    (active ? "bg-bg-subtle text-ink" : "text-ink-soft hover:text-ink")
                  }
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isPro ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-clay-soft px-3 py-1 text-xs font-semibold text-clay">
                <Sparkles className="h-3 w-3" aria-hidden />
                Pro
              </span>
            ) : (
              <Link
                href="/pricing"
                className="inline-flex h-9 items-center rounded-lg bg-amber px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-amber-deep"
              >
                Upgrade
              </Link>
            )}
            <Link
              href="/settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-ink-soft transition-colors hover:text-ink hover:border-line-strong"
            >
              {state.profile ? (
                <span className="text-[13px] font-semibold text-clay">{initialOf(state.profile.name)}</span>
              ) : (
                <Settings className="h-4 w-4" aria-hidden />
              )}
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-28 sm:px-6 md:pb-12">
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur md:hidden no-print"
        aria-label="Main mobile"
      >
        <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium " +
                  (active ? "text-clay" : "text-ink-faint")
                }
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden />
                {label}
              </Link>
            );
          })}
          <Link
            href="/pricing"
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-amber-deep"
          >
            <Sparkles className="h-[18px] w-[18px]" aria-hidden />
            Pro
          </Link>
        </div>
      </nav>
    </div>
  );
}
