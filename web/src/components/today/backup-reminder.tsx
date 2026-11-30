"use client";

/**
 * A quiet reminder on Today: TinyTable keeps everything in this browser, which
 * can be cleared. Shows once there are a few logged meals and no export in the
 * last 30 days; "Not now" hides it for a week. One tap exports.
 */

import { DownloadSimpleIcon, HardDrivesIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button, Panel } from "@/components/ds";
import { useExportData } from "@/components/profile/data-transfer-ui";
import { useApp } from "@/lib/app-state";
import { LAST_EXPORT_KEY, REMINDER_DISMISSED_KEY, shouldRemindExport } from "@/lib/data-transfer";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function BackupReminder() {
  const { state, hydrated } = useApp();
  const exportNow = useExportData();
  const [visible, setVisible] = useState(false);
  const today = localIsoDate();
  const name = state.profile?.name?.trim() || "your baby";

  useEffect(() => {
    if (!hydrated) return;
    const show = shouldRemindExport({
      mealsLogged: state.logs.length,
      lastExport: read(LAST_EXPORT_KEY),
      dismissedOn: read(REMINDER_DISMISSED_KEY),
      today,
    });
    setVisible(show);
    if (show) track("backup_reminder_shown");
  }, [hydrated, state.logs.length, today]);

  if (!visible) return null;

  return (
    <Panel as="section" aria-labelledby="backup-reminder-title" className="flex gap-3">
      <span aria-hidden className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warn-soft text-warn">
        <HardDrivesIcon size={20} weight="fill" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="backup-reminder-title" className="t-body-strong text-fg">
          Keep a copy of {name}&apos;s journal
        </h2>
        <p className="t-callout mt-0.5 text-fg-muted">
          It&apos;s saved in this browser only. Clearing browsing data or a new phone would erase it.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            icon={<DownloadSimpleIcon weight="bold" />}
            onClick={() => {
              if (exportNow()) setVisible(false);
            }}
          >
            Export my data
          </Button>
          <Button
            size="sm"
            variant="plain"
            onClick={() => {
              try {
                window.localStorage.setItem(REMINDER_DISMISSED_KEY, today);
              } catch {
                /* storage blocked */
              }
              track("backup_reminder_dismissed");
              setVisible(false);
            }}
          >
            Not now
          </Button>
        </div>
      </div>
    </Panel>
  );
}
