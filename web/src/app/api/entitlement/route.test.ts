import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GET } from "./route";

let file: string;

beforeEach(() => {
  file = path.join(os.tmpdir(), "tt-entitlements-" + Math.random().toString(36).slice(2) + ".json");
  vi.stubEnv("TINYTABLE_ENTITLEMENTS_FILE", file);
});
afterEach(() => {
  vi.unstubAllEnvs();
  try {
    fs.unlinkSync(file);
  } catch {
    /* already gone */
  }
});

describe("GET /api/entitlement", () => {
  it("returns the stored entitlement for a device", async () => {
    fs.writeFileSync(
      file,
      JSON.stringify({
        "dev-1": {
          entitlement: { tier: "pro", since: "2026-11-01", plan: "yearly", expiresAt: "2027-11-01" },
          renewsAt: "2027-11-01",
          updatedAt: "2026-11-01T00:00:00.000Z",
        },
      }),
    );
    const res = await GET(new Request("http://localhost:3000/api/entitlement?deviceId=dev-1"));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { entitlement: { tier: string; plan: string }; renewsAt: string };
    expect(data.entitlement.tier).toBe("pro");
    expect(data.entitlement.plan).toBe("yearly");
    expect(data.renewsAt).toBe("2027-11-01");
  });

  it("returns null when nothing is stored, and 400 without a deviceId", async () => {
    const res = await GET(new Request("http://localhost:3000/api/entitlement?deviceId=dev-unknown"));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { entitlement: null };
    expect(data.entitlement).toBeNull();

    const noId = await GET(new Request("http://localhost:3000/api/entitlement"));
    expect(noId.status).toBe(400);
  });
});
