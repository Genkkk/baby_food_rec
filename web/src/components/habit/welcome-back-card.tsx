/**
 * WelcomeBackCard (TT-11): kindness at the moment of streak loss. The host
 * (Today) renders it when the streak dropped from >= 2 to 0 on return.
 * Stickers stay; streaks are for the parent, not for us. Dismissed per day.
 */

"use client";

import { HandWavingIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Panel } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { askPip } from "@/lib/pip-bus";
import { track } from "@/lib/track";

const DISMISS_KEY = "tinytable.welcomeback.v1";

export interface WelcomeBackCardProps {
  /** The streak as it stood when she left (>= 2 to show the card). */
  lastStreak: number;
}

export function WelcomeBackCard({ lastStreak }: WelcomeBackCardProps) {
  const app = useApp();
  const today = localIsoDate();
  const [dismissedOn, setDismissedOn] = useState<string | null>(null);
  const tracked = useRef(false);

  useEffect(() => {
    try {
      setDismissedOn(window.localStorage.getItem(DISMISS_KEY));
    } catch {
      // storage blocked: the card shows; dismissal lasts this session
    }
  }, []);

  const shown = app.hydrated && lastStreak >= 2 && dismissedOn !== today;

  useEffect(() => {
    if (shown && !tracked.current) {
      tracked.current = true;
      track("welcome_back_shown");
    }
  }, [shown]);

  const dismiss = () => {
    setDismissedOn(today);
    try {
      window.localStorage.setItem(DISMISS_KEY, today);
    } catch {
      // ignore: next open shows it again
    }
  };

  if (!shown) return null;

  return (
    <Panel as="section" className="relative" aria-label="Welcome back">
      <IconButton label="Dismiss" className="absolute right-2 top-2" onClick={dismiss}>
        <XIcon size={16} weight="bold" aria-hidden />
      </IconButton>
      <div className="flex items-start gap-3 pr-9">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <HandWavingIcon size={22} weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="t-body-strong text-fg">Welcome back. Stickers stay, streaks are for you, not for us.</h2>
          <p className="t-callout mt-1 text-fg-muted">
            Your <span className="tabular">{lastStreak}</span>-day streak reset, and that&apos;s fine. The stickers you earned are
            still in your journal. Start anywhere, even just dinner.
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="tonal"
          onClick={() => {
            askPip("Plan only dinner");
            dismiss();
          }}
        >
          Just dinner tonight?
        </Button>
        <Button
          variant="plain"
          onClick={() => {
            askPip("Set the table");
            dismiss();
          }}
        >
          Plan today
        </Button>
      </div>
    </Panel>
  );
}
