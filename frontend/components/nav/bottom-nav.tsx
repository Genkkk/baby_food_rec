"use client";

import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import {
  isDestinationActive,
  NAV_DESTINATIONS,
  type NavDestination,
} from "./destinations";
import { QuotaChip } from "./quota-chip";

/**
 * Mobile navigation: fixed bottom bar, `<md` only.
 *
 * 3 tabs with icon + label and ≥44px tap targets. The active tab gets a soft
 * primary tint plus a small top indicator bar (a common bottom-nav convention
 * that survives even when the icon color is muted for accessibility).
 *
 * Placeholder tabs (P5b/P5c) render as disabled buttons with an inline
 * "即将推出" pill so a tap gives feedback rather than dead-ending into a 404.
 * They're real, visible destinations — just not built yet — which matches the
 * brief: "render them but mark disabled".
 *
 * A slim quota strip (journey-UX Task 3) sits directly ABOVE the tab bar so
 * the「今日剩余 N 次」 indicator is persistent on every mobile page/state too
 * — not just the today ready state. The strip + nav share ONE fixed container
 * so they stack naturally (no fragile bottom-offset math) and the iOS home
 * indicator is still respected via the nav's safe-area padding.
 *
 * Desktop gets `TopHeader` instead; this whole stack is `md:hidden`.
 */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <div
      aria-hidden={false}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 md:hidden",
        // Respect the iOS home indicator + sink gesture for one-handed reach.
        "pb-[env(safe-area-inset-bottom)]",
      )}
    >
      {/* Quota strip — slim, full-width, directly atop the tab bar. */}
      <div
        className={cn(
          "flex items-center justify-center border-t border-border/60 bg-card/95 px-4 py-1.5 backdrop-blur-md",
          "shadow-[0_-8px_20px_-14px_rgba(28,25,23,0.10)]",
        )}
      >
        <QuotaChip />
      </div>
      <nav
        aria-label="主导航"
        className={cn(
          // Warm floating bar: opaque card on a hairline border with a soft top
          // shadow so content scrolling underneath is subtly occluded.
          "border-t border-border/80 bg-card/95 backdrop-blur-md",
          "shadow-[0_-8px_30px_-12px_rgba(28,25,23,0.12)]",
        )}
      >
        <ul className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-1.5">
          {NAV_DESTINATIONS.map((dest) => (
            <li key={dest.href} className="flex-1">
              <TabButton
                destination={dest}
                active={isDestinationActive(dest.href, pathname)}
              />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function TabButton({
  destination,
  active,
}: {
  destination: NavDestination;
  active: boolean;
}) {
  const { label, shortLabel, icon: Icon, enabled } = destination;

  if (!enabled) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        className={cn(
          "flex min-h-[3.75rem] w-full flex-col items-center justify-center gap-1 rounded-xl px-2 py-2",
          "cursor-not-allowed text-muted-foreground/60",
        )}
      >
        <span className="relative">
          <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
          <span
            className="absolute -top-1.5 -right-2 rounded-full bg-muted px-1 py-px text-[0.55rem] font-medium leading-none text-muted-foreground ring-1 ring-border/60"
            aria-hidden="true"
          >
            即将
          </span>
        </span>
        <span className="text-[0.7rem] font-medium leading-none">
          {shortLabel}
        </span>
      </button>
    );
  }

  return (
    <a
      href={destination.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-[3.75rem] w-full flex-col items-center justify-center gap-1 rounded-xl px-2 py-2",
        "transition-colors",
        active
          ? "text-primary"
          : "text-muted-foreground hover:text-foreground active:text-foreground",
      )}
    >
      {/* Active indicator bar — sits at the top edge of the tab. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0 h-0.5 rounded-full bg-primary transition-all duration-200",
          active ? "w-7 opacity-100" : "w-0 opacity-0",
        )}
      />
      {/* Soft active wash behind the icon — reads as "selected" even at a glance. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1.5 size-9 rounded-full bg-primary/10 transition-opacity duration-200",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <Icon
        className="relative size-5"
        strokeWidth={active ? 2.4 : 2}
        aria-hidden="true"
      />
      <span className="relative text-[0.7rem] font-medium leading-none">
        {label}
      </span>
    </a>
  );
}
