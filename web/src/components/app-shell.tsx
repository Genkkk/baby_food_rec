"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useApp } from "@/lib/app-state";
import { openPip } from "@/lib/pip-bus";
import { Pip } from "@/components/pip/pip";
import { Logo } from "@/components/pip/logo";

/**
 * v4 app shell. A quiet top bar (wordmark + baby chip) that pages sit under
 * with their own large titles, and a floating ink capsule tab bar with Pip
 * raised in the centre. On md+ the nav moves into the top bar.
 */

const NAV = [
  { href: "/today", label: "Today" },
  { href: "/journal", label: "Journal" },
  { href: "/explore", label: "Explore" },
  { href: "/me", label: "Me" },
] as const;

function TabIcon({ href, active }: { href: string; active: boolean }) {
  const sw = active ? 2.4 : 2;
  const common = {
    viewBox: "0 0 24 24",
    className: "h-[22px] w-[22px]",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: sw,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (href === "/today")
    return (
      <svg {...common}>
        {/* a plate seen from above */}
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="4.5" fill={active ? "currentColor" : "none"} />
      </svg>
    );
  if (href === "/journal")
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="4.5" />
        <path d="M4 9.5h16M9 4v3M15 4v3" />
        {active ? <circle cx="12" cy="14.5" r="2" fill="currentColor" /> : null}
      </svg>
    );
  if (href === "/explore")
    return (
      <svg {...common}>
        <circle cx="11" cy="11" r="6.5" fill={active ? "currentColor" : "none"} fillOpacity={0.18} />
        <path d="M20 20l-4.2-4.2" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="8.5" r="3.8" fill={active ? "currentColor" : "none"} fillOpacity={0.18} />
      <path d="M5 20c1.2-3.4 3.8-5.2 7-5.2s5.8 1.8 7 5.2" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state } = useApp();
  const babyName = state.profile?.name?.trim();
  // Cook mode is a full-screen "stove" room: the shell chrome steps aside (and leaves the a11y tree).
  const immersive = pathname.startsWith("/cook");
  const moodByHour = () => {
    const h = new Date().getHours();
    return h >= 19 || h < 6 ? "sleepy" : h < 12 ? "wave" : "happy";
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="relative z-30" hidden={immersive}>
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-5">
          <Link href="/today" aria-label="TinyTable home" className="flex min-h-11 items-center">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 rounded-full bg-paper p-1 shadow-card md:flex" aria-label="Main">
            {NAV.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={
                    "rounded-full px-4 py-2 font-display text-[14px] font-bold transition-colors " +
                    (active ? "bg-ink text-cream" : "text-cocoa-soft hover:text-cocoa")
                  }
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            {babyName ? (
              <Link
                href="/me"
                className="flex h-11 items-center gap-2 rounded-full bg-paper pl-1.5 pr-3.5 shadow-card md:hidden"
                aria-label={"Profile for " + babyName}
              >
                <span
                  aria-hidden
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-peach font-display text-[14px] font-extrabold text-white"
                >
                  {babyName.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[7rem] truncate font-display text-[14px] font-bold text-cocoa">{babyName}</span>
              </Link>
            ) : null}
            <button
              type="button"
              onClick={openPip}
              aria-label="Ask Pip"
              className="hidden h-11 items-center gap-2 rounded-full bg-ink pl-4 pr-1.5 font-display text-[14px] font-bold text-cream transition-transform active:scale-[0.97] md:flex"
            >
              Ask Pip
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-butter">
                <Pip mood="happy" size={26} />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-5 pb-36 pt-2 md:pb-16">
        {children}
      </main>

      <nav
        hidden={immersive}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        aria-label="Main"
      >
        <div className="pointer-events-auto relative mx-auto grid max-w-md grid-cols-5 items-center rounded-full bg-ink/95 px-1.5 py-1.5 shadow-float backdrop-blur-xl">
          {[NAV[0], NAV[1]].map(({ href, label }) => (
            <TabLink key={href} href={href} label={label} pathname={pathname} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={openPip}
              aria-label="Pip — ask anything, swap meals, log meals"
              className="-mt-7 flex h-[62px] w-[62px] items-center justify-center rounded-full bg-butter shadow-[0_0_0_5px_var(--color-oat),0_10px_20px_-6px_rgba(42,29,23,0.45)] transition-transform duration-150 ease-out active:scale-95"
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
        "flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-bold tracking-[0.01em] transition-colors duration-200 " +
        (active ? "bg-cream/[0.12] text-butter" : "text-cream/60 hover:text-cream")
      }
    >
      <TabIcon href={href} active={active} />
      {label}
    </Link>
  );
}

export function DisclaimerFooter() {
  return (
    <footer className="pb-4 pt-10 text-center">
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
