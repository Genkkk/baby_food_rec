/**
 * TT-13 — account-free encrypted backup of the whole TinyTable state.
 *
 * The parent's passphrase never leaves the device: the state JSON is sealed
 * with AES-GCM-256, the key derived from the passphrase with PBKDF2-SHA256
 * (150,000 iterations, random 16-byte salt, random 12-byte IV). The file is
 * a versioned envelope of base64 fields, so a backup from any device can be
 * restored anywhere the passphrase is known — no account, no server copy.
 *
 * Pure functions on WebCrypto (available in browsers and Node ≥ 20);
 * no React, no DOM.
 */

/** PBKDF2 iteration count — OWASP 2023 guidance for SHA-256. */
const ITERATIONS = 150_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

/** Envelope written to disk: JSON with base64 fields. */
export interface BackupEnvelope {
  v: 1;
  /** PBKDF2-SHA256 iteration count, so future builds can raise it safely. */
  iter: number;
  salt: string;
  iv: string;
  data: string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function subtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c?.subtle) {
    throw new Error("This browser can't do encrypted backups (no WebCrypto).");
  }
  return c.subtle;
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  const c = globalThis.crypto;
  if (c?.getRandomValues) c.getRandomValues(out);
  else for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  return subtle().importKey(
    "raw",
    textEncoder.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  ).then((base) =>
    subtle().deriveKey(
      { name: "PBKDF2", salt: salt as unknown as BufferSource, iterations, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    ),
  );
}

/**
 * Seal a state JSON document into a versioned backup envelope.
 * Returns the envelope's UTF-8 bytes — ready for a Blob download.
 */
export async function encryptBackup(stateJson: string, passphrase: string): Promise<Uint8Array> {
  if (passphrase.length < 4) {
    throw new Error("Pick a passphrase of at least 4 characters — backups are only as safe as it.");
  }
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const sealed = await subtle().encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    textEncoder.encode(stateJson),
  );
  const envelope: BackupEnvelope = {
    v: 1,
    iter: ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(sealed)),
  };
  return textEncoder.encode(JSON.stringify(envelope, null, 2));
}

/** Accept whatever a file input / paste hands us. */
export type BackupInput = string | Uint8Array | ArrayBuffer;

function toText(file: BackupInput): string {
  if (typeof file === "string") return file;
  if (file instanceof Uint8Array) return textDecoder.decode(file);
  return textDecoder.decode(new Uint8Array(file));
}

/**
 * Open a backup envelope and return the decrypted state JSON, validated.
 * Throws friendly errors for wrong passphrase, corruption and foreign files.
 */
export async function decryptBackup(file: BackupInput, passphrase: string): Promise<string> {
  let text: string;
  try {
    text = toText(file).trim();
  } catch {
    throw new Error("This file can't be read — is it a TinyTable backup?");
  }

  let envelope: Partial<BackupEnvelope>;
  try {
    envelope = JSON.parse(text) as Partial<BackupEnvelope>;
  } catch {
    throw new Error("This file isn't a TinyTable backup.");
  }
  if (envelope.v !== 1 || typeof envelope.salt !== "string" || typeof envelope.iv !== "string" || typeof envelope.data !== "string") {
    throw new Error("This file isn't a TinyTable backup.");
  }
  const iterations = typeof envelope.iter === "number" && envelope.iter >= 1 ? envelope.iter : ITERATIONS;

  let salt: Uint8Array;
  let iv: Uint8Array;
  let data: Uint8Array;
  try {
    salt = fromBase64(envelope.salt);
    iv = fromBase64(envelope.iv);
    data = fromBase64(envelope.data);
  } catch {
    throw new Error("This backup file is damaged — try saving a new one.");
  }

  let plain: ArrayBuffer;
  try {
    const key = await deriveKey(passphrase, salt, iterations);
    plain = await subtle().decrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      key,
      data as unknown as BufferSource,
    );
  } catch {
    // AES-GCM throws OperationError on auth failure — wrong passphrase or tampered bytes.
    throw new Error("That passphrase doesn't match this backup.");
  }

  const stateJson = textDecoder.decode(plain);
  parseBackupState(stateJson); // validates before anyone trusts it
  return stateJson;
}

// ---------- shape validation ----------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/**
 * Validate a decrypted state document (version 2, sane profile) and return it
 * typed. Throws a friendly error naming the first problem found.
 */
export function parseBackupState(stateJson: string): import("@/lib/app-state").TinyTableState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stateJson);
  } catch {
    throw new Error("The backup opened, but its contents aren't valid TinyTable data.");
  }
  if (!isRecord(parsed)) {
    throw new Error("The backup opened, but its contents aren't valid TinyTable data.");
  }
  if (parsed.version !== 2) {
    throw new Error("This backup is from a different version of TinyTable — it can't be restored here.");
  }
  const profile = parsed.profile;
  if (isRecord(profile)) {
    if (typeof profile.name !== "string" || typeof profile.birthDate !== "string" || !ISO_DATE.test(profile.birthDate)) {
      throw new Error("The backup's baby profile looks damaged — restore stopped to keep your current data safe.");
    }
    for (const key of ["likedFoodIds", "dislikedFoodIds", "allergenAvoid"] as const) {
      if (!Array.isArray(profile[key])) {
        throw new Error("The backup's baby profile looks damaged — restore stopped to keep your current data safe.");
      }
    }
  } else if (profile !== null && profile !== undefined) {
    throw new Error("The backup's baby profile looks damaged — restore stopped to keep your current data safe.");
  }
  return parsed as unknown as import("@/lib/app-state").TinyTableState;
}
