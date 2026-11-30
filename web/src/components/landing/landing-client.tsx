"use client";

/**
 * LandingClient: the landing's only piece of app state. The page itself is
 * server-rendered (SEO, fast first paint); once storage hydrates, a returning
 * parent (a profile exists) is sent straight to /today, with a quiet cover so
 * the marketing page does not flash.
 */

import { useEffect, useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ds";
import { LogoMark } from "@/components/shell/logo";
import { useApp } from "@/lib/app-state";

export function LandingClient({ children }: { children: ReactNode }) {
  const { hydrated, state } = useApp();
  const [redirected, setRedirected] = useState(false);
  const returning = hydrated && !!state.profile;

  useEffect(() => {
    if (returning && !redirected) {
      setRedirected(true);
      window.location.replace("/today");
    }
  }, [returning, redirected]);

  return (
    <>
      {children}
      {returning ? (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-canvas" role="status" aria-live="polite">
          <LogoMark size={44} />
          <p className="t-callout text-fg-muted">Opening today&apos;s table</p>
          <Skeleton className="h-1.5 w-32 rounded-full" />
        </div>
      ) : null}
    </>
  );
}
