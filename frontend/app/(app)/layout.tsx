"use client";

import { redirect, usePathname } from "next/navigation";

import { useAuth } from "@/lib/auth";
import { useBaby } from "@/lib/use-baby";
import { ToastProvider } from "@/lib/toast";
import { BottomNav } from "@/components/nav/bottom-nav";
import { TopHeader } from "@/components/nav/top-header";
import { LoadingSpinner } from "@/components/nav/loading-spinner";

/**
 * Protected app shell.
 *
 * Two gates run in order before any protected surface renders:
 *
 *   1. Auth guard: while `AuthProvider` is resolving the cached session on
 *      first paint we show the warm loading state — this avoids a logged-out
 *      flicker on refresh. Once resolved, no token means `redirect('/login')`.
 *   2. No-baby guard (P5c Task 2): once auth resolves we also need a baby
 *      profile before non-`/profile` surfaces can render — a brand-new user
 *      without a baby would otherwise land on `/` and stare at a permanent
 *      加载失败. While the profile is loading we show the same warm spinner;
 *      `baby === null` (the `GET /api/baby` 404 path) on any route other than
 *      `/profile` redirects there so the create form can render. `/profile`
 *      is exempt so the form always has somewhere to mount.
 *
 * Both guards short-circuit via `redirect()`, which throws `NEXT_REDIRECT` and
 * aborts the render — the tail of this component only runs when both resolve
 * cleanly (a token AND a baby, OR `/profile` regardless).
 *
 * Layout: renders BOTH navigation variants on every protected page. The mobile
 * `BottomNav` is `md:hidden` and the desktop `TopHeader` is `hidden md:flex`,
 * so exactly one is visually present at each breakpoint; the other is in the
 * DOM but CSS-hidden. `pb-16 md:pb-0` on the shell keeps mobile content clear
 * of the fixed bottom bar without dead-padding desktop.
 *
 * Content is centered with `max-w-5xl` per the design spec §4.4 (lists/cards
 * use the wider max so they don't feel constrained on desktop, but are still
 * capped for readability).
 */
export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token, isLoading } = useAuth();
  const { baby, loading: babyLoading } = useBaby();
  const pathname = usePathname();

  if (isLoading) return <LoadingSpinner />;
  if (!token) redirect("/login");

  // No-baby gate (P5c Task 2): once the session is resolved, also resolve the
  // baby profile before letting any non-/profile surface render — otherwise a
  // new user would land on `/` and stare at a permanent 加载失败. `/profile` is
  // exempt so the create form can render (it owns its own useBaby instance).
  if (babyLoading) return <LoadingSpinner />;
  if (baby === null && pathname !== "/profile") redirect("/profile");

  // ToastProvider wraps the shell so any protected page can surface
  // swap/feedback outcomes without per-page plumbing. Its viewport is fixed and
  // pointer-events-none when empty (see lib/toast.tsx).
  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col bg-background">
        <TopHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-12 md:pt-10">
          {children}
        </main>
        <BottomNav />
      </div>
    </ToastProvider>
  );
}
