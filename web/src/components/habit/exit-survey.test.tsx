import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExitSurvey, shouldAskExitSurvey } from "./exit-survey";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { FREE_ENTITLEMENT } from "@/lib/domain/billing";
import { localIsoDate } from "@/lib/domain/tracking";

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());

function iso(daysAgo: number): string {
  return new Date(Date.parse(today + "T00:00:00Z") - daysAgo * 86400000).toISOString().slice(0, 10);
}

function seed(lapse: Record<string, unknown> | null) {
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
      lapse,
      childId: "t",
    }),
  );
}

function Probe() {
  const { lapse } = useApp();
  return <div data-testid="probe">{JSON.stringify(lapse)}</div>;
}

describe("shouldAskExitSurvey", () => {
  it("asks only after a full week away", () => {
    expect(shouldAskExitSurvey(iso(6), today)).toBe(false);
    expect(shouldAskExitSurvey(iso(7), today)).toBe(true);
    expect(shouldAskExitSurvey(iso(30), today)).toBe(true);
  });

  it("never asks without a previous open", () => {
    expect(shouldAskExitSurvey(null, today)).toBe(false);
  });

  it("waits 30 days after an answer", () => {
    expect(shouldAskExitSurvey(iso(40), today, iso(10))).toBe(false);
    expect(shouldAskExitSurvey(iso(40), today, iso(29))).toBe(false);
    expect(shouldAskExitSurvey(iso(40), today, iso(30))).toBe(true);
  });
});

describe("ExitSurvey", () => {
  afterEach(() => window.localStorage.clear());

  it("saves the chosen reason with today's date", async () => {
    seed(null);
    render(
      <AppStateProvider>
        <ExitSurvey open onClose={vi.fn()} />
        <Probe />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Too much logging" }));

    await waitFor(() => {
      expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
        askedAt: today,
        reason: "Too much logging",
      });
    });
    expect(await screen.findByText("Thanks — no judgement. Want to pause for 2 months?")).toBeInTheDocument();
  });

  it("pause records a 60-day pause and closes; keep going just closes", async () => {
    seed(null);
    const onClose = vi.fn();
    render(
      <AppStateProvider>
        <ExitSurvey open onClose={onClose} />
        <Probe />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Plan didn't fit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Pause" }));

    const expectedPause = new Date(Date.parse(today + "T00:00:00Z") + 60 * 86400000)
      .toISOString()
      .slice(0, 10);
    await waitFor(() => {
      expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
        askedAt: today,
        reason: "Plan didn't fit",
        pausedUntil: expectedPause,
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keep going closes without a pause date", async () => {
    seed(null);
    const onClose = vi.fn();
    render(
      <AppStateProvider>
        <ExitSurvey open onClose={onClose} />
        <Probe />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Baby eats fine now" }));
    fireEvent.click(await screen.findByRole("button", { name: "Keep going" }));

    await waitFor(() => {
      expect(JSON.parse(screen.getByTestId("probe").textContent ?? "null")).toEqual({
        askedAt: today,
        reason: "Baby eats fine now",
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
