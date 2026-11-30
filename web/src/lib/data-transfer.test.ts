import { describe, expect, it } from "vitest";
import {
  applyImport,
  buildExport,
  exportFilename,
  parseImport,
  shouldRemindExport,
  type KeyValueStore,
} from "./data-transfer";

function memStore(init: Record<string, string> = {}): KeyValueStore & { dump: () => Record<string, string> } {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    key: (i) => Array.from(m.keys())[i] ?? null,
    getItem: (k) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

const state = (name: string, logs = 0) =>
  JSON.stringify({ version: 2, childId: "c-" + name, profile: { name }, logs: Array.from({ length: logs }, (_, i) => ({ id: String(i) })), exposures: [] });

describe("data transfer", () => {
  it("exports every family key and leaves device keys behind", () => {
    const store = memStore({
      "tinytable.state.v2": state("Mia", 3),
      "tinytable.weekPlans": "{}",
      "tinytable.device": "dev-1",
      "tinytable.analytics.opened": "1",
      "tinytable.backup.lastExport": "2026-11-01",
      "other.site": "x",
    });
    const file = buildExport(store, new Date("2026-11-30T12:00:00Z"));
    expect(Object.keys(file.data).sort()).toEqual(["tinytable.state.v2", "tinytable.weekPlans"]);
    expect(file.format).toBe("tinytable-export");
    expect(exportFilename(file, "2026-11-30")).toBe("tinytable-mia-2026-11-30.json");
  });

  it("round-trips through a file onto another browser, keeping that browser's device id", () => {
    const phone = memStore({ "tinytable.state.v2": state("Mia", 5), "tinytable.freezer": "[1]", "tinytable.device": "phone" });
    const text = JSON.stringify(buildExport(phone));
    const laptop = memStore({ "tinytable.state.v2": state("Old", 1), "tinytable.reminders": "{}", "tinytable.device": "laptop" });
    const parsed = parseImport(text);
    expect(parsed.kind).toBe("export");
    if (parsed.kind !== "export") return;
    expect(parsed.summary).toMatchObject({ babies: ["Mia"], mealsLogged: 5 });
    applyImport(laptop, parsed.file);
    expect(laptop.dump()).toEqual({
      "tinytable.state.v2": state("Mia", 5),
      "tinytable.freezer": "[1]",
      "tinytable.device": "laptop",
    });
  });

  it("counts every sibling in the summary", () => {
    const children = JSON.stringify({ activeId: "c-Mia", docs: { "c-Mia": JSON.parse(state("Mia", 2)), "c-Leo": JSON.parse(state("Leo", 4)) } });
    const parsed = parseImport(JSON.stringify(buildExport(memStore({ "tinytable.children": children, "tinytable.state.v2": state("Mia", 2) }))));
    expect(parsed.kind === "export" && parsed.summary).toMatchObject({ babies: ["Mia", "Leo"], mealsLogged: 6 });
  });

  it("recognises old encrypted backups, bare states and junk", () => {
    expect(parseImport(JSON.stringify({ v: 1, iter: 1, salt: "a", iv: "b", data: "c" })).kind).toBe("encrypted");
    expect(parseImport(state("Mia")).kind).toBe("export");
    expect(parseImport("not json").kind).toBe("invalid");
    expect(parseImport(JSON.stringify({ format: "tinytable-export", version: 99, data: {} })).kind).toBe("invalid");
    expect(parseImport(JSON.stringify({ format: "tinytable-export", version: 1, data: { "tinytable.device": "x" } })).kind).toBe("invalid");
  });

  it("reminds after a few meals, then not for 30 days after an export or 7 after Not now", () => {
    const base = { mealsLogged: 5, lastExport: null, dismissedOn: null, today: "2026-11-30" };
    expect(shouldRemindExport({ ...base, mealsLogged: 2 })).toBe(false);
    expect(shouldRemindExport(base)).toBe(true);
    expect(shouldRemindExport({ ...base, lastExport: "2026-11-10" })).toBe(false);
    expect(shouldRemindExport({ ...base, lastExport: "2026-10-01" })).toBe(true);
    expect(shouldRemindExport({ ...base, dismissedOn: "2026-11-27" })).toBe(false);
    expect(shouldRemindExport({ ...base, dismissedOn: "2026-11-20" })).toBe(true);
  });
});
