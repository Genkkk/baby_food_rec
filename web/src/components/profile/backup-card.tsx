"use client";

/**
 * Me → "Backup & restore" (TT-13). Account-free: the whole state is sealed
 * with the parent's passphrase (lib/backup) and downloaded as a file; restore
 * replaces everything on this device behind a confirm sheet that says so.
 */

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Pip } from "@/components/pip/pip";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { TextInput } from "@/components/ui/inputs";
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

export function BackupCard() {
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
      setNote("Saved! Keep the file somewhere you'll find it. The passphrase is the only key.");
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
      setNote("Backup restored. Welcome back, everything is just as you left it.");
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

  return (
    <>
      <GroupSection
        title="Your data"
        footer="TinyTable has no account, so a backup is your safety net. It's encrypted with a passphrase only you know: we can never read it, and we can never recover it."
      >
        <SettingsRow
          icon={<Download />}
          iconTone="sky"
          label="Save an encrypted backup"
          onClick={() => {
            setNote(null);
            setError(null);
            setSaving(true);
          }}
        />
        <SettingsRow
          icon={<Upload />}
          iconTone="lilac"
          label="Restore from a backup"
          onClick={() => fileInput.current?.click()}
        />
        {error ? (
          <p role="alert" className="px-4 py-3 text-[14px] font-bold text-berry-deep">
            {error}
          </p>
        ) : null}
        {note ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-butter">
              <Pip mood="happy" size={30} />
            </span>
            <p className="text-[14px] font-semibold leading-snug text-cocoa">{note}</p>
          </div>
        ) : null}
      </GroupSection>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
      />

      <Sheet open={saving} onClose={() => setSaving(false)} title="Save an encrypted backup">
        <div className="flex flex-col gap-4">
          <TextInput
            label="Passphrase"
            type="password"
            value={passphrase}
            placeholder="Something only you know"
            onChange={(e) => setPassphrase(e.target.value)}
            hint="At least 4 characters. If you forget it, the backup can't be opened."
            autoComplete="new-password"
          />
          <TextInput
            label="Confirm passphrase"
            type="password"
            value={confirmPass}
            placeholder="Once more"
            onChange={(e) => setConfirmPass(e.target.value)}
            error={confirmPass.length > 0 && !passesMatch ? "The two passphrases don't match yet." : undefined}
          />
          {error ? (
            <p role="alert" className="text-[13px] font-bold text-berry-deep">
              {error}
            </p>
          ) : null}
          <Button size="lg" full disabled={!passesMatch || busy} onClick={saveBackup}>
            {busy ? "Working…" : "Save an encrypted backup"}
          </Button>
        </div>
      </Sheet>

      <Sheet open={file !== null && !confirming} onClose={() => pickFile(null)} title="Restore from a backup">
        {file ? (
          <div className="flex flex-col gap-4">
            <p className="rounded-input bg-cream-deep px-4 py-3 text-[14px] font-bold text-cocoa">
              {file.name}
              <span className="ml-2 font-normal text-cocoa-soft">
                ({Math.max(1, Math.round(file.size / 1024))} KB)
              </span>
            </p>
            <TextInput
              label="Backup passphrase"
              type="password"
              value={restorePass}
              placeholder="The passphrase it was saved with"
              onChange={(e) => setRestorePass(e.target.value)}
              autoComplete="off"
            />
            {error ? (
              <p role="alert" className="text-[13px] font-bold text-berry-deep">
                {error}
              </p>
            ) : null}
            <Button
              size="lg"
              full
              variant="ink"
              disabled={restorePass.length < 4 || busy}
              onClick={() => setConfirming(true)}
            >
              Restore this backup
            </Button>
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
            <Button variant="berry" disabled={busy} onClick={() => void restore()}>
              {busy ? "Restoring…" : "Yes, restore"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-cocoa">
            Restoring replaces the profile, plans, journal, allergen history and Pro status
            currently on this device with what&apos;s in the backup.
          </p>
          <p className="text-[13px] leading-relaxed text-cocoa-soft">
            Today&apos;s unsaved changes would be lost, but everything in the backup is exactly
            as it was the day it was saved.
          </p>
        </div>
      </Sheet>
    </>
  );
}
