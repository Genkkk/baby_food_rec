"use client";

/**
 * Me → "Backup & restore" (TT-13). Account-free: the whole state is sealed
 * with the parent's passphrase (lib/backup) and downloaded as a file; restore
 * replaces everything on this device behind a confirm sheet that says so.
 */

import { useRef, useState } from "react";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Sheet } from "@/components/ui/sheet";
import { TextInput } from "@/components/ui/inputs";
import { useApp } from "@/lib/app-state";
import { decryptBackup, encryptBackup, parseBackupState } from "@/lib/backup";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";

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
      setNote("Saved! Keep the file somewhere you'll find it — the passphrase is the only key.");
      setPassphrase("");
      setConfirmPass("");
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
      setNote("Backup restored — welcome back. Everything is just as you left it.");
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
    <Card className="p-5">
      <CardTitle sub="On your device, encrypted">Backup &amp; restore</CardTitle>
      <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
        TinyTable has no account, so a backup is your safety net. It&apos;s encrypted with a
        passphrase only you know — we can never read it, and we can never recover it.
      </p>

      <div className="mt-4 flex flex-col gap-3">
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
        <Button disabled={!passesMatch || busy} onClick={saveBackup}>
          {busy ? "Working…" : "Save an encrypted backup"}
        </Button>
      </div>

      <div className="mt-6 border-t-2 border-line pt-4">
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />
        <Button variant="secondary" size="sm" onClick={() => fileInput.current?.click()}>
          Restore from a backup
        </Button>
        {file ? (
          <div className="mt-3 flex flex-col gap-3">
            <p className="text-[13px] font-bold text-cocoa">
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
            <Button
              variant="lilac"
              disabled={restorePass.length < 4 || busy}
              onClick={() => setConfirming(true)}
            >
              Restore this backup
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-[13px] font-bold text-berry-deep">
          {error}
        </p>
      ) : null}
      {note ? (
        <div className="mt-3">
          <PipBubble mood="happy" size={40}>
            {note}
          </PipBubble>
        </div>
      ) : null}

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
            Today&apos;s unsaved changes would be lost — but everything in the backup is exactly
            as it was the day it was saved.
          </p>
        </div>
      </Sheet>
    </Card>
  );
}
