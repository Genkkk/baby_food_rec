"use client";

import type { ReactNode } from "react";
import { Pip } from "./pip";

/**
 * PipBubble — Pip on the left, a rounded speech bubble on the right. The
 * default surface for everything Pip says on a page (nudges, reasons, notes).
 */

export type BubbleTone = "paper" | "cream" | "butter" | "mint" | "peach" | "berry" | "sky" | "lilac";

const TONE_BG: Record<BubbleTone, string> = {
  paper: "bg-paper",
  cream: "bg-cream",
  butter: "bg-butter-soft",
  mint: "bg-mint-soft",
  peach: "bg-peach-soft",
  berry: "bg-berry-soft",
  sky: "bg-sky-soft",
  lilac: "bg-lilac-soft",
};

export interface PipBubbleProps {
  mood?: Parameters<typeof Pip>[0]["mood"];
  size?: number;
  tone?: BubbleTone;
  className?: string;
  children?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export function PipBubble({
  mood = "happy",
  size = 44,
  tone = "paper",
  className = "",
  children,
  actionLabel,
  onAction,
}: PipBubbleProps) {
  return (
    <div className={"flex items-start gap-2.5 " + className}>
      <Pip mood={mood} size={size} className="shrink-0" />
      <div
        className={
          "relative min-w-0 flex-1 rounded-[20px] rounded-tl-md px-4 py-3 " +
          TONE_BG[tone] +
          (tone === "paper" ? " shadow-card" : "")
        }
      >
        {children ? <div className="text-[15px] leading-relaxed text-cocoa">{children}</div> : null}
        {actionLabel && onAction ? (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={onAction}
              className="min-h-10 rounded-full bg-ink px-4 font-display text-[13px] font-bold text-cream transition-[transform,background-color] duration-150 ease-out hover:bg-ink-2 active:scale-[0.97]"
            >
              {actionLabel}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
