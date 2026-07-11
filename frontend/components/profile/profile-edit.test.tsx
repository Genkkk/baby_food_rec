import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import { ToastProvider } from "@/lib/toast";
import type { Baby } from "@/lib/types";

/**
 * Behavioral tests for the ProfileEdit (P5c Task 3).
 *
 * Mock surface: only the `api.*` methods ProfileEdit touches. Each test sets
 * up the resolution shapes it needs (allergens / preferences / ingredients /
 * tried / updateBaby / putAllergens / putPreferences). `ApiError` is the real
 * class so `instanceof` works in the component's catch.
 *
 * Coverage:
 *   - basics: dirty detection + save → updateBaby + onUpdated + toast
 *   - allergens: load → renders chips; add tag + 保存 → putAllergens called;
 *     reject → toast + draft kept
 *   - preferences: smoke (load + save round-trip)
 *   - tried: load → status-mapped read-only list; no edit affordance
 */
const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    updateBaby: vi.fn(),
    getAllergens: vi.fn(),
    putAllergens: vi.fn(),
    getPreferences: vi.fn(),
    putPreferences: vi.fn(),
    getIngredients: vi.fn(),
    getTriedIngredients: vi.fn(),
  },
}));

vi.mock("@/lib/api", () => ({
  api: apiMock,
  // Real ApiError class so `instanceof ApiError` in the component works.
  ApiError: class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
      this.name = "ApiError";
    }
  },
}));

import { ProfileEdit } from "./profile-edit";
import { ApiError } from "@/lib/api";

const BABY: Baby = {
  id: 1,
  name: "小宝",
  birth_date: "2025-11-15",
  age_months: 7,
  gender: "male",
};

const INGREDIENTS = [
  { id: 1, name: "鸡蛋", category: "蛋白质", allergen_group: "蛋类" },
  { id: 2, name: "牛奶", category: "奶", allergen_group: "奶类" },
  { id: 3, name: "南瓜", category: "蔬菜", allergen_group: null },
  { id: 4, name: "苹果", category: "水果", allergen_group: null },
];

function happyAllergens() {
  apiMock.getAllergens.mockResolvedValue({
    confirmed: ["鸡蛋"],
    avoidance: [],
  });
}
function happyPreferences() {
  apiMock.getPreferences.mockResolvedValue({
    liked: ["南瓜"],
    disliked: [],
  });
}
function happyIngredients() {
  apiMock.getIngredients.mockResolvedValue(INGREDIENTS);
}
function happyTried() {
  apiMock.getTriedIngredients.mockResolvedValue([
    {
      ingredient_id: 3,
      first_tried_date: "2026-07-05",
      status: "observing_3d",
    },
    {
      ingredient_id: 4,
      first_tried_date: "2026-06-20",
      status: "cleared",
    },
    {
      ingredient_id: 1,
      first_tried_date: "2026-06-01",
      status: "had_reaction",
    },
  ]);
}

function renderEdit(baby: Baby = BABY) {
  const onUpdated = vi.fn();
  render(
    <ToastProvider>
      <ProfileEdit baby={baby} onUpdated={onUpdated} />
    </ToastProvider>,
  );
  return { onUpdated };
}

/** Wait for all section bodies to finish their initial load. */
async function waitForLoaded() {
  await waitFor(() => {
    expect(screen.queryAllByText(/加载中/).length).toBe(0);
  });
  // The skeleton's `aria-busy` blocks disappear once the real content renders.
  await waitFor(() =>
    expect(screen.queryAllByLabelText("已尝试食材列表")).toBeTruthy(),
  );
}

describe("ProfileEdit", () => {
  beforeEach(() => {
    Object.values(apiMock).forEach((m) => m.mockReset());
    happyIngredients();
    happyAllergens();
    happyPreferences();
    happyTried();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the four section titles on mount", async () => {
    renderEdit();
    expect(screen.getByText("基础信息")).toBeTruthy();
    expect(await screen.findByText("过敏")).toBeTruthy();
    expect(await screen.findByText("偏好")).toBeTruthy();
    expect(await screen.findByText("已尝试食材")).toBeTruthy();
  });

  describe("基础信息 section", () => {
    it("saves name change → updateBaby + onUpdated + success toast", async () => {
      apiMock.updateBaby.mockResolvedValue({ ...BABY, name: "大宝" });
      const { onUpdated } = renderEdit();

      // Edit the name field (basics section's editable input).
      const nameInput = screen.getByLabelText("宝宝昵称");
      fireEvent.change(nameInput, { target: { value: "大宝" } });

      const saveButtons = screen.getAllByRole("button", { name: /^保存$/ });
      // The basics section is the first editable section — its 保存 button is
      // the one rendered inside the form. (Per-section independence.)
      fireEvent.click(saveButtons[0]);

      await waitFor(() => expect(apiMock.updateBaby).toHaveBeenCalledTimes(1));
      expect(apiMock.updateBaby).toHaveBeenCalledWith(
        expect.objectContaining({ name: "大宝" }),
      );
      await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1));
      // The toast sets expectations: the save also reshapes the next /today plan
      // via Task 1's cache-invalidation, not just "persisted".
      expect(
        await screen.findByText("已保存,推荐将按新档案更新"),
      ).toBeTruthy();
    });

    it("keeps the draft and shows an error toast when updateBaby rejects", async () => {
      apiMock.updateBaby.mockRejectedValue(new ApiError(500, "服务器开小差了"));
      renderEdit();

      const nameInput = screen.getByLabelText("宝宝昵称");
      fireEvent.change(nameInput, { target: { value: "大宝" } });

      fireEvent.click(screen.getAllByRole("button", { name: /^保存$/ })[0]);

      // Error toast surfaces with the parsed message.
      expect(await screen.findByText("服务器开小差了")).toBeTruthy();
      // Draft retained — the input still shows the unsaved value.
      expect(nameInput).toHaveValue("大宝");
    });

    it("disables 保存 when no field has changed (dirty detection)", () => {
      renderEdit();
      // No changes yet → first 保存 button is disabled.
      const saveButtons = screen.getAllByRole("button", { name: /^保存$/ });
      expect(saveButtons[0]).toBeDisabled();
    });

    it("hides the 不填 gender option when a gender is already set (P5c review I1)", () => {
      // BABY has gender "male" → the unsatisfiable clear option is hidden so
      // the UI can't attempt a backend-silent no-op (with a lying 已保存 toast).
      renderEdit();
      const group = screen.getByRole("radiogroup", { name: "性别" });
      // 男↔女 switch stays open; 不填 is gone.
      expect(group.querySelector('input[value="male"]')).toBeTruthy();
      expect(group.querySelector('input[value="female"]')).toBeTruthy();
      expect(group.querySelector('input[value=""]')).toBeNull();
      // The 不填 label itself isn't rendered.
      expect(screen.queryByText("不填")).toBeNull();
    });

    it("keeps the 不填 gender option when gender is null (clear still allowed pre-set)", () => {
      renderEdit({ ...BABY, gender: null });
      const group = screen.getByRole("radiogroup", { name: "性别" });
      // Gender unset → 不填 remains a valid choice.
      expect(group.querySelector('input[value=""]')).toBeTruthy();
      expect(screen.getByText("不填")).toBeTruthy();
    });
  });

  describe("过敏 section", () => {
    it("renders the loaded confirmed/avoidance tags as chips", async () => {
      renderEdit();

      // 鸡蛋 was loaded as a confirmed allergen → renders as a chip.
      expect(await screen.findByLabelText("移除 鸡蛋")).toBeTruthy();
    });

    it("adds a tag and 保存 → putAllergens called with the new list", async () => {
      apiMock.putAllergens.mockResolvedValue({
        confirmed: ["鸡蛋", "花生"],
        avoidance: [],
      });
      renderEdit();

      // Wait for the load to populate the existing chip.
      await screen.findByLabelText("移除 鸡蛋");

      // The 已确认过敏源 picker is the first combobox; type + Enter adds.
      const inputs = screen.getAllByRole("combobox");
      fireEvent.change(inputs[0], { target: { value: "花生" } });
      fireEvent.keyDown(inputs[0], { key: "Enter" });

      // The 过敏 section's 保存 button is the second one (after basics).
      // Use the form context by finding the button adjacent to the section.
      const allergensSection = screen
        .getByText("过敏")
        .closest("section")!;
      const saveBtn = within(allergensSection).getByRole("button", {
        name: /^保存$/,
      });
      fireEvent.click(saveBtn);

      await waitFor(() =>
        expect(apiMock.putAllergens).toHaveBeenCalledTimes(1),
      );
      expect(apiMock.putAllergens).toHaveBeenCalledWith({
        confirmed: ["鸡蛋", "花生"],
        avoidance: [],
      });
      expect(
        await screen.findByText("已保存,推荐将按新档案更新"),
      ).toBeTruthy();
    });

    it("rejects on save → error toast + draft kept (chip still present)", async () => {
      apiMock.putAllergens.mockRejectedValueOnce(
        new ApiError(400, "与暂不引入冲突"),
      );
      renderEdit();
      await screen.findByLabelText("移除 鸡蛋");

      const inputs = screen.getAllByRole("combobox");
      fireEvent.change(inputs[0], { target: { value: "花生" } });
      fireEvent.keyDown(inputs[0], { key: "Enter" });

      const allergensSection = screen.getByText("过敏").closest("section")!;
      const saveBtn = within(allergensSection).getByRole("button", {
        name: /^保存$/,
      });
      fireEvent.click(saveBtn);

      expect(await screen.findByText("与暂不引入冲突")).toBeTruthy();
      // Draft retained — both the original chip and the newly-added chip stay.
      expect(screen.getByLabelText("移除 鸡蛋")).toBeTruthy();
      expect(screen.getByLabelText("移除 花生")).toBeTruthy();
    });
  });

  describe("偏好 section", () => {
    it("renders loaded liked/disliked tags and round-trips a save", async () => {
      apiMock.putPreferences.mockResolvedValue({
        liked: ["南瓜", "苹果"],
        disliked: [],
      });
      renderEdit();
      expect(await screen.findByLabelText("移除 南瓜")).toBeTruthy();

      // Add 苹果 to liked (first combobox in the preferences section).
      const prefSection = screen.getByText("偏好").closest("section")!;
      const inputs = within(prefSection).getAllByRole("combobox");
      fireEvent.change(inputs[0], { target: { value: "苹果" } });
      fireEvent.keyDown(inputs[0], { key: "Enter" });

      fireEvent.click(
        within(prefSection).getByRole("button", { name: /^保存$/ }),
      );

      await waitFor(() =>
        expect(apiMock.putPreferences).toHaveBeenCalledWith({
          liked: ["南瓜", "苹果"],
          disliked: [],
        }),
      );
      // The success toast mirrors basics + allergens (sets the "推荐将刷新" expectation).
      expect(
        await screen.findByText("已保存,推荐将按新档案更新"),
      ).toBeTruthy();
    });
  });

  describe("已尝试食材 section (read-only)", () => {
    it("renders the tried list with status-mapped labels, sorted by date desc", async () => {
      renderEdit();

      // 三 rows render with the right status labels (and names via ingredient
      // lookup). Date desc → 南瓜 (7/5) before 苹果 (6/20) before 鸡蛋 (6/1).
      const list = await screen.findByLabelText("已尝试食材列表");
      const items = within(list).getAllByRole("listitem");

      expect(items.length).toBe(3);

      // 南瓜 → 观察中 (observing_3d), first row.
      expect(within(items[0]).getByText("南瓜")).toBeTruthy();
      expect(within(items[0]).getByText("观察中")).toBeTruthy();
      expect(within(items[0]).getByText(/7月5日/)).toBeTruthy();

      // 苹果 → 已适应 (cleared).
      expect(within(items[1]).getByText("苹果")).toBeTruthy();
      expect(within(items[1]).getByText("已适应")).toBeTruthy();

      // 鸡蛋 → 有反应 (had_reaction).
      expect(within(items[2]).getByText("鸡蛋")).toBeTruthy();
      expect(within(items[2]).getByText("有反应")).toBeTruthy();
    });

    it("does not expose any 保存 button or editable input inside the tried section", async () => {
      renderEdit();
      await screen.findByLabelText("已尝试食材列表");

      const triedSection = screen
        .getByText("已尝试食材")
        .closest("section")!;

      // Read-only — no save button, no tag-picker combobox.
      expect(
        within(triedSection).queryByRole("button", { name: /^保存$/ }),
      ).toBeNull();
      expect(within(triedSection).queryByRole("combobox")).toBeNull();
    });

    it("renders the friendly empty state when there are no tried ingredients", async () => {
      apiMock.getTriedIngredients.mockResolvedValue([]);
      renderEdit();
      expect(await screen.findByText("还没有尝试记录")).toBeTruthy();
    });
  });
});
