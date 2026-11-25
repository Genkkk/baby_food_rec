import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DaycareSettings } from "./daycare-settings";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { FREE_ENTITLEMENT } from "@/lib/domain/billing";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import type { TinyTableState } from "@/lib/app-state";

vi.mock("@/lib/track", () => ({
  setTrackDeviceId: vi.fn(),
  track: vi.fn(),
  flush: vi.fn(),
}));

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());

function seed(over: Record<string, unknown> = {}) {
  window.localStorage.setItem(
    KEY,
    JSON.stringify({
      version: 2,
      deviceId: "t",
      profile: {
        name: "Milo",
        birthDate: "2026-02-24",
        feedingApproach: "mixed",
        dietStyle: "none",
        allergenAvoid: [],
        dislikedFoodIds: [],
        likedFoodIds: [],
        units: "us",
      },
      onboardedAt: today,
      consentAcceptedAt: today,
      plan: null,
      history: [],
      logs: [],
      exposures: [],
      savedRecipeIds: [],
      pantryFoodIds: [],
      entitlement: FREE_ENTITLEMENT,
      usage: null,
      trialStartedAt: null,
      rejected: null,
      praise: { dismissedOn: null, earned: [] },
      tomorrowPlan: null,
      shopping: null,
      mode: null,
      daycare: null,
      allergenOrder: null,
      lapse: null,
      childId: "t",
      ...over,
    }),
  );
}

function Probe() {
  const { state } = useApp();
  const daycare = (state as TinyTableState).daycare;
  return <div data-testid="probe">{JSON.stringify(daycare)}</div>;
}

describe("DaycareSettings", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => window.localStorage.clear());

  it("toggling a weekday writes daycare days to state and tracks it", async () => {
    seed();
    render(
      <AppStateProvider>
        <DaycareSettings />
        <Probe />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Tue" }));
    await screen.findByText("Tue");
    expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
      days: [2],
      nutFree: false,
      lunch: "packed",
    });
    expect(track).toHaveBeenCalledWith("daycare_set", { days: 1 });

    fireEvent.click(screen.getByRole("button", { name: "Wed" }));
    expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
      days: [2, 3],
      nutFree: false,
      lunch: "packed",
    });
  });

  it("deselecting the last day clears daycare to null", async () => {
    seed({ daycare: { days: [2], nutFree: true, lunch: "daycare" } });
    render(
      <AppStateProvider>
        <DaycareSettings />
        <Probe />
      </AppStateProvider>,
    );

    const chip = await screen.findByRole("button", { name: "Tue" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(chip);
    expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toBeNull();
    expect(track).toHaveBeenCalledWith("daycare_set", { days: 0 });
  });

  it("writes lunch and nut-free changes on daycare days", async () => {
    seed({ daycare: { days: [2], nutFree: false, lunch: "packed" } });
    render(
      <AppStateProvider>
        <DaycareSettings />
        <Probe />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole("switch"));
    expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
      days: [2],
      nutFree: true,
      lunch: "packed",
    });

    fireEvent.click(screen.getByRole("radio", { name: "Daycare provides" }));
    expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
      days: [2],
      nutFree: true,
      lunch: "daycare",
    });
  });
});
