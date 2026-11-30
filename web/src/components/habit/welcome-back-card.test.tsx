import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WelcomeBackCard } from "./welcome-back-card";
import { AppStateProvider } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";

vi.mock("next/link", () => ({
  default: ({ href, children, onClick, ...rest }: { href: string; children: React.ReactNode; onClick?: (e: unknown) => void }) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </a>
  ),
}));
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

  it("offers the low-effort path (start with dinner) and dismisses for the day", async () => {
    seed();
    render(
      <AppStateProvider>
        <WelcomeBackCard lastStreak={3} />
      </AppStateProvider>,
    );

    const dinner = await screen.findByRole("link", { name: "Start with dinner" });
    expect(dinner).toHaveAttribute("href", "/today#meal-dinner");
    fireEvent.click(dinner);
    expect(window.localStorage.getItem(DISMISS_KEY)).toBe(today);
    // Dismissed for today: the card is gone on this render pass.
    expect(screen.queryByText(/streaks are for you/)).not.toBeInTheDocument();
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
