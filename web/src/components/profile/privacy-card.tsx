"use client";

/**
 * Settings: data rows. Everything lives on the device; "Data requests" shows
 * the anonymous device ID on demand, and "Clear my data" wipes everything
 * behind a confirm sheet (it can't be undone, so it confirms). Before the
 * wipe, the sheet offers the exit survey ("Taking a break instead?").
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CopySimpleIcon, IdentificationCardIcon, LockSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Button, Sheet, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { GroupSection, SettingsRow } from "./settings-row";

/** "Data requests" row (<li>) + the device ID sheet. */
export function DataRequestsRow() {
  const { state } = useApp();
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
      <SettingsRow icon={<IdentificationCardIcon size={18} />} label="Data requests" onClick={() => setShowId(true)} />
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
    </>
  );
}

/** "Clear my data" row (<li>) + confirm sheet. `onTakeBreak` offers the exit survey instead. */
export function ClearDataRow({ onTakeBreak }: { onTakeBreak?: () => void }) {
  const { reset } = useApp();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <SettingsRow icon={<TrashIcon size={18} />} danger label="Clear my data" chevron={false} onClick={() => setConfirming(true)} />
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
            This wipes the profile, today&apos;s plan, the journal, and learned likes and dislikes from this device.
          </p>
          <p className="t-callout text-fg-muted">
            It can&apos;t be undone, and nothing was stored anywhere else. You&apos;d start over with a fresh setup.
          </p>
          {onTakeBreak ? (
            <div className="mt-1 rounded-control bg-sunken px-4 py-3">
              <p className="t-callout text-fg">Taking a break instead?</p>
              <p className="t-footnote mt-0.5 text-fg-muted">You can pause for a while and keep everything.</p>
              <Button
                variant="plain"
                size="sm"
                className="-ml-3.5 mt-1"
                onClick={() => {
                  setConfirming(false);
                  onTakeBreak();
                }}
              >
                Tell us what changed
              </Button>
            </div>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}

/** Standalone group (kept for other surfaces). */
export function PrivacyCard({ onTakeBreak }: { onTakeBreak?: () => void } = {}) {
  return (
    <GroupSection
      title="Privacy"
      footer="Everything about your baby stays in this browser. There's no account and no server copy, so export your data to keep it safe or move it."
    >
      <SettingsRow icon={<LockSimpleIcon size={18} />} label="Privacy policy" href="/privacy" />
      <DataRequestsRow />
      <ClearDataRow onTakeBreak={onTakeBreak} />
    </GroupSection>
  );
}
