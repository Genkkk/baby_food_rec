"use client";

import { redirect } from "next/navigation";

import { useAuth } from "@/lib/auth";
import { ToastProvider } from "@/lib/toast";
import { BottomNav } from "@/components/nav/bottom-nav";
import { TopHeader } from "@/components/nav/top-header";
import { LoadingSpinner } from "@/components/nav/loading-spinner";

/**
 * Protected app shell.
 *
 * Auth guard: while `AuthProvider` is resolving the cached session on first
 * paint we show the warm loading state — this avoids a logged-out flicker on
 * refresh (the brief calls this out explicitly). Once resolved, no token means
 * `redirect('/login')`, which throws `NEXT_REDIRECT` and aborts this render.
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

  if (isLoading) return <LoadingSpinner />;
  if (!token) redirect("/login");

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
