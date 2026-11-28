"use client";

/**
 * Me §4.7: data & privacy. On-device by default; one-tap wipe behind a
 * confirm sheet that spells out the implication (brief principles 8).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GroupSection, SettingsRow } from "./settings-row";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";

export function PrivacyCard() {
  const { state, reset } = useApp();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <GroupSection
        title="Privacy"
        footer={
          <>
            Everything about your baby stays on this device. Nothing is uploaded, and there&apos;s no
            account: plan requests only ever send what the planner needs.
            <span className="nums mt-2 block break-all text-[12px]">Device id for data requests: {state.deviceId}</span>
          </>
        }
      >
        <SettingsRow icon={<Lock />} iconTone="ink" label="Privacy policy" href="/privacy" />
        <SettingsRow icon={<Trash2 />} danger label="Clear all my data" chevron={false} onClick={() => setConfirming(true)} />
      </GroupSection>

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
    </>
  );
}
