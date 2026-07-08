import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { TagPicker } from "./tag-picker";

/**
 * Behavioral tests for the TagPicker (P5c Task 3).
 *
 * TagPicker is a controlled component: `value`/`onChange` live in the parent.
 * The four cases exercised below mirror the spec bullets:
 *   - type + Enter adds
 *   - chip × removes
 *   - typing filters the suggestion list
 *   - free-text add (a value NOT in suggestions) still works
 * Plus the contract nuances: dup suppression (case-insensitive), Backspace
 * removes the last chip, comma is a free-text delimiter.
 */

const SUGGESTIONS = ["鸡蛋", "牛奶", "花生", "鱼", "虾", "小麦"];

function setup({
  value = [],
  suggestions = SUGGESTIONS,
  placeholder,
  onChange = vi.fn<(next: string[]) => void>(),
}: {
  value?: string[];
  suggestions?: string[];
  placeholder?: string;
  onChange?: ReturnType<typeof vi.fn<(next: string[]) => void>>;
} = {}) {
  const handlers = { onChange };
  render(
    <TagPicker
      value={value}
      onChange={handlers.onChange}
      suggestions={suggestions}
      placeholder={placeholder}
    />,
  );
  return { handlers };
}

function getInput(): HTMLInputElement {
  return screen.getByRole("combobox") as HTMLInputElement;
}

describe("TagPicker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.clearAllMocks();
  });

  it("adds a tag on Enter when typing free-text (no suggestion highlighted)", () => {
    const onChange = vi.fn();
    setup({ onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "坚果" } });
    // No suggestion matches "坚果" → it's free-text. Enter commits the raw input.
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith(["坚果"]);
  });

  it("adds a tag from the highlighted suggestion when one matches", () => {
    const onChange = vi.fn();
    setup({ onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "鸡" } });
    // "鸡蛋" should now be the first suggestion.
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith(["鸡蛋"]);
  });

  it("adds a tag when the user clicks a suggestion", () => {
    const onChange = vi.fn();
    setup({ onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "花" } });
    // The option is a <li role="option">; the actual click target is the
    // button nested inside it (firing click on the <li> directly doesn't
    // bubble through React to the button's onClick).
    const option = screen.getByRole("option", { name: /花生/ });
    const btn = option.querySelector("button")!;
    fireEvent.click(btn);

    expect(onChange).toHaveBeenCalledWith(["花生"]);
  });

  it("filters suggestions case-insensitively as the user types", () => {
    setup();

    const input = getInput();
    fireEvent.change(input, { target: { value: "N" } }); // not in any suggestion

    // No suggestion contains "N", so the listbox is empty.
    expect(screen.queryByRole("option")).toBeNull();

    fireEvent.change(input, { target: { value: "牛" } });
    expect(screen.getByRole("option", { name: /牛奶/ })).toBeTruthy();
  });

  it("excludes already-selected values from the suggestion dropdown", () => {
    setup({ value: ["鸡蛋"] });

    const input = getInput();
    fireEvent.change(input, { target: { value: "鸡" } });

    // "鸡蛋" is already selected → not in the dropdown.
    expect(screen.queryByRole("option", { name: /鸡蛋/ })).toBeNull();
  });

  it("suppresses duplicates case-insensitively (no onChange when adding existing)", () => {
    const onChange = vi.fn();
    setup({ value: ["鸡蛋"], onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "鸡蛋" } });
    fireEvent.keyDown(input, { key: "Enter" });

    // Same value (case-insensitive) → no call. Input clears instead.
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("");
  });

  it("removes a chip via its × button", () => {
    const onChange = vi.fn();
    setup({ value: ["鸡蛋", "牛奶"], onChange });

    // Each chip has an accessible 「移除 <name>」 label.
    fireEvent.click(screen.getByLabelText("移除 鸡蛋"));

    expect(onChange).toHaveBeenCalledWith(["牛奶"]);
  });

  it("removes the last chip on Backspace when the input is empty", () => {
    const onChange = vi.fn();
    setup({ value: ["鸡蛋", "牛奶"], onChange });

    const input = getInput();
    fireEvent.keyDown(input, { key: "Backspace" });

    expect(onChange).toHaveBeenCalledWith(["鸡蛋"]);
  });

  it("commits free-text on comma delimiter (and ignores highlighted suggestion)", () => {
    const onChange = vi.fn();
    setup({ onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "鸡" } });
    // Comma always commits the raw input (free-text), even though "鸡蛋" is
    // the highlighted suggestion. Useful for typing "坚果," to add the allergen
    // group "坚果" instead of jumping to "鸡蛋".
    fireEvent.keyDown(input, { key: "," });

    expect(onChange).toHaveBeenCalledWith(["鸡"]);
  });

  it("ignores empty / whitespace input on Enter", () => {
    const onChange = vi.fn();
    setup({ onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).not.toHaveBeenCalled();
  });

  it("clears the input after a successful add so the next tag can be typed", async () => {
    const onChange = vi.fn();
    setup({ onChange });

    const input = getInput();
    fireEvent.change(input, { target: { value: "坚果" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(input.value).toBe(""));
  });
});
