import { describe, expect, it } from "vitest";
import { decryptBackup, encryptBackup, parseBackupState } from "./backup";
import { initialState } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";

/** A realistic state document — the shape a real device would back up. */
function sampleState(): string {
  const s = initialState();
  s.profile = {
    name: "Milo",
    birthDate: localIsoDate(new Date(Date.now() - 8 * 30 * 86400000)),
    feedingApproach: "mixed",
    dietStyle: "none",
    allergenAvoid: ["egg"],
    dislikedFoodIds: ["broccoli"],
    likedFoodIds: ["sweet-potato"],
    units: "us",
  };
  s.consentAcceptedAt = localIsoDate();
  s.logs = [];
  return JSON.stringify(s);
}

describe("encryptBackup / decryptBackup", () => {
  it("round-trips a state document through a versioned envelope", async () => {
    const stateJson = sampleState();
    const bytes = await encryptBackup(stateJson, "correct horse battery");

    // (jsdom/Node realm mismatch makes instanceof unreliable — check bytes.)
    expect(bytes.byteLength ?? bytes.length).toBeGreaterThan(0);

    const envelope = JSON.parse(new TextDecoder().decode(bytes)) as {
      v: number;
      iter: number;
      salt: string;
      iv: string;
      data: string;
    };
    expect(envelope.v).toBe(1);
    expect(envelope.iter).toBe(150000);
    // salt / iv / data are base64 and a fresh envelope is never deterministic
    expect(envelope.salt).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(envelope.iv.length).toBeGreaterThanOrEqual(16);
    expect(envelope.data.length).toBeGreaterThan(50);

    const restored = await decryptBackup(bytes, "correct horse battery");
    expect(JSON.parse(restored)).toEqual(JSON.parse(stateJson));
  });

  it("accepts the envelope as text too", async () => {
    const stateJson = sampleState();
    const bytes = await encryptBackup(stateJson, "hunter2!");
    const asText = new TextDecoder().decode(bytes);
    const restored = await decryptBackup(asText, "hunter2!");
    expect(JSON.parse(restored).profile.name).toBe("Milo");
  });

  it("rejects a wrong passphrase with a friendly error", async () => {
    const bytes = await encryptBackup(sampleState(), "right passphrase");
    await expect(decryptBackup(bytes, "wrong passphrase")).rejects.toThrow(
      "That passphrase doesn't match this backup.",
    );
  });

  it("rejects foreign and damaged files with friendly errors", async () => {
    await expect(decryptBackup("not json at all", "whatever")).rejects.toThrow(
      "This file isn't a TinyTable backup.",
    );
    await expect(decryptBackup('{"hello":"world"}', "whatever")).rejects.toThrow(
      "This file isn't a TinyTable backup.",
    );
    // Valid envelope shape, but garbage fields.
    const damaged = JSON.stringify({ v: 1, salt: "!!!", iv: "???", data: "@@@" });
    await expect(decryptBackup(damaged, "whatever")).rejects.toThrow(
      "This backup file is damaged",
    );
    // A valid envelope whose payload decrypts to something that isn't a state.
    const sealed = await encryptBackup('{"version":99}', "pass1234");
    await expect(decryptBackup(sealed, "pass1234")).rejects.toThrow(
      "different version of TinyTable",
    );
  });

  it("refuses short passphrases before doing any work", async () => {
    await expect(encryptBackup(sampleState(), "abc")).rejects.toThrow("at least 4 characters");
  });
});

describe("parseBackupState", () => {
  it("returns the typed state for a valid document", () => {
    const state = parseBackupState(sampleState());
    expect(state.version).toBe(2);
    expect(state.profile?.name).toBe("Milo");
  });

  it("rejects a profile with a bad birth date", () => {
    const s = JSON.parse(sampleState()) as { profile: { birthDate: string } };
    s.profile.birthDate = "june";
    expect(() => parseBackupState(JSON.stringify(s))).toThrow("looks damaged");
  });
});
