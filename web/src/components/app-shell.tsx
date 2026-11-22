"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { useApp } from "@/lib/app-state";
import { CalendarCheck, Egg, ShoppingBasket, Sparkles, Settings, BookOpen, Crown } from "lucide-react";

const NAV = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/recipes", label: "Library", icon: BookOpen },
  { href: "/allergens", label: "Big-9", icon: Egg },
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
      <header className="sticky top-0 z-40 border-b border-line bg-ink-0/80 backdrop-blur-xl no-print">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="TinyTable home">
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
                    "hud rounded-lg px-3.5 py-2 transition-colors " +
                    (active
                      ? "bg-lime/10 text-lime border border-lime/30"
                      : "text-text-mid border border-transparent hover:text-text-hi hover:bg-white/5")
                  }
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isPro ? (
              <span className="hud inline-flex items-center gap-1.5 rounded-lg border border-apricot/40 bg-apricot/10 px-3 py-1.5 text-apricot">
                <Crown className="h-3.5 w-3.5" aria-hidden />
                PRO
              </span>
            ) : (
              <Link
                href="/pricing"
                className="hud inline-flex items-center gap-1.5 rounded-lg bg-lime px-3 py-1.5 text-ink-0 transition-all hover:shadow-[0_0_28px_-6px_var(--color-lime-glow)]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                GO PRO
              </Link>
            )}
            <Link
              href="/settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-text-mid hover:text-text-hi hover:border-line-strong transition-colors"
            >
              {state.profile ? (
                <span className="font-mono text-xs font-semibold text-lime">
                  {initialOf(state.profile.name)}
                </span>
              ) : (
                <Settings className="h-4 w-4" aria-hidden />
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-28 sm:px-6 md:pb-12">
        {children}
      </main>

      {/* Mobile command bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink-0/90 backdrop-blur-xl md:hidden no-print"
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
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold tracking-wide " +
                  (active ? "text-lime" : "text-text-low")
                }
              >
                <span
                  className={
                    "flex h-8 w-12 items-center justify-center rounded-lg transition-colors " +
                    (active ? "bg-lime/10 border border-lime/30" : "")
                  }
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                {label.toUpperCase()}
              </Link>
            );
          })}
          <Link
            href="/pricing"
            className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold tracking-wide text-apricot"
          >
            <span className="flex h-8 w-12 items-center justify-center rounded-lg">
              <Sparkles className="h-[18px] w-[18px]" aria-hidden />
            </span>
            PRO
          </Link>
        </div>
      </nav>
    </div>
  );
}
