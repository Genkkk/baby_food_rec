"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown } from "lucide-react";

import { useMembership } from "@/lib/membership-context";
import { cn } from "@/lib/utils";
import {
  isDestinationActive,
  NAV_DESTINATIONS,
  type NavDestination,
} from "./destinations";
import { QuotaChip } from "./quota-chip";

/**
 * Desktop navigation: sticky top header, `md+` only.
 *
 * Logo (bowl + sprout mark + wordmark) on the left, the three destinations as
 * horizontal links on the right. The active link picks up the primary tint and
 * an animated underline; placeholder links (P5b/P5c) render as visibly disabled
 * with a "即将推出" pill so desktop users see the full product shape without
 * risking a 404.
 *
 * Mobile gets `BottomNav` instead; this component is `hidden md:flex`.
 */
export function TopHeader() {
  const pathname = usePathname();
  const { isVip } = useMembership();
  return (
    <header
      className={cn(
        "sticky top-0 z-40 hidden md:flex",
        // Warm glass: opaque-ish card on a hairline border with a soft blur so
        // long scrolls feel layered, not flat.
        "border-b border-border/70 bg-background/80 backdrop-blur-md",
      )}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-6 px-6 py-3">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-full pl-1 pr-3 py-1 transition-colors hover:bg-muted/60"
          aria-label="宝宝辅食推荐 · 首页"
        >
          <BrandMark className="size-9 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-3" />
          <span className="flex flex-col leading-none">
            <span className="text-[0.95rem] font-bold tracking-tight text-foreground">
              宝宝辅食
            </span>
            <span className="mt-0.5 text-[0.65rem] font-medium tracking-[0.18em] text-muted-foreground">
              每一口都用心
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-3">
          {/* Global quota indicator (journey-UX Task 3) — persisted in the
              header so it's visible on every desktop page/state, not just the
              today ready state. Reads the shared MembershipProvider (billing
              v2; was QuotaProvider). */}
          <QuotaChip />
          {/* Upgrade CTA (billing v2 / FE-T3) — desktop-only, free users only.
              Uses the canonical primary-CTA vocabulary (bg-primary + soft
              shadow) so it reads as the most prominent action in the header
              and routes users to /membership. VIPs see nothing here — their
              tier is communicated on /membership itself. */}
          {!isVip && (
            <Link
              href="/membership"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
            >
              <Crown className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
              升级会员
            </Link>
          )}
          <nav aria-label="主导航">
            <ul className="flex items-center gap-1">
              {NAV_DESTINATIONS.map((dest) => (
                <li key={dest.href}>
                  <DesktopLink
                    destination={dest}
                    active={isDestinationActive(dest.href, pathname)}
                  />
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}

function DesktopLink({
  destination,
  active,
}: {
  destination: NavDestination;
  active: boolean;
}) {
  const { label, icon: Icon, enabled } = destination;

  if (!enabled) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium",
          "cursor-not-allowed text-muted-foreground/55",
        )}
      >
        {label}
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[0.6rem] font-medium leading-none text-muted-foreground ring-1 ring-border/60">
          即将推出
        </span>
      </button>
    );
  }

  return (
    <Link
      href={destination.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
        active
          ? "text-primary"
          : "text-foreground/70 hover:bg-muted/70 hover:text-foreground",
      )}
    >
      <Icon className="size-4" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
      {label}
      {/* Animated underline — only the active link shows it. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute -bottom-px left-3.5 right-3.5 h-0.5 rounded-full bg-primary transition-opacity duration-200",
          active ? "opacity-100" : "opacity-0",
        )}
      />
    </Link>
  );
}

/** Compact bowl + sprouting-leaf logo for the header wordmark. */
function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="宝宝辅食 logo" className={className}>
      <circle cx="60" cy="60" r="50" fill="var(--secondary)" opacity="0.14" />
      <g
        stroke="var(--primary)"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      >
        <path d="M50 36 C 46 32 54 28 50 24" />
        <path d="M70 36 C 74 32 66 28 70 24" />
      </g>
      <g fill="var(--secondary)">
        <path d="M60 60 C 52 54 44 54 40 58 C 44 66 54 68 60 62 Z" opacity="0.92" />
        <path d="M60 60 C 68 52 78 52 82 57 C 78 66 66 68 60 62 Z" opacity="0.78" />
      </g>
      <path
        d="M60 62 L 60 72"
        stroke="var(--secondary)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="60"
        cy="72"
        rx="30"
        ry="7"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="4"
      />
      <path
        d="M30 72 A 30 28 0 0 0 90 72 Z"
        fill="var(--primary)"
        opacity="0.18"
        stroke="var(--primary)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
