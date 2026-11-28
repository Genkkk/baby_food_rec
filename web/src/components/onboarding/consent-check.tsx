"use client";

import { CheckIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { cn } from "@/components/ds";

/**
 * The one legal string in the app (PRD §4.4): rendered verbatim, never
 * reworded, never skippable. Used by the last onboarding screen and the
 * under-4-months readiness screen. The whole panel is the 44px+ target.
 */

export const CONSENT_TEXT =
  "I'm the parent or legal guardian of this child and consent to TinyTable storing this profile on my device to personalize educational meal ideas.";

export function ConsentCheck({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "rounded-panel bg-surface p-4 transition-shadow duration-150",
        checked ? "ring-2 ring-inset ring-brand" : "shadow-raised",
      )}
    >
      <label className="flex cursor-pointer items-start gap-3.5">
        <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[8px] ring-2 ring-inset ring-hairline-strong transition-colors checked:bg-brand checked:ring-brand"
          />
          <CheckIcon aria-hidden size={18} weight="bold" className="pointer-events-none relative text-fg-inverse opacity-0 peer-checked:opacity-100" />
        </span>
        <span className="t-callout text-fg">{CONSENT_TEXT}</span>
      </label>
      <Link
        href="/privacy"
        className="t-footnote ml-[42px] mt-1 inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-2"
      >
        Read the privacy policy
      </Link>
    </div>
  );
}
