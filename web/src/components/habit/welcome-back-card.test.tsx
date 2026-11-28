import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WelcomeBackCard } from "./welcome-back-card";
import { AppStateProvider } from "@/lib/app-state";
import { FREE_ENTITLEMENT } from "@/lib/domain/billing";
import { localIsoDate } from "@/lib/domain/tracking";
import { onPipEvent } from "@/lib/pip-bus";
import { track } from "@/lib/track";

vi.mock("@/lib/track", () => ({
  setTrackDeviceId: vi.fn(),
  track: vi.fn(),
  flush: vi.fn(),
}));

const KEY = "tinytable.state.v2";
const DISMISS_KEY = "tinytable.welcomeback.v1";
const today = localIsoDate(new Date());

function seed() {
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
    }),
  );
}

describe("WelcomeBackCard", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => window.localStorage.clear());

  it("shows the kind line and tracks one impression", async () => {
    seed();
    render(
      <AppStateProvider>
        <WelcomeBackCard lastStreak={5} />
      </AppStateProvider>,
    );

    expect(
      await screen.findByText("Welcome back. Stickers stay, streaks are for you, not for us."),
    ).toBeInTheDocument();
    // the count sits in its own tabular span, so match on the paragraph text
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === "P" &&
          el.textContent === "Your 5-day streak reset, and that's fine. The stickers you earned are still in your journal. Start anywhere, even just dinner.",
      ),
    ).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("welcome_back_shown");
  });

  it("buttons ask Pip for the low-effort path and dismiss for the day", async () => {
    seed();
    const asked: string[] = [];
    const off = onPipEvent((_kind, text) => {
      if (text) asked.push(text);
    });
    render(
      <AppStateProvider>
        <WelcomeBackCard lastStreak={3} />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Just dinner tonight?" }));
    expect(asked).toContain("Plan only dinner");
    expect(window.localStorage.getItem(DISMISS_KEY)).toBe(today);

    // Dismissed for today — the card is gone on this render pass.
    expect(screen.queryByText(/streaks are for you/)).not.toBeInTheDocument();
    off();
  });

  it("hides for streaks under 2", () => {
    seed();
    const { container } = render(
      <AppStateProvider>
        <WelcomeBackCard lastStreak={1} />
      </AppStateProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
