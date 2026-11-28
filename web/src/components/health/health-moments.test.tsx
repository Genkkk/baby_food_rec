import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn() }));

import { AppStateProvider, initialState, type TinyTableState } from "@/lib/app-state";
import { addMonthsClamped } from "@/lib/domain/visits";
import { GAGGING_VS_CHOKING } from "@/lib/domain/ladder";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { HealthMoments } from "@/components/health/health-moments";

const KEY = "tinytable.state.v2";
const DAY = 86400000;
/** ISO date shifted by n days, in UTC — only ever fed to addMonthsClamped / the state. */
const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * DAY).toISOString().slice(0, 10);

function seed(over: Partial<TinyTableState> = {}) {
  window.localStorage.setItem(KEY, JSON.stringify({ ...initialState(), ...over }));
}
function persisted(): TinyTableState {
  return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as TinyTableState;
}
const profile = (birthDate: string) => ({
  name: "Milo",
  birthDate,
  feedingApproach: "mixed" as const,
  dietStyle: "none" as const,
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us" as const,
});
const moments = () => document.querySelectorAll("[data-health-moment]");

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(track).mockReset();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("HealthMoments: one card at a time", () => {
  it("shows the visit prep card when a checkup is 3 days out, shares the one-pager for free, and can be put off", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addMonthsClamped(addDays(today, 3), -12)), logs: [] });
    render(
      <AppStateProvider>
        <HealthMoments />
      </AppStateProvider>,
    );
    expect(await screen.findByRole("heading", { name: "12-month checkup in 3 days" })).toBeInTheDocument();
    expect(moments()).toHaveLength(1);
    expect(moments()[0]).toHaveAttribute("data-health-moment", "visit");
    // A fresh account gets a useful line, not a row of zeros.
    expect(screen.getByText(/Nothing is logged yet/)).toBeInTheDocument();
    expect(screen.queryByText(/0 of 9 allergens/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the journal" })).toHaveAttribute("href", "/journal");
    expect(screen.queryByRole("button", { name: /Pro|Unlock|See Pro plans/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Share one-pager" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Copied. Paste it into the patient portal or a text.");
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    const shared = vi.mocked(navigator.clipboard.writeText).mock.calls[0][0];
    expect(shared).toMatch(/12-month checkup\W+feeding summary/);
    expect(track).toHaveBeenCalledWith("visit_prep_share", { months: 12, how: "copied" });

    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    // An 11-month-old with no rung chosen is next in line: the ladder takes the slot.
    expect(await screen.findByRole("heading", { name: "Lumps are a skill, not a preference" })).toBeInTheDocument();
    expect(moments()).toHaveLength(1);
    expect(window.localStorage.getItem("tinytable.health.visit")).toBe(today);
  });

  it("offers the texture ladder at 9 months until a rung is chosen, with the gagging-vs-choking rule verbatim", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addDays(addMonthsClamped(today, -9), -2)) });
    render(
      <AppStateProvider>
        <HealthMoments />
      </AppStateProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Lumps are a skill, not a preference" })).toBeInTheDocument();
    expect(moments()[0]).toHaveAttribute("data-health-moment", "ladder");
    expect(screen.getByText(GAGGING_VS_CHOKING)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "The texture ladder" }).children).toHaveLength(3);

    fireEvent.click(screen.getByRole("radio", { name: "Pieces" }));
    await waitFor(() => expect(persisted().profile?.textureStep).toBe(2));
    expect(track).toHaveBeenCalledWith("texture_step_set", { step: 2, kept: false });
    expect(await screen.findByRole("heading", { name: "A different kind of week?" })).toBeInTheDocument();
  });

  it("keeps purées when asked, with no shame", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addDays(addMonthsClamped(today, -10), 0)) });
    render(
      <AppStateProvider>
        <HealthMoments />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Keep purées for now" }));
    await waitFor(() => expect(persisted().profile?.textureStep).toBe(1));
    expect(track).toHaveBeenCalledWith("texture_step_set", { step: 1, kept: true });
  });

  it("turns a life mode on with one chip and off again, telling Pip each time", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addMonthsClamped(today, -7)) });
    render(
      <AppStateProvider>
        <HealthMoments />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Sick this week" }));
    expect(await screen.findByRole("heading", { name: "Sick week is on" })).toBeInTheDocument();
    expect(screen.getByText(/Gentle 15-minute purées and mashes/)).toBeInTheDocument();
    await waitFor(() => expect(persisted().mode).toEqual({ kind: "sick", since: today }));
    expect(track).toHaveBeenCalledWith("mode_set", { kind: "sick" });

    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
    expect(await screen.findByRole("heading", { name: "A different kind of week?" })).toBeInTheDocument();
    await waitFor(() => expect(persisted().mode).toBeNull());
    expect(track).toHaveBeenCalledWith("mode_set", { kind: "off" });
  });

  it("graduates at 24 months with the journal's numbers, once", async () => {
    const today = localIsoDate(new Date());
    seed({
      profile: profile(addDays(addMonthsClamped(today, -24), -1)),
      logs: [{ id: "a", date: today, mealSlot: "lunch", recipeId: null, foodIds: ["banana"], amount: "loved", reaction: false, createdAt: today + "T12:00:00.000Z" }],
      exposures: [{ group: "egg", status: "cleared", firstTriedDate: "2026-01-01" }],
      praise: { dismissedOn: null, earned: [1, 3, 7], lastStreak: 7 },
    });
    render(
      <AppStateProvider>
        <HealthMoments />
      </AppStateProvider>,
    );
    expect(await screen.findByRole("heading", { name: "A whole first year of tables" })).toBeInTheDocument();
    const card = moments()[0];
    expect(within(card as HTMLElement).getByText("Meals logged").nextElementSibling).toHaveTextContent("1");
    expect(within(card as HTMLElement).getByText("Allergens cleared").nextElementSibling).toHaveTextContent("1");
    expect(within(card as HTMLElement).getByText("Stickers").nextElementSibling).toHaveTextContent("3");
    expect(screen.getByRole("link", { name: "Print the book" })).toHaveAttribute("href", "/journal?print=1");

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByRole("heading", { name: "A different kind of week?" })).toBeInTheDocument();
    expect(window.localStorage.getItem("tinytable.health.graduation-done")).toBe("1");
  });
});
