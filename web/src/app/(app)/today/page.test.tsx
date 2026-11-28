import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/today" }));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn(), flush: vi.fn() }));

import { ToastProvider } from "@/components/ds";
import { AppStateProvider, initialState, useApp, type TinyTableState } from "@/lib/app-state";
import { addMonthsClamped } from "@/lib/domain/visits";
import { localIsoDate } from "@/lib/domain/tracking";
import type { DayPlan } from "@/lib/domain/types";
import { track } from "@/lib/track";
import TodayPage from "./page";

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());

const plan: DayPlan = {
  date: today,
  meals: {
    breakfast: { recipeId: "peanut-oatmeal", reason: "A first taste of peanut.", safetyNotes: [], introducesAllergen: "peanut" },
    lunch: { recipeId: "cod-pea-leek-puree", reason: "Omega-3s at lunch.", safetyNotes: [], introducesAllergen: null },
    snack: { recipeId: "blueberry-yogurt-bowl", reason: "Something cool and sweet.", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: "sweet-potato-puree", reason: "Soft and iron-friendly.", safetyNotes: [], introducesAllergen: null },
  },
  summary: "A gentle day with one new taste.",
  stageId: 2,
};

const profile = (months: number) => ({
  name: "Mia",
  birthDate: addMonthsClamped(today, -months),
  feedingApproach: "mixed" as const,
  dietStyle: "none" as const,
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us" as const,
});

function seed(over: Partial<TinyTableState>) {
  window.localStorage.setItem(KEY, JSON.stringify({ ...initialState(), onboardedAt: today, consentAcceptedAt: today, ...over }));
}

function Probe() {
  const { state } = useApp();
  return (
    <output data-testid="probe">
      {JSON.stringify({ logs: state.logs.map((l) => [l.mealSlot, l.amount]), exposures: state.exposures.map((e) => e.group) })}
    </output>
  );
}

function renderToday() {
  return render(
    <AppStateProvider>
      <ToastProvider>
        <TodayPage />
        <Probe />
      </ToastProvider>
    </AppStateProvider>,
  );
}

const probe = () => JSON.parse(screen.getByTestId("probe").textContent ?? "{}") as { logs: [string, string][]; exposures: string[] };

beforeEach(() => {
  vi.mocked(track).mockReset();
  // The plan exists, so nothing should hit the network; fail loudly if it does.
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
});
afterEach(() => vi.unstubAllGlobals());

describe("Today", () => {
  it("sends a family with no profile to onboarding", async () => {
    renderToday();
    expect(await screen.findByRole("heading", { name: "Set your baby's table" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get started" })).toHaveAttribute("href", "/onboarding");
  });

  it("teaches readiness signs instead of planning under 4 months", async () => {
    seed({ profile: profile(2) });
    renderToday();
    expect(await screen.findByRole("heading", { name: "Not at the table just yet" })).toBeInTheDocument();
    expect(screen.getByText("Sits with little or no support")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("opens on the answer: greeting, one hero with one primary action, the rest as a list", async () => {
    seed({ profile: profile(9), plan });
    renderToday();
    expect(await screen.findByRole("heading", { level: 1, name: /Mia$/ })).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "Up next" });
    expect(within(hero).getAllByRole("link", { name: "How to make it" })).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Today's meals" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Also today" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(3);
  });

  it("logs in one tap, starts a first allergen taste, and undoes from the toast", async () => {
    // Pin the clock to breakfast time so breakfast (the peanut taste) is up next.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(today + "T08:00:00"));
    try {
      seed({ profile: profile(9), plan });
      renderToday();
      const hero = await screen.findByRole("region", { name: "Up next" });
      expect(within(hero).getByRole("heading", { name: /peanut/i })).toBeInTheDocument();

      fireEvent.click(within(hero).getByRole("button", { name: "Loved it" }));
      await waitFor(() => expect(probe().logs).toEqual([["breakfast", "loved"]]));
      expect(probe().exposures).toContain("peanut");
      expect(track).toHaveBeenCalledWith("meal_logged", { slot: "breakfast", amount: "loved", quick: 1 });

      const undo = await screen.findByRole("button", { name: "Undo" });
      expect(screen.getByText(/Breakfast logged\. First peanut taste/)).toBeInTheDocument();
      await act(async () => fireEvent.click(undo));
      await waitFor(() => expect(probe().logs).toEqual([]));
    } finally {
      vi.useRealTimers();
    }
  });

  it("brings a meal from the list into the hero and opens the note sheet after logging", async () => {
    seed({ profile: profile(9), plan });
    renderToday();
    await screen.findByRole("region", { name: "Up next" });
    fireEvent.click(screen.getByRole("button", { name: /^Dinner, / }));
    const hero = screen.getByRole("region", { name: "Up next" });
    expect(within(hero).getByRole("heading", { name: /sweet potato/i })).toBeInTheDocument();
    fireEvent.click(within(hero).getByRole("button", { name: "Not today" }));
    fireEvent.click(await within(hero).findByRole("button", { name: "Add a note" }));
    expect(await screen.findByRole("dialog", { name: "How did dinner go?" })).toBeInTheDocument();
  });

  it("mounts the daycare pack note under lunch on daycare days only", async () => {
    seed({ profile: profile(9), plan, daycare: { days: [0, 1, 2, 3, 4, 5, 6], nutFree: false, lunch: "daycare" } });
    renderToday();
    await screen.findByRole("region", { name: "Up next" });
    expect(screen.getAllByText(/Daycare provides lunch on/)).toHaveLength(1);
  });

  it("treats a server 429 as the quota state, not an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "quota" }), { status: 429 })));
    seed({ profile: profile(9) });
    renderToday();
    expect(await screen.findByRole("heading", { name: "Today's free plan is used up" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Pro" })).toHaveAttribute("href", "/pricing");
    expect(screen.queryByText(/couldn't set the table/)).not.toBeInTheDocument();
  });
});
