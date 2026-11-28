"use client";

import { CheckIcon, ExportIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button, cn, type ButtonVariant } from "@/components/ds";
import type { DayPlan } from "@/lib/domain/types";
import { track } from "@/lib/track";
import type { ShareCreateResponse, ShareSnapshot } from "./share-types";

/**
 * ShareButton: "Send to partner" (TT-06). One tap: POST the days to
 * /api/share, then hand the link to the system share sheet when the phone has
 * one; otherwise copy the link and say so for two seconds. No "Generate" step,
 * no form: the table is already planned, this just sends it.
 *
 * Feedback lives on the button itself (spinner, then a check that springs in)
 * and, for errors or the manual-copy fallback, in a small bubble anchored
 * under the button so callers' layouts never reflow.
 *
 * The partner's link never carries the host's ?host=1 preview flag.
 */

/** v4 variant names still accepted from older call sites; mapped onto v5. */
type LegacyVariant = "ghost" | "mint" | "berry" | "lilac";

export interface ShareButtonProps {
  /** "Tonight's table" · "Tomorrow's table": the link's title. */
  title: string;
  /** 1 to 7 plans, oldest first. */
  days: DayPlan[];
  babyName?: string;
  /** ISO date of the first day. */
  date: string;
  label?: string;
  variant?: ButtonVariant | LegacyVariant;
  size?: "sm" | "md" | "lg";
  profileUnits?: "us" | "metric";
  className?: string;
  /** One line that travels with the link into a text or thread. */
  text?: string;
  /** Which edge the feedback bubble aligns to. Use "end" near the right edge. */
  bubbleAlign?: "start" | "end";
}

type Status = "idle" | "loading" | "copied" | "error" | "link";

const LEGACY: Record<LegacyVariant, ButtonVariant> = { ghost: "plain", mint: "tonal", berry: "secondary", lilac: "secondary" };

function v5Variant(v: ShareButtonProps["variant"]): ButtonVariant {
  if (!v) return "secondary";
  return (LEGACY as Record<string, ButtonVariant>)[v] ?? (v as ButtonVariant);
}

/** The partner's link, absolute; the host's preview flag stays behind. */
export function cleanShareUrl(url: string, origin: string): string {
  const u = new URL(url, origin);
  u.searchParams.delete("host");
  return u.href;
}

/** What the system share sheet says above the link. */
export function defaultShareText(title: string, babyName?: string): string {
  return title + " for " + (babyName?.trim() || "the baby") + ", planned with TinyTable.";
}

async function offerShare(title: string, text: string, url: string): Promise<"shared" | "cancelled" | "unavailable"> {
  if (typeof navigator.share !== "function") return "unavailable";
  try {
    await navigator.share({ title, text, url });
    return "shared";
  } catch (err) {
    // AbortError = the parent closed the sheet; that is a choice, not a failure.
    return (err as { name?: string } | null)?.name === "AbortError" ? "cancelled" : "unavailable";
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator.clipboard?.writeText !== "function") return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ShareButton({
  title,
  days,
  babyName,
  date,
  label = "Share",
  variant = "secondary",
  size = "md",
  profileUnits = "us",
  className = "",
  text,
  bubbleAlign = "start",
}: ShareButtonProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [link, setLink] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const run = async () => {
    if (status === "loading") return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    setStatus("loading");
    try {
      const payload: ShareSnapshot = { title, babyName, date, days, profileUnits };
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("share_failed");
      const data = (await res.json()) as ShareCreateResponse;
      const url = cleanShareUrl(data.url, window.location.origin);
      setLink(url);
      track("share_created", { days: days.length });

      const outcome = await offerShare(title, text ?? defaultShareText(title, babyName), url);
      if (outcome !== "unavailable") {
        setStatus("idle");
        return;
      }
      if (await copyText(url)) {
        setStatus("copied");
        timer.current = window.setTimeout(() => setStatus("idle"), 2000);
        return;
      }
      // No share sheet and no clipboard (older browser, insecure context):
      // show the link itself so a long-press can still copy it.
      setStatus("link");
    } catch {
      setStatus("error");
    }
  };

  const busy = status === "loading";
  const copied = status === "copied";
  const name = busy ? "Sharing…" : copied ? "Link copied" : status === "error" ? "Try again" : label;

  const icon = (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={copied ? "check" : "share"}
        aria-hidden
        className="inline-flex"
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.4, opacity: 0 }}
        transition={{ type: "spring", stiffness: 700, damping: 30 }}
      >
        {copied ? <CheckIcon size={18} weight="bold" /> : <ExportIcon size={18} weight="bold" />}
      </motion.span>
    </AnimatePresence>
  );

  const bubble = status === "error" || (status === "link" && link);

  return (
    <div className={cn("relative inline-flex", className)}>
      <Button
        variant={copied ? "tonal" : v5Variant(variant)}
        size={size}
        icon={icon}
        loading={busy}
        onClick={() => void run()}
      >
        {name}
      </Button>

      <AnimatePresence>
        {bubble ? (
          <motion.div
            key={status}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 600, damping: 36 }}
            className={cn(
              "absolute top-full z-30 mt-2 flex w-max max-w-[min(18rem,calc(100vw-2rem))] items-start gap-2 rounded-control bg-surface py-2 pl-3 pr-1 shadow-floating",
              bubbleAlign === "end" ? "right-0 origin-top-right" : "left-0 origin-top-left",
            )}
          >
            {status === "error" ? (
              <p role="alert" className="t-footnote flex min-w-0 flex-1 items-start gap-1.5 py-2 text-danger">
                <WarningCircleIcon size={16} weight="fill" aria-hidden className="mt-0.5 shrink-0" />
                Couldn’t make the link. Check your connection and try again.
              </p>
            ) : (
              <div className="min-w-0 flex-1 py-1">
                <p className="t-footnote text-fg-subtle">Press and hold to copy:</p>
                <a href={link ?? undefined} className="t-footnote block select-all break-all font-semibold text-brand underline underline-offset-2">
                  {link}
                </a>
              </div>
            )}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setStatus("idle")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-subtle transition-colors hover:bg-fg/[0.06] hover:text-fg"
            >
              <XIcon size={14} weight="bold" aria-hidden />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <span className="sr-only" role="status">
        {copied ? "Link copied. Paste it into a text or email." : ""}
      </span>
    </div>
  );
}
