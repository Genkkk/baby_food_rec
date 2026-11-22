"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { useApp } from "@/lib/app-state";
import { CalendarCheck, Egg, ShoppingBasket, Sparkles, Settings, BookOpen, Crown } from "lucide-react";

const NAV = [
  { href: "/today", label: "Today", icon: CalendarCheck },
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
      <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-cream/90 backdrop-blur-md no-print">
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
                    "rounded-full px-4 py-2 text-sm font-bold transition-colors " +
                    (active
                      ? "bg-forest text-cream"
                      : "text-ink-soft hover:text-ink hover:bg-cream-deep")
                  }
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {!isPro ? (
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-clay/50 bg-[#fbe4da] px-3.5 py-1.5 text-xs font-extrabold text-clay-deep transition-transform hover:scale-105"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Go Pro
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-apricot px-3.5 py-1.5 text-xs font-extrabold text-[#7a5410]">
                <Crown className="h-3.5 w-3.5" aria-hidden />
                Pro
              </span>
            )}
            <Link
              href="/settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink/15 bg-paper text-ink-soft hover:text-ink transition-colors"
            >
              {state.profile ? (
                <span className="font-display text-sm font-semibold text-forest">
                  {initialOf(state.profile.name)}
                </span>
              ) : (
                <Settings className="h-4 w-4" aria-hidden />
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-10">
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink/10 bg-cream/95 backdrop-blur-md md:hidden no-print"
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
                  "flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold " +
                  (active ? "text-forest" : "text-ink-soft/70")
                }
              >
                <span
                  className={
                    "flex h-8 w-12 items-center justify-center rounded-full transition-colors " +
                    (active ? "bg-sage-soft" : "")
                  }
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                {label}
              </Link>
            );
          })}
          <Link
            href="/pricing"
            className="flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold text-clay-deep"
          >
            <span className="flex h-8 w-12 items-center justify-center rounded-full">
              <Sparkles className="h-[18px] w-[18px]" aria-hidden />
            </span>
            Pro
          </Link>
        </div>
      </nav>
    </div>
  );
}
