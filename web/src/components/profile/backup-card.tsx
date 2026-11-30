"use client";

/**
 * Settings: export and import, part of the Data group. TinyTable has no
 * account, so everything lives in this browser; one tap downloads it all as a
 * file, one tap brings a file back (lib/data-transfer, profile/data-transfer-ui).
 */

import { DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { LAST_EXPORT_KEY } from "@/lib/data-transfer";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatDateLong } from "@/lib/format";
import { ImportFlow, useExportData, type ImportFlowHandle } from "./data-transfer-ui";
import { GroupSection, SettingsRow } from "./settings-row";

/** Standalone group (kept for other surfaces). */
export function BackupCard() {
  return (
    <GroupSection title="Your data" footer={BACKUP_FOOTER}>
      <BackupRows />
    </GroupSection>
  );
}

export const BACKUP_FOOTER =
  "Everything is saved in this browser only, with no account. Clearing browsing data, a private window, or a new phone erases it, so export a copy now and then and import it to move to another device.";

/** Export + import rows (<li>s), for an inset list. */
export function BackupRows() {
  const exportNow = useExportData();
  const importRef = useRef<ImportFlowHandle>(null);
  const [lastExport, setLastExport] = useState<string | null>(null);

  useEffect(() => {
    try {
      setLastExport(window.localStorage.getItem(LAST_EXPORT_KEY));
    } catch {
      /* storage blocked */
    }
  }, []);

  return (
    <>
      <SettingsRow
        icon={<DownloadSimpleIcon size={18} />}
        label="Export my data"
        hint={lastExport ? "Last exported " + formatDateLong(lastExport) : "Download everything as one file"}
        onClick={() => {
          if (exportNow()) setLastExport(localIsoDate());
        }}
      />
      <SettingsRow
        icon={<UploadSimpleIcon size={18} />}
        label="Import from a file"
        hint="Move your data from another phone or browser"
        onClick={() => importRef.current?.open()}
      />
      <li hidden>
        <ImportFlow ref={importRef} />
      </li>
    </>
  );
}
