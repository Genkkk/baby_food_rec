import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { nav } = vi.hoisted(() => ({
  nav: { id: "sweet-potato-puree", search: new URLSearchParams("slot=dinner&date=2026-11-24&back=/recipes/sweet-potato-puree") },
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ recipeId: nav.id }),
  useSearchParams: () => nav.search,
}));
// LogSheet belongs to Today; cook mode only owns opening it with the right props.
vi.mock("@/components/today/log-sheet", () => ({
  LogSheet: (p: { open: boolean; slot: string; date: string; recipeId: string | null }) =>
    p.open ? <div data-testid="log-sheet">{[p.slot, p.date, p.recipeId].join("|")}</div> : null,
}));

const { trackSpy } = vi.hoisted(() => ({ trackSpy: vi.fn() }));
vi.mock("@/lib/track", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/track")>()), track: trackSpy }));

import { CookMode, minutesIn } from "./cook-mode";
import { installStorageStub } from "@/components/explore/test-storage";
import { AppStateProvider, initialState } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";

/**
 * The dark cook room: checklist, one step per view with keyboard and button
 * navigation, step timers, the safety section verbatim, and the log at the end.
 */

const NOW = new Date(2026, 10, 24, 9, 0, 0);

const profile: BabyProfile = {
  name: "Milo",
  birthDate: "2026-03-24",
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
};

function mount() {
  window.localStorage.setItem("tinytable.state.v2", JSON.stringify({ ...initialState(), profile }));
  return render(
    <AppStateProvider>
      <CookMode />
    </AppStateProvider>,
  );
}

const stepLabel = () => screen.getByLabelText(/^step \d+ of \d+$/i).getAttribute("aria-label");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installStorageStub();
  nav.id = "sweet-potato-puree";
  trackSpy.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("minutesIn", () => {
  it("reads the minutes a step names", () => {
    expect(minutesIn("Blend 1–2 min until smooth")).toBe(2);
    expect(minutesIn("Mash with a fork")).toBeNull();
  });
});

describe("CookMode", () => {
  it("closes back to where it came from", () => {
    mount();
    expect(screen.getByRole("link", { name: "Close cook mode" })).toHaveAttribute("href", "/recipes/sweet-potato-puree");
  });

  it("ticks ingredients off the prep checklist", () => {
    mount();
    const box = screen.getByRole("checkbox", { name: /^sweet potato,/i });
    expect(box).toHaveAttribute("aria-checked", "false");
    fireEvent.click(box);
    expect(box).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /prep\s*1\/1/i })).toBeInTheDocument();
  });

  it("walks the steps one per view with buttons and arrow keys", () => {
    nav.id = "african-stew"; // 6 steps
    mount();
    fireEvent.click(screen.getByRole("button", { name: /start cooking/i }));
    expect(stepLabel()).toBe("Step 1 of 6");
    expect(screen.getByRole("button", { name: "Previous step" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /next step/i }));
    expect(stepLabel()).toBe("Step 2 of 6");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(stepLabel()).toBe("Step 3 of 6");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(stepLabel()).toBe("Step 2 of 6");
    fireEvent.click(screen.getByRole("button", { name: "Go to step 6" }));
    expect(stepLabel()).toBe("Step 6 of 6");
    expect(screen.getByRole("button", { name: /serve it/i })).toBeInTheDocument();
  });

  it("starts and stops a step timer", () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(NOW);
    mount();
    fireEvent.click(screen.getByRole("button", { name: /start cooking/i }));
    // Step 1: "…microwave … for 5 to 8 minutes"
    fireEvent.click(screen.getByRole("button", { name: "Start 8 minute timer" }));
    expect(screen.getByText("Timer running")).toBeInTheDocument();
    for (let i = 0; i < 3; i++) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(screen.getByRole("img", { name: "Timer: 07:57 left" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop timer" }));
    expect(screen.getByRole("button", { name: "Start 8 minute timer" })).toBeInTheDocument();
  });

  it("serves with the safety check and opens the log for the right slot and date", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /^serve$/i }));
    expect(screen.getByRole("heading", { name: "Serve it safe" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Safety check" })).toHaveTextContent(/screened for your baby/i);
    expect(screen.getByText("Storing it safely")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /university of illinois/i })).toHaveAttribute("href", expect.stringContaining("illinois.edu"));
    fireEvent.click(screen.getByRole("button", { name: /all done\. how did it go/i }));
    expect(screen.getByTestId("log-sheet")).toHaveTextContent("dinner|2026-11-24|sweet-potato-puree");
  });

  it("warns before cooking and speaks the verdict verbatim when the recipe is blocked", () => {
    nav.id = "ham-flatbread";
    mount();
    expect(screen.getByRole("alert")).toHaveTextContent(/check before you cook/i);
    expect(screen.getByRole("alert")).toHaveTextContent("Added salt isn't used in the first year");
  });

  it("counts cook_started on entering the steps and cook_finished at the end, once each", () => {
    mount();
    expect(trackSpy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /start cooking/i }));
    fireEvent.click(screen.getByRole("button", { name: /^prep/i }));
    fireEvent.click(screen.getByRole("button", { name: /^cook$/i }));
    expect(trackSpy.mock.calls.filter((c) => c[0] === "cook_started")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /^serve$/i }));
    expect(trackSpy.mock.calls.filter((c) => c[0] === "cook_finished")).toHaveLength(1);
  });

  it("offers a way back for an unknown recipe", () => {
    nav.id = "nope";
    mount();
    expect(screen.getByRole("link", { name: "Browse recipes" })).toHaveAttribute("href", "/explore");
  });
});
