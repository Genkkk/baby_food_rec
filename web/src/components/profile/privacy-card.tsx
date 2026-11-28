"use client";

/**
 * Me: data and privacy. On-device by default; one-tap wipe behind a confirm
 * sheet that spells out the implication (it can't be undone, so it confirms).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Button, Sheet } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { GroupSection, SettingsRow } from "./settings-row";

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
            Everything about your baby stays on this device. There&apos;s no account, and plan requests only send what the planner
            needs.
            <span className="tabular mt-2 block break-all text-[12px]">Device ID for data requests: {state.deviceId}</span>
          </>
        }
      >
        <SettingsRow icon={<LockSimpleIcon size={18} />} label="Privacy policy" href="/privacy" />
        <SettingsRow
          icon={<TrashIcon size={18} />}
          danger
          label="Clear all my data"
          chevron={false}
          onClick={() => setConfirming(true)}
        />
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
              variant="danger"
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
          <p className="t-body text-fg">
            This wipes the profile, today&apos;s plan, the journal, learned likes and dislikes, and Pro status from this device.
          </p>
          <p className="t-callout text-fg-muted">
            It can&apos;t be undone, and nothing was stored anywhere else. You&apos;d start over with a fresh setup.
          </p>
        </div>
      </Sheet>
    </>
  );
}
