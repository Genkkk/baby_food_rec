"use client";

/**
 * InstallCard (TT-01) — Pip's one ask: "Keep TinyTable on your home screen".
 * Renders only when the browser has actually offered installation
 * (beforeinstallprompt), never when already installed, and stays quiet for
 * the session once dismissed. Lead places it (after the day-1 aha on Today,
 * or in Me).
 */

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Pip } from "@/components/pip/pip";
import { Button, Card, IconButton } from "@/components/ui";
import { INSTALL_DISMISSED_KEY, useBeforeInstallPrompt } from "@/lib/pwa";
import { track } from "@/lib/track";

let shownTracked = false;

function isDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function InstallCard() {
  const { canInstall, promptInstall } = useBeforeInstallPrompt();
  const [dismissed, setDismissed] = useState(isDismissed);
  const show = canInstall && !dismissed;

  useEffect(() => {
    if (show && !shownTracked) {
      shownTracked = true;
      track("install_prompt_shown");
    }
  }, [show]);

  if (!show) return null;

  const dismissForSession = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    } catch {
      /* session storage blocked — hidden for this mount only */
    }
  };

  const add = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") track("install_accepted");
    else track("install_dismissed", { via: "prompt" });
    dismissForSession();
  };

  return (
    <Card tone="paper" className="relative animate-rise p-4" data-testid="install-card">
      <IconButton label="Not now" size={44} tone="ghost" className="absolute right-1.5 top-1.5" onClick={() => { track("install_dismissed", { via: "x" }); dismissForSession(); }}>
        <X className="h-4 w-4" aria-hidden />
      </IconButton>
      <div className="flex items-start gap-3 pr-9">
        <Pip mood="wave" size={44} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[16px] font-bold leading-snug tracking-tight text-cocoa">
            Keep TinyTable on your home screen
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">
            Opens full-screen and works offline at the table — even on flaky Wi-Fi.
          </p>
          <Button variant="ink" className="mt-3" icon={<Plus />} onClick={add}>
            Add to Home screen
          </Button>
        </div>
      </div>
    </Card>
  );
}
