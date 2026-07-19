"use client";

import { redirect, usePathname } from "next/navigation";

import { useAuth } from "@/lib/auth";
import { BabyProvider, useBabyCtx } from "@/lib/baby-context";
import { MembershipProvider } from "@/lib/membership-context";
import { ToastProvider } from "@/lib/toast";
import { BottomNav } from "@/components/nav/bottom-nav";
import { TopHeader } from "@/components/nav/top-header";
import { LoadingSpinner } from "@/components/nav/loading-spinner";

/**
 * Protected app shell.
 *
 * `<BabyProvider>` wraps the shell (and is therefore ABOVE the gate logic in
 * `AppShell`) so the no-baby gate AND `/profile` share ONE baby instance via
 * `useBabyCtx()`. This is the P5c final-review fix C1: previously the layout
 * and `/profile` each called `useBaby()` independently, and since the layout
 * does not remount on client-side `router.push`, a freshly-created baby left
 * the layout's instance stale at `null` → the gate bounced the user back to
 * `/profile` in a loop. One shared context means `CreateBabyForm`'s
 * `refetch()` updates the same `baby` the gate reads, so `router.push("/")`
 * lands on today instead of redirecting back.
 *
 * Two gates run in order before any protected surface renders:
 *
 *   1. Auth guard: while `AuthProvider` is resolving the cached session on
 *      first paint we show the warm loading state — this avoids a logged-out
 *      flicker on refresh. Once resolved, no token means `redirect('/login')`.
 *   2. No-baby gate (P5c Task 2): once auth resolves we also need a baby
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
  // The provider lives outside the gate so the single `useBaby()` fetch is
  // shared by both the gate (`AppShell`) and `/profile`. Splitting into a
  // child component is required: a component can't read its own provider.
  return (
    <BabyProvider>
      <AppShell>{children}</AppShell>
    </BabyProvider>
  );
}

function AppShell({ children }: { children: React.ReactNode }) {
  const { token, isLoading } = useAuth();
  const { baby, loading: babyLoading } = useBabyCtx();
  const pathname = usePathname();

  if (isLoading) return <LoadingSpinner />;
  if (!token) redirect("/login");

  // No-baby gate (P5c Task 2): once the session is resolved, also resolve the
  // baby profile before letting any non-/profile surface render — otherwise a
  // new user would land on `/` and stare at a permanent 加载失败. `/profile`
  // is exempt so the create form can render (it reads the same shared
  // context, so a successful create + refetch flips this gate to pass).
  if (babyLoading) return <LoadingSpinner />;
  if (baby === null && pathname !== "/profile") redirect("/profile");

  // ToastProvider wraps the shell so any protected page can surface
  // swap/feedback outcomes without per-page plumbing. Its viewport is fixed
  // and pointer-events-none when empty (see lib/toast.tsx).
  //
  // MembershipProvider (billing v2) sits inside the protected return so it
  // only fetches `GET /api/membership/status` once BOTH gates pass (a token
  // AND a baby exist). It is the single source of truth for BOTH quota
  // (remaining/dailyQuota) AND membership (tier/isVip/expiresAt/plans), and
  // exposes the same `setRemaining` sync primitive the old QuotaProvider did
  // so today / by-ingredients can sync the count after each metered call.
  return (
    <ToastProvider>
      <MembershipProvider>
        <div className="flex min-h-dvh flex-col bg-background">
          <TopHeader />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-12 md:pt-10">
            {children}
          </main>
          <BottomNav />
        </div>
      </MembershipProvider>
    </ToastProvider>
  );
}
