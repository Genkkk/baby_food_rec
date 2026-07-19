"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

import { useMembership } from "@/lib/membership-context";
import { cn } from "@/lib/utils";

/**
 * 「今日剩余 N 次」 indicator chip (journey-UX Task 3).
 *
 * Reads the shared `MembershipProvider` (one fetch of
 * `GET /api/membership/status` on mount) so the SAME quota state drives BOTH
 * the desktop top-header chip and the mobile bottom-nav strip — one source of
 * truth, updated in lock-step by `setRemaining` after each metered call.
 *
 * Three visual states:
 *   - loading / `remaining === null` → subtle skeleton bar (no flash of 0;
 *     `remaining` only becomes a number once the first fetch resolves or a
 *     `setRemaining` lands).
 *   - remaining > 0 → primary-tinted pill (echoes the date-label badge
 *     vocabulary in the today hero — reads as a sibling, not an alert).
 *   - remaining === 0 → warm amber (the same warning vocabulary used by the
 *     exhausted states + the by-ingredients 「还差」 callout) + a
 *     `title="明日 0:00 重置"` tooltip framing "come back tomorrow" rather
 *     than "something broke".
 *
 * `tabular-nums` keeps the digit width stable so the chip doesn't jitter as
 * the count ticks down across interactions.
 */
export function QuotaChip({ className }: { className?: string }) {
  const { remaining, loading } = useMembership();

  if (loading || remaining === null) {
    return (
      <span
        className={cn(
          "inline-flex h-6 w-[5.5rem] items-center justify-center rounded-full bg-muted",
          className,
        )}
        aria-busy="true"
        aria-label="正在加载今日剩余次数"
      >
        <Sparkles
          className="size-3 animate-pulse text-muted-foreground/60"
          strokeWidth={2.4}
          aria-hidden="true"
        />
      </span>
    );
  }

  const exhausted = remaining <= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1",
        exhausted
          ? "bg-amber-500/10 text-amber-700 ring-amber-500/25"
          : "bg-primary/10 text-primary ring-primary/15",
        className,
      )}
      title={exhausted ? "明日 0:00 重置" : "今日剩余免费推荐次数"}
    >
      <Sparkles className="size-3" strokeWidth={2.4} aria-hidden="true" />
      今日剩余&nbsp;<strong className="font-semibold tabular-nums">{remaining}</strong>&nbsp;次
      {exhausted && (
        <Link
          href="/membership"
          className="ml-1 text-xs font-semibold text-primary hover:underline"
        >
          升级解锁
        </Link>
      )}
    </span>
  );
}
