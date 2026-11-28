"use client";

import Link from "next/link";

/**
 * The one legal string in the app (PRD §4.4) — rendered verbatim, never
 * reworded, never skippable. Used by onboarding step 3 and the under-4-months
 * education screen.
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
    <label className="flex cursor-pointer items-start gap-3 rounded-input border-2 border-line bg-paper p-3.5 transition-colors hover:border-line-strong">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-6 w-6 shrink-0 accent-peach"
      />
      <span className="text-[13px] leading-relaxed text-cocoa-soft">
        {CONSENT_TEXT}{" "}
        <Link href="/privacy" className="font-bold text-peach-deep underline underline-offset-2">
          Privacy policy
        </Link>
      </span>
    </label>
  );
}
