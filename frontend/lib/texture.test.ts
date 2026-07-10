import { describe, expect, it } from "vitest";
import { textureLabel } from "./texture";

describe("textureLabel", () => {
  it("maps known texture enum values to Chinese", () => {
    expect(textureLabel("puree")).toBe("泥");
    expect(textureLabel("mash")).toBe("糊");
    expect(textureLabel("coarse")).toBe("粗颗粒");
    expect(textureLabel("chunk")).toBe("小块");
  });
  it("returns null for null/undefined", () => {
    expect(textureLabel(null)).toBeNull();
    expect(textureLabel(undefined)).toBeNull();
  });
  it("passes unknown values through (forward-compat)", () => {
    expect(textureLabel("future_texture")).toBe("future_texture");
  });
});
