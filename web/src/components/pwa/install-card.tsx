"use client";

/**
 * InstallCard (TT-01): the one ask, "Keep TinyTable on your home screen".
 * Renders only when the browser has actually offered installation
 * (beforeinstallprompt), never when already installed, and stays quiet for
 * the session once dismissed. Lives in Today's quieter secondary content.
 */

import { DeviceMobileIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button, IconButton, Panel } from "@/components/ds";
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
      /* session storage blocked: hidden for this mount only */
    }
  };

  const add = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") track("install_accepted");
    else track("install_dismissed", { via: "prompt" });
    dismissForSession();
  };

  return (
    <Panel as="section" className="relative animate-enter" aria-label="Install TinyTable" data-testid="install-card">
      <IconButton
        label="Not now"
       
        className="absolute right-2 top-2"
        onClick={() => {
          track("install_dismissed", { via: "x" });
          dismissForSession();
        }}
      >
        <XIcon size={16} weight="bold" aria-hidden />
      </IconButton>
      <div className="flex items-start gap-3 pr-9">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sunken text-fg-muted">
          <DeviceMobileIcon size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-body-strong text-fg">Keep TinyTable on your home screen</p>
          <p className="t-footnote mt-0.5 text-fg-subtle">Opens full screen and works offline at the table, even on flaky Wi-Fi.</p>
          <Button variant="tonal" className="mt-3" icon={<PlusIcon size={16} weight="bold" aria-hidden />} onClick={add}>
            Add to Home screen
          </Button>
        </div>
      </div>
    </Panel>
  );
}
