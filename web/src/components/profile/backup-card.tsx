"use client";

/**
 * Settings: backup and restore (TT-13), part of the Data group. Account-free: the whole state is sealed
 * with the parent's passphrase (lib/backup) and downloaded as a file; restore
 * replaces everything on this device behind a confirm sheet that says so.
 */

import { useRef, useState } from "react";
import { DownloadSimpleIcon, FileIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { Button, Callout, Sheet, TextField } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { decryptBackup, encryptBackup, parseBackupState } from "@/lib/backup";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { GroupSection, SettingsRow } from "./settings-row";

function download(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Standalone group (kept for other surfaces). */
export function BackupCard() {
  return (
    <GroupSection title="Backup and restore" footer={BACKUP_FOOTER}>
      <BackupRows />
    </GroupSection>
  );
}

export const BACKUP_FOOTER =
  "There's no account, so a backup is your safety net. It's locked with a passphrase only you know: we can never read it or recover it.";

/** Backup + restore rows (<li>s) with their sheets, for an inset list. */
export function BackupRows() {
  const { state, replaceState } = useApp();
  const [passphrase, setPassphrase] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [restorePass, setRestorePass] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const passesMatch = passphrase.length >= 4 && passphrase === confirmPass;

  async function saveBackup() {
    setError(null);
    setNote(null);
    if (!passesMatch) return;
    setBusy(true);
    try {
      const bytes = await encryptBackup(JSON.stringify(state), passphrase);
      download(bytes, "tinytable-backup-" + localIsoDate() + ".json");
      track("backup_saved");
      setNote("Backup saved. Keep the file somewhere you'll find it. The passphrase is the only key.");
      setPassphrase("");
      setConfirmPass("");
      setSaving(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The backup couldn't be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function pickFile(f: File | null): void {
    setFile(f);
    setNote(null);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function restore(): Promise<void> {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const stateJson = await decryptBackup(text, restorePass);
      const parsed = parseBackupState(stateJson);
      replaceState(parsed);
      track("backup_restored");
      setNote("Backup restored. Everything is just as you left it.");
      setFile(null);
      setRestorePass("");
      setConfirming(false);
    } catch (e) {
      track("backup_restore_failed");
      setError(e instanceof Error ? e.message : "The backup couldn't be opened. Try again.");
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  const sheetOpen = file !== null && !confirming;

  return (
    <>
        <SettingsRow
          icon={<DownloadSimpleIcon size={18} />}
          label="Save a backup"
          hint="Locked with a passphrase you choose"
          onClick={() => {
            setNote(null);
            setError(null);
            setSaving(true);
          }}
        />
        <SettingsRow
          icon={<UploadSimpleIcon size={18} />}
          label="Restore from a backup"
          hint="Replaces what's on this device"
          onClick={() => fileInput.current?.click()}
        />
        {(error && !saving && !sheetOpen) || note ? (
          <li className="px-3 py-3">
            {error && !saving && !sheetOpen ? <Callout tone="danger">{error}</Callout> : null}
            {note ? (
              <div role="status">
                <Callout tone="safe">{note}</Callout>
              </div>
            ) : null}
          </li>
        ) : null}
      <li hidden>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Backup file"
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />
      </li>

      <Sheet
        open={saving}
        onClose={() => setSaving(false)}
        title="Save an encrypted backup"
        description="Downloads one file with everything on this device."
        footer={
          <Button block size="lg" loading={busy} disabled={!passesMatch} onClick={() => void saveBackup()}>
            Save backup
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <TextField
            label="Passphrase"
            type="password"
            value={passphrase}
            placeholder="Something only you know"
            onChange={(e) => setPassphrase(e.target.value)}
            hint="At least 4 characters. Save this phrase somewhere safe. It's the only way to restore on a new phone."
            autoComplete="new-password"
          />
          <TextField
            label="Confirm passphrase"
            type="password"
            value={confirmPass}
            placeholder="Once more"
            onChange={(e) => setConfirmPass(e.target.value)}
            autoComplete="new-password"
            error={confirmPass.length > 0 && !passesMatch ? "The two passphrases don't match yet." : undefined}
          />
          {error ? <Callout tone="danger">{error}</Callout> : null}
        </div>
      </Sheet>

      <Sheet
        open={sheetOpen}
        onClose={() => pickFile(null)}
        title="Restore from a backup"
        footer={
          <Button block size="lg" disabled={restorePass.length < 4 || busy} onClick={() => setConfirming(true)}>
            Restore this backup
          </Button>
        }
      >
        {file ? (
          <div className="flex flex-col gap-4">
            <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-3">
              <FileIcon size={20} className="shrink-0 text-fg-muted" aria-hidden />
              <span className="t-body-strong min-w-0 flex-1 truncate text-fg">{file.name}</span>
              <span className="t-footnote tabular shrink-0 text-fg-subtle">{Math.max(1, Math.round(file.size / 1024))} KB</span>
            </p>
            <TextField
              label="Backup passphrase"
              type="password"
              value={restorePass}
              placeholder="The passphrase it was saved with"
              onChange={(e) => setRestorePass(e.target.value)}
              autoComplete="off"
            />
            {error ? <Callout tone="danger">{error}</Callout> : null}
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Replace everything on this device?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Keep what&apos;s here
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void restore()}>
              Yes, restore
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="t-body text-fg">
            Restoring replaces the profile, plans, journal and allergen history currently on this device with
            what&apos;s in the backup.
          </p>
          <p className="t-callout text-fg-muted">
            Anything added since the backup was saved would be lost. Everything in the backup comes back exactly as it was.
          </p>
        </div>
      </Sheet>
    </>
  );
}
