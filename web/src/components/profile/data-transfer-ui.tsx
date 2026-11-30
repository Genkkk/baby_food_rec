"use client";

/**
 * One-tap export and import (lib/data-transfer), shared by Settings and the
 * Today reminder. Export downloads a readable JSON file right away; import
 * opens a file picker, shows who is inside the file, and replaces this
 * browser's data only after the parent confirms.
 */

import { FileIcon } from "@phosphor-icons/react";
import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from "react";
import { Button, Callout, Sheet, TextField, useToast } from "@/components/ds";
import { decryptBackup, parseBackupState } from "@/lib/backup";
import {
  LAST_EXPORT_KEY,
  applyImport,
  buildExport,
  exportFilename,
  parseImport,
  summarize,
  type ExportFile,
  type ExportSummary,
} from "@/lib/data-transfer";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatDateLong } from "@/lib/format";
import { track } from "@/lib/track";

function download(text: string, filename: string): void {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Download everything now. Returns the filename, or null if it failed. */
export function useExportData(): () => string | null {
  const toast = useToast();
  return useCallback(() => {
    try {
      const file = buildExport(window.localStorage);
      const today = localIsoDate();
      const name = exportFilename(file, today);
      download(JSON.stringify(file, null, 2), name);
      try {
        window.localStorage.setItem(LAST_EXPORT_KEY, today);
      } catch {
        /* storage blocked: the file still downloaded */
      }
      const s = summarize(file);
      track("backup_saved", { meals: s.mealsLogged, babies: s.babies.length });
      toast.show({ message: "Saved " + name + ". Keep it somewhere safe, like iCloud Drive or Google Drive." });
      return name;
    } catch {
      toast.show({ message: "Couldn't export right now. Try again." });
      return null;
    }
  }, [toast]);
}

export interface ImportFlowHandle {
  open: () => void;
}

function summaryLine(s: ExportSummary): string {
  const who = s.babies.length === 0 ? "No baby profile" : s.babies.join(", ");
  const parts = [who, s.mealsLogged + (s.mealsLogged === 1 ? " meal logged" : " meals logged")];
  if (s.allergensTracked > 0) parts.push(s.allergensTracked + (s.allergensTracked === 1 ? " allergen tracked" : " allergens tracked"));
  return parts.join(" · ");
}

/** File picker + confirm sheets. Call `ref.current.open()` to start. */
export const ImportFlow = forwardRef<ImportFlowHandle, { reload?: () => void }>(function ImportFlow({ reload }, ref) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pending, setPending] = useState<ExportFile | null>(null);
  const [encryptedText, setEncryptedText] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useImperativeHandle(ref, () => ({ open: () => input.current?.click() }), []);

  const reset = () => {
    setFileName(null);
    setPending(null);
    setEncryptedText(null);
    setPassphrase("");
    setError(null);
    setBusy(false);
  };

  async function onPick(f: File | null) {
    if (input.current) input.current.value = "";
    if (!f) return;
    reset();
    setFileName(f.name);
    const text = await f.text();
    const parsed = parseImport(text);
    if (parsed.kind === "export") setPending(parsed.file);
    else if (parsed.kind === "encrypted") setEncryptedText(text);
    else {
      setError(parsed.reason);
      track("backup_restore_failed", { reason: "invalid" });
    }
  }

  async function unlock() {
    if (!encryptedText) return;
    setBusy(true);
    setError(null);
    try {
      const stateJson = await decryptBackup(encryptedText, passphrase);
      const state = parseBackupState(stateJson);
      setPending({ format: "tinytable-export", version: 1, app: "TinyTable", exportedAt: "", data: { "tinytable.state.v2": JSON.stringify(state) } });
      setEncryptedText(null);
    } catch (e) {
      track("backup_restore_failed", { reason: "passphrase" });
      setError(e instanceof Error ? e.message : "That passphrase doesn't open this backup.");
    } finally {
      setBusy(false);
    }
  }

  function confirmImport() {
    if (!pending) return;
    setBusy(true);
    try {
      applyImport(window.localStorage, pending);
      track("backup_restored", { meals: summarize(pending).mealsLogged });
      (reload ?? (() => window.location.reload()))();
    } catch {
      setBusy(false);
      setError("This browser wouldn't save the data (storage may be full or blocked).");
    }
  }

  const summary = pending ? summarize(pending) : null;

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="TinyTable export file"
        onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
      />

      {/* Problem with the picked file */}
      <Sheet open={error !== null && !pending && !encryptedText} onClose={reset} title="Couldn't import this file">
        <div className="flex flex-col gap-3">
          {fileName ? <FileChip name={fileName} /> : null}
          <Callout tone="warn">{error}</Callout>
          <p className="t-callout text-fg-muted">Pick the .json file you exported from TinyTable (Settings, Export my data).</p>
        </div>
      </Sheet>

      {/* Old passphrase-locked backup */}
      <Sheet
        open={encryptedText !== null}
        onClose={reset}
        title="Unlock this backup"
        description="This is an older backup locked with a passphrase."
        footer={
          <Button block size="lg" loading={busy} disabled={passphrase.length < 4} onClick={() => void unlock()}>
            Unlock
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          {fileName ? <FileChip name={fileName} /> : null}
          <TextField
            label="Backup passphrase"
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            autoComplete="off"
            error={error ?? undefined}
          />
        </div>
      </Sheet>

      {/* Confirm replace */}
      <Sheet
        open={pending !== null}
        onClose={reset}
        title="Import this data?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={reset}>
              Cancel
            </Button>
            <Button loading={busy} onClick={confirmImport}>
              Replace and import
            </Button>
          </div>
        }
      >
        {summary ? (
          <div className="flex flex-col gap-4">
            {fileName ? <FileChip name={fileName} /> : null}
            <div className="rounded-control bg-sunken px-4 py-3">
              <p className="t-body-strong text-fg">{summaryLine(summary)}</p>
              {summary.exportedAt ? (
                <p className="t-footnote mt-0.5 text-fg-muted">Exported {formatDateLong(summary.exportedAt.slice(0, 10))}</p>
              ) : null}
            </div>
            <Callout tone="warn" title="This replaces what's in this browser now">
              Profiles, plans, the journal and allergen history here are swapped for the file&apos;s. Export first if you want to keep a copy.
            </Callout>
            {error ? <Callout tone="danger">{error}</Callout> : null}
          </div>
        ) : null}
      </Sheet>
    </>
  );
});

function FileChip({ name }: { name: string }) {
  return (
    <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-3">
      <FileIcon size={20} className="shrink-0 text-fg-muted" aria-hidden />
      <span className="t-body-strong min-w-0 flex-1 truncate text-fg">{name}</span>
    </p>
  );
}
