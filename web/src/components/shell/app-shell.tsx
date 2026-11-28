"use client";

import {
  BowlFoodIcon,
  CalendarDotsIcon,
  ChartLineUpIcon,
  SparkleIcon,
  SunIcon,
  UserCircleIcon,
  type Icon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ds/cn";
import { useApp } from "@/lib/app-state";
import { formatAge } from "@/lib/format";
import { openPip } from "@/lib/pip-bus";
import { Logo } from "./logo";

/**
 * v5 app shell.
 *  phone:   translucent top bar (baby + Ask Pip) · page · bottom tab bar
 *  md+:     left sidebar (brand, nav, Ask Pip, baby) · page column
 *  /cook:   immersive, no chrome
 */

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  /** Other route prefixes that light this tab. */
  match: string[];
}

export const NAV: NavItem[] = [
  { href: "/today", label: "Today", icon: SunIcon, match: ["/today"] },
  { href: "/week", label: "Week", icon: CalendarDotsIcon, match: ["/week"] },
  { href: "/explore", label: "Foods", icon: BowlFoodIcon, match: ["/explore", "/recipes", "/pantry", "/foods"] },
  { href: "/journal", label: "Progress", icon: ChartLineUpIcon, match: ["/journal", "/allergens"] },
  { href: "/me", label: "Me", icon: UserCircleIcon, match: ["/me", "/pricing"] },
];

/** Routes whose content benefits from a wider column on desktop. */
const WIDE = ["/explore", "/week", "/journal", "/allergens", "/pantry"];

function isActive(item: NavItem, pathname: string) {
  return item.match.some((m) => pathname === m || pathname.startsWith(m + "/"));
}

function BabyChip({ compact = false }: { compact?: boolean }) {
  const { state } = useApp();
  const p = state.profile;
  if (!p) return null;
  const name = p.name?.trim() || "Baby";
  return (
    <Link
      href="/me"
      aria-label={"Profile for " + name}
      className={cn(
        "flex min-h-11 items-center gap-2.5 rounded-full transition-colors hover:bg-fg/[0.04]",
        compact ? "pl-1 pr-3" : "w-full px-2 py-2",
      )}
    >
      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-heading text-[15px] font-semibold text-brand-fg">
        {name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 text-left leading-tight">
        <span className="block max-w-[9rem] truncate text-[15px] font-semibold text-fg">{name}</span>
        {p.birthDate ? <span className="block text-[12px] font-medium text-fg-subtle">{formatAge(p.birthDate)}</span> : null}
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const immersive = pathname.startsWith("/cook");
  const wide = WIDE.some((w) => pathname === w || pathname.startsWith(w + "/"));

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* ---------- md+: sidebar ---------- */}
      <aside
        hidden={immersive}
        className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-hairline px-4 pb-5 pt-6 md:flex"
      >
        <Link href="/today" aria-label="TinyTable home" className="flex min-h-11 items-center px-2">
          <Logo />
        </Link>
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => {
            const active = isActive(item, pathname);
            const IconCmp = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-11 items-center gap-3 rounded-full px-3.5 text-[15px] font-semibold transition-colors duration-150",
                  active ? "text-brand-fg" : "text-fg-muted hover:bg-fg/[0.04] hover:text-fg",
                )}
              >
                {active ? (
                  <motion.span layoutId="side-active" aria-hidden className="absolute inset-0 -z-10 rounded-full bg-brand-soft" transition={{ type: "spring", stiffness: 500, damping: 40 }} />
                ) : null}
                <IconCmp size={22} weight={active ? "fill" : "regular"} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={openPip}
          className="mt-6 flex h-11 items-center gap-2.5 rounded-full bg-surface px-4 text-[15px] font-semibold text-fg shadow-raised transition-[transform,background-color] hover:bg-sunken/60 active:scale-[0.97]"
        >
          <SparkleIcon size={18} weight="fill" className="text-brand" aria-hidden />
          Ask Pip
        </button>
        <div className="mt-auto border-t border-hairline pt-3">
          <BabyChip />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ---------- phone: top bar ---------- */}
        <header
          hidden={immersive}
          className="sticky top-0 z-40 border-b border-transparent bg-canvas/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
        >
          <div className="flex h-14 items-center justify-between gap-2 px-3">
            <BabyChip compact />
            <button
              type="button"
              onClick={openPip}
              aria-label="Ask Pip"
              className="flex h-11 items-center gap-2 rounded-full px-3.5 text-[15px] font-semibold text-fg transition-colors hover:bg-fg/[0.05]"
            >
              <SparkleIcon size={20} weight="fill" className="text-brand" aria-hidden />
              Ask Pip
            </button>
          </div>
        </header>

        <main
          id="main"
          className={cn(
            "mx-auto w-full flex-1 px-4 pb-6 pt-2 sm:px-6 md:px-10 md:pb-10 md:pt-8",
            immersive ? "max-w-none p-0 sm:p-0 md:p-0" : wide ? "max-w-[1040px]" : "max-w-[720px]",
          )}
        >
          {children}
        </main>

        {!immersive ? <DisclaimerFooter /> : null}
      </div>

      {/* ---------- phone: tab bar ---------- */}
      <nav
        aria-label="Main"
        hidden={immersive}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
      >
        <ul className="mx-auto grid h-[60px] max-w-lg grid-cols-5">
          {NAV.map((item) => {
            const active = isActive(item, pathname);
            const IconCmp = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors duration-150 active:opacity-70",
                    active ? "text-brand" : "text-fg-subtle",
                  )}
                >
                  <IconCmp size={25} weight={active ? "fill" : "regular"} aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function DisclaimerFooter() {
  return (
    <footer className="px-6 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] pt-4 text-center md:pb-8">
      <p className="mx-auto max-w-md text-[12px] leading-relaxed text-fg-subtle">
        TinyTable offers educational information, not medical advice. Always check with your pediatrician, especially for allergies and
        feeding concerns.{" "}
        <Link href="/privacy" className="whitespace-nowrap font-semibold text-fg-muted underline underline-offset-2">
          Privacy policy
        </Link>
      </p>
    </footer>
  );
}
