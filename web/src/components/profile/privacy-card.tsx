"use client";

/**
 * Me: data and privacy. On-device by default; one-tap wipe behind a confirm
 * sheet that spells out the implication (it can't be undone, so it confirms).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CopySimpleIcon, IdentificationCardIcon, LockSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Button, Sheet, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { GroupSection, SettingsRow } from "./settings-row";

export function PrivacyCard() {
  const { state, reset } = useApp();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [showId, setShowId] = useState(false);
  const toast = useToast();

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(state.deviceId);
      toast.show({ message: "Device ID copied" });
    } catch {
      toast.show({ message: "Couldn't copy. Select the ID and copy it instead." });
    }
  };

  return (
    <>
      <GroupSection
        title="Privacy"
        footer="Everything about your baby stays on this device. There's no account, and plan requests only send what the planner needs."
      >
        <SettingsRow icon={<LockSimpleIcon size={18} />} label="Privacy policy" href="/privacy" />
        <SettingsRow icon={<IdentificationCardIcon size={18} />} label="Data requests" onClick={() => setShowId(true)} />
        <SettingsRow
          icon={<TrashIcon size={18} />}
          danger
          label="Clear all my data"
          chevron={false}
          onClick={() => setConfirming(true)}
        />
      </GroupSection>

      <Sheet
        open={showId}
        onClose={() => setShowId(false)}
        title="Data requests"
        footer={
          <Button block icon={<CopySimpleIcon size={18} aria-hidden />} onClick={() => void copyId()}>
            Copy device ID
          </Button>
        }
      >
        <p className="t-body text-fg-muted">
          TinyTable has no account. If you ask us to see or delete data, include this device ID so we can find the anonymous
          records tied to this device.
        </p>
        <p className="t-callout tabular mt-4 select-all break-all rounded-control bg-sunken px-4 py-3 font-semibold text-fg">{state.deviceId}</p>
      </Sheet>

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
