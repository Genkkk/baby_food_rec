/**
 * WelcomeBackCard (TT-11) — kindness at the moment of streak loss. The
 * host (Today) renders it when the streak dropped from ≥ 2 to 0 on return;
 * stickers stay, streaks are for the parent, not for us. Dismissed per day.
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { Pip } from "@/components/pip/pip";
import { Button, Card, IconButton } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { askPip } from "@/lib/pip-bus";
import { track } from "@/lib/track";

const DISMISS_KEY = "tinytable.welcomeback.v1";

export interface WelcomeBackCardProps {
  /** The streak as it stood when she left (≥ 2 to show the card). */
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
      // storage blocked — the card shows; dismissal lasts this session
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
      // ignore — next open shows it again
    }
  };

  if (!shown) return null;

  return (
    <Card tone="butter" className="relative animate-pop p-4" aria-label="Welcome back">
      <IconButton label="Dismiss" tone="secondary" className="absolute right-3 top-3" onClick={dismiss}>
        <svg
          viewBox="0 0 20 20"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      </IconButton>

      <div className="flex items-start gap-3">
        <Pip mood="wave" size={64} animated className="shrink-0" />
        <div className="min-w-0 flex-1 pr-7">
          <h2 className="font-display text-[20px] font-extrabold leading-tight tracking-tight text-cocoa">
            Welcome back — stickers stay, streaks are for you, not for us.
          </h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-cocoa-soft">
            Your <span className="nums">{lastStreak}</span>-day streak reset, and that’s fine. The
            stickers you earned are still in your journal — start anywhere, even just dinner.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                askPip("Plan only dinner");
                dismiss();
              }}
            >
              Just dinner tonight?
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                askPip("Set the table");
                dismiss();
              }}
            >
              Plan today
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
