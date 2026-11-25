import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn() }));

import { AppStateProvider } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { batchQueue, freezerList, reheatHints } from "@/lib/domain/week";
import type { DayPlan, PlanPick } from "@/lib/domain/types";
import { BatchSession } from "./batch-session";
import { loadFreezer, saveFreezer } from "./week-store";
import { WeekScreen } from "./week-screen";

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());
const NOW = new Date("2026-11-29T19:30:00"); // Sunday evening — the plan-the-week moment
const WEEK = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];

const pick = (recipeId: string): PlanPick => ({ recipeId, reason: "", safetyNotes: [], introducesAllergen: null });
const planFor = (date: string): DayPlan => ({
  date,
  meals: {
    breakfast: pick("peanut-oatmeal"),
    lunch: pick("cod-pea-leek-puree"),
    snack: pick("blueberry-yogurt-bowl"),
    dinner: pick("sweet-potato-puree"),
  },
  summary: "",
  stageId: 2,
});

function seed(over: Record<string, unknown> = {}) {
  window.localStorage.setItem(
    KEY,
    JSON.stringify({
      version: 2,
      deviceId: "t",
      profile: { name: "Milo", birthDate: "2026-02-24", feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us" },
      onboardedAt: today,
      consentAcceptedAt: today,
      plan: planFor(today),
      history: [],
      logs: [],
      exposures: [],
      savedRecipeIds: [],
      pantryFoodIds: [],
      usage: null,
      trialStartedAt: null,
      rejected: null,
      ...over,
    }),
  );
}

function proEntitlement() {
  return { tier: "pro", since: today, plan: "yearly", expiresAt: "2099-01-01" };
}

/** /api/plan answers with a plan for whatever date was asked; everything else is ok. */
function stubPlanApi() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).includes("/api/plan")) return new Response(JSON.stringify({ ok: true }), { status: 200 });
    const body = JSON.parse(String(init?.body ?? "{}")) as { date?: string; slotFocus?: string | null };
    const plan = planFor(body.date ?? today);
    return new Response(JSON.stringify({ plan }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function dayCards() {
  return screen
    .getAllByRole("listitem")
    .filter((li) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{4}-\d{2}-\d{2}/.test(li.getAttribute("aria-label") ?? ""));
}

describe("WeekScreen", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("Pro: plans all seven days lazily, one date at a time", async () => {
    seed({ entitlement: proEntitlement() });
    const fetchMock = stubPlanApi();
    render(
      <AppStateProvider>
        <WeekScreen now={NOW} />
      </AppStateProvider>,
    );
    expect(await screen.findByText("Seven days")).toBeInTheDocument();
    // one date at a time: the progress line names the day being planned
    await waitFor(() => expect(screen.getByText(/Planning (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)…/)).toBeInTheDocument(), { timeout: 3000 });
    await waitFor(() => expect(screen.getByText(/7 days set, 28 meals/)).toBeInTheDocument(), { timeout: 5000 });
    expect(dayCards().map((li) => li.getAttribute("aria-label"))).toEqual(WEEK.map((d, i) => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i] + " " + d));
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes("/api/plan"))).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Swap lunch on Monday" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-plan week" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy list/ })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /sweet potato/i })).toBeInTheDocument();
    expect(screen.getByText("Sun")).toBeInTheDocument(); // weekday chip on a 7-day item
  });

  it("Free: Monday preview, six locked days and the paywall", async () => {
    seed(); // free entitlement
    stubPlanApi();
    render(
      <AppStateProvider>
        <WeekScreen now={NOW} />
      </AppStateProvider>,
    );
    expect(await screen.findByText("Monday preview")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Swap lunch on Monday" })).toBeInTheDocument());
    expect(screen.getAllByLabelText(/\(Pro\)$/)).toHaveLength(6);
    expect(screen.getByText("Unlock with Pro")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Re-plan week" })).toBeNull();
    fireEvent.click(screen.getByText("Unlock with Pro"));
    expect(await screen.findByRole("dialog", { name: "TinyTable Pro" })).toBeInTheDocument();
  });

  it("Turns travel mode on and off from the week", async () => {
    seed({ entitlement: proEntitlement() });
    stubPlanApi();
    render(
      <AppStateProvider>
        <WeekScreen now={NOW} />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /We’re away/ }));
    expect(await screen.findByText(/Travel mode is on/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /We’re away/ })).toBeInTheDocument());
  });
});

describe("BatchSession", () => {
  afterEach(() => cleanup());

  const monday: DayPlan = { ...planFor(WEEK[0]), meals: { dinner: pick("sweet-potato-puree"), lunch: pick("broccoli-beef-puree") } };

  it("opens a consolidated checklist, links each recipe and freezes portions", async () => {
    const queue = batchQueue([monday]);
    expect(queue.map((q) => q.recipeId).sort()).toEqual(["broccoli-beef-puree", "sweet-potato-puree"]);
    const onFreeze = vi.fn();
    render(<BatchSession queue={queue} frozen={[]} hints={[]} onFreeze={onFreeze} />);
    fireEvent.click(screen.getByRole("button", { name: "Start batch session" }));
    expect(await screen.findByText("Batch session")).toBeInTheDocument();
    expect(screen.getByText("1 1/2 tsp")).toBeInTheDocument(); // olive oil, summed across both recipes
    expect(screen.getAllByRole("link", { name: /^Cook / })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: /^Froze \d+ portions$/ })[0]);
    expect(onFreeze).toHaveBeenCalledWith(expect.any(String), expect.any(Number));
  });

  it("shows the freezer row with reheat hints", () => {
    saveFreezer({ "sweet-potato-puree": 3 });
    const freezer = { "sweet-potato-puree": 3 };
    render(
      <BatchSession queue={[]} frozen={freezerList(freezer)} hints={reheatHints(freezer, [monday])} onFreeze={vi.fn()} />,
    );
    expect(screen.getByText("Freezer")).toBeInTheDocument();
    expect(screen.getByText("×3")).toBeInTheDocument();
    expect(screen.getByText(/reheat tonight/)).toBeInTheDocument();
    expect(loadFreezer()).toEqual({ "sweet-potato-puree": 3 });
  });
});
