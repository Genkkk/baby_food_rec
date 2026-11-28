"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useApp } from "@/lib/app-state";
import { openPip } from "@/lib/pip-bus";
import { Pip } from "@/components/pip/pip";
import { Logo } from "@/components/pip/logo";

/**
 * The app shell: a soft top bar + a five-slot bottom tab bar whose centre
 * tab is Pip (opens the agent chat). Mobile-first; on md+ the nav moves
 * into the top bar and the bottom bar disappears.
 */

const NAV = [
  { href: "/today", label: "Today" },
  { href: "/journal", label: "Journal" },
  { href: "/explore", label: "Explore" },
  { href: "/me", label: "Me" },
] as const;

function TabIcon({ href, active }: { href: string; active: boolean }) {
  const stroke = active ? "var(--color-peach-deep)" : "var(--color-cocoa-faint)";
  const common = 'stroke="[currentColor]" strokeLinecap="round" strokeLinejoin="round" fill="none"';
  void common;
  const color = { color: active ? "var(--color-peach-deep)" : "var(--color-cocoa-faint)" };
  if (href === "/today")
    return (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" style={color} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 14h16M6 14a6 6 0 0 1 12 0" />
        <path d="M12 8V5M9 5h6" />
      </svg>
    );
  if (href === "/journal")
    return (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" style={color} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="3.5" width="16" height="17" rx="4" />
        <path d="M8 9h8M8 13h8M8 17h4" />
      </svg>
    );
  if (href === "/explore")
    return (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" style={color} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4.2-4.2" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" style={color} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="9" r="4" />
      <path d="M5 20c1.2-3.2 3.8-5 7-5s5.8 1.8 7 5" />
    </svg>
  );
  void stroke;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state } = useApp();
  const moodByHour = () => {
    const h = new Date().getHours();
    return h >= 19 || h < 6 ? "sleepy" : h < 12 ? "wave" : "happy";
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b-2 border-line bg-cream/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/today" aria-label="TinyTable home" className="flex min-h-9 items-center">
            <Logo compact />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={
                    "rounded-full px-3 py-2 font-display text-[14px] font-bold transition-colors " +
                    (active ? "bg-peach-soft text-peach-deep" : "text-cocoa-soft hover:bg-cream-deep hover:text-cocoa")
                  }
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={openPip}
            aria-label="Ask Pip"
            className="flex h-11 items-center gap-2 rounded-full border-2 border-butter bg-butter-soft px-3 font-display text-[13px] font-bold text-butter-deep transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            Ask Pip
            <Pip mood="happy" size={26} />
          </button>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pb-32 pt-4 md:pb-12">
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-cream/95 backdrop-blur md:hidden"
        aria-label="Main"
      >
        <div className="relative grid grid-cols-5 items-end px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1.5">
          {[NAV[0], NAV[1]].map(({ href, label }) => (
            <TabLink key={href} href={href} label={label} pathname={pathname} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={openPip}
              aria-label="Pip — ask anything, swap meals, log meals"
              className="-mt-6 flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white bg-butter shadow-card transition-transform duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0.5 active:scale-95"
            >
              <Pip mood={moodByHour()} size={44} animated />
            </button>
          </div>
          {[NAV[2], NAV[3]].map(({ href, label }) => (
            <TabLink key={href} href={href} label={label} pathname={pathname} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function TabLink({ href, label, pathname }: { href: string; label: string; pathname: string }) {
  const active = pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[12px] font-bold " +
        (active ? "text-peach-deep" : "text-cocoa-faint")
      }
    >
      <TabIcon href={href} active={active} />
      {label}
    </Link>
  );
}

export function DisclaimerFooter() {
  return (
    <footer className="px-4 pb-4 pt-2 text-center">
      <p className="mx-auto max-w-md text-[12px] leading-relaxed text-cocoa-faint">
        TinyTable offers educational information, not medical advice. Always check with your
        pediatrician, especially for allergies and feeding concerns.{" "}
        <Link href="/privacy" className="whitespace-nowrap font-bold text-cocoa-soft underline underline-offset-2">
          Privacy policy
        </Link>
      </p>
    </footer>
  );
}
