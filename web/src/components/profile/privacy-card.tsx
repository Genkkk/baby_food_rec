"use client";

/**
 * Me §4.7 — data & privacy. On-device by default; one-tap wipe behind a
 * confirm sheet that spells out the implication (brief principles 8).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";

export function PrivacyCard() {
  const { state, reset } = useApp();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <Card className="p-5">
      <CardTitle sub="On-device by default">Data &amp; privacy</CardTitle>
      <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
        Everything about your baby stays on this device. Nothing is uploaded, and there&apos;s no
        account — plan requests only ever send what the planner needs.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="berry" size="sm" onClick={() => setConfirming(true)}>
          Clear all my data
        </Button>
        <Link
          href="/privacy"
          className="inline-flex min-h-11 items-center rounded-full px-3 font-display text-[13px] font-bold text-peach-deep hover:bg-peach-soft"
        >
          Privacy policy
        </Link>
      </div>
      <p className="nums mt-3 break-all text-[11px] text-cocoa-faint">
        Device id for data requests: {state.deviceId}
      </p>

      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Clear all my data?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Keep my data
            </Button>
            <Button
              variant="berry"
              onClick={() => {
                reset();
                router.push("/");
              }}
            >
              Yes, clear everything
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-cocoa">
            This wipes the profile, today&apos;s plan, the journal, learned likes and dislikes,
            and Pro status from this device.
          </p>
          <p className="text-[13px] leading-relaxed text-cocoa-soft">
            It can&apos;t be undone, and nothing was stored anywhere else. You&apos;d start over
            with a fresh onboarding.
          </p>
        </div>
      </Sheet>
    </Card>
  );
}
