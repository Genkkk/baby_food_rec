"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/track";
import { isStandalone } from "@/lib/pwa";

/** Set for the rest of the browser session once `app_open` has been sent. */
export const SESSION_KEY = "tinytable.analytics.opened";
/** First day this browser opened TinyTable; its presence makes the next session "returning". */
export const SEEN_KEY = "tinytable.analytics.firstOpen";

/** "/s/AbC123?x" -> "/s/[token]"; at most two path segments. Mirrors the server's normalizeRoute. */
export function routeForAnalytics(pathname: string | null): string {
  const segs = (pathname ?? "/").split(/[?#]/)[0].split("/").filter(Boolean).slice(0, 2);
  if (segs[0] === "s" && segs.length > 1) segs[1] = "[token]";
  return ("/" + segs.join("/")).slice(0, 40);
}

/**
 * Sends `app_open` once per browser session (sessionStorage), with the entry
 * route, whether the installed PWA is running and whether this browser has
 * opened TinyTable before. Renders nothing. Owner pages are not counted.
 */
export function AppOpenBeacon() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* storage blocked: one open per page load is the best we can do */
    }
    let returning = false;
    try {
      returning = window.localStorage.getItem(SEEN_KEY) !== null;
      if (!returning) window.localStorage.setItem(SEEN_KEY, new Date().toISOString().slice(0, 10));
    } catch {
      /* storage blocked */
    }
    track("app_open", { route: routeForAnalytics(pathname), standalone: isStandalone(), returning });
    // Once per mount: the root layout never remounts on client navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
