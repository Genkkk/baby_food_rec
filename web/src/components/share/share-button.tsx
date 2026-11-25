"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import type { DayPlan } from "@/lib/domain/types";
import { track } from "@/lib/track";
import type { ShareCreateResponse, ShareSnapshot } from "./share-types";

/**
 * ShareButton — "Send to partner" (TT-06). One tap: POST the days to
 * /api/share, then hand the link to the system share sheet when the phone has
 * one; otherwise copy the link and say so for two seconds. No "Generate" step,
 * no sheet to fill in — the table is already planned, this just sends it.
 *
 * The partner's link never carries the host's ?host=1 preview flag.
 */

export interface ShareButtonProps {
  /** "Tonight's table" · "Tomorrow's table" — the link's title. */
  title: string;
  /** 1–7 plans (today and/or tomorrow), oldest first. */
  days: DayPlan[];
  babyName?: string;
  /** ISO date of the first day. */
  date: string;
  label?: string;
  variant?: "primary" | "secondary" | "ghost" | "mint" | "berry" | "lilac";
  size?: "sm" | "md" | "lg";
  profileUnits?: "us" | "metric";
  className?: string;
  /** One line that travels with the link into a text or thread. */
  text?: string;
}

type Status = "idle" | "loading" | "copied" | "error" | "link";

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10 12.5V3.5M6.5 6.5 10 3l3.5 3.5" />
      <path d="M4.5 10.5v5A1.5 1.5 0 0 0 6 17h8a1.5 1.5 0 0 0 1.5-1.5v-5" />
    </svg>
  );
}

/** The partner's link, absolute — the host's preview flag stays behind. */
export function cleanShareUrl(url: string, origin: string): string {
  const u = new URL(url, origin);
  u.searchParams.delete("host");
  return u.href;
}

/** What the system share sheet says above the link. */
export function defaultShareText(title: string, babyName?: string): string {
  return title + " for " + (babyName?.trim() || "the baby") + " — planned with TinyTable.";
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
  size = "sm",
  profileUnits = "us",
  className = "",
  text,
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
  const name = busy ? "Sharing…" : status === "copied" ? "Link copied" : status === "error" ? "Try again" : label;
  const message =
    status === "copied"
      ? "Link copied — paste it to your partner."
      : status === "error"
        ? "Couldn’t make the link. Try again."
        : "";

  return (
    <div className={"inline-flex flex-wrap items-center gap-2 " + className}>
      <Button
        variant={status === "copied" ? "mint" : variant}
        size={size}
        icon={<ShareIcon />}
        onClick={() => void run()}
        disabled={busy}
        aria-busy={busy || undefined}
      >
        {name}
      </Button>
      {status === "error" ? (
        <span role="alert" className="text-[12px] font-bold text-berry-deep">
          {message}
        </span>
      ) : null}
      {status === "link" && link ? (
        <a href={link} className="max-w-[14rem] truncate text-[12px] font-bold text-peach-deep underline underline-offset-4">
          {link}
        </a>
      ) : null}
      <span className="sr-only" role="status">
        {status === "copied" ? message : ""}
      </span>
    </div>
  );
}
