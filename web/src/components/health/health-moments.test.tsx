import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn() }));

import { AppStateProvider, initialState, type TinyTableState } from "@/lib/app-state";
import { addMonthsClamped } from "@/lib/domain/visits";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { HealthMoments, visitWhen } from "@/components/health/health-moments";
import { ToastProvider } from "@/components/ds";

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

function renderMoments() {
  return render(
    <AppStateProvider>
      <ToastProvider>
        <HealthMoments />
      </ToastProvider>
    </AppStateProvider>,
  );
}

describe("HealthMoments: at most one card, one line and one action", () => {
  it("announces a checkup 3 days out in one line, shares the one-pager for free, and can be hidden for today", async () => {
    const today = localIsoDate(new Date());
    const visitDay = addDays(today, 3);
    seed({ profile: profile(addMonthsClamped(visitDay, -12)), logs: [] });
    renderMoments();
    const when = visitWhen(visitDay, 3);
    expect(await screen.findByRole("heading", { name: `Milo's 12-month checkup is ${when}.` })).toBeInTheDocument();
    expect(moments()).toHaveLength(1);
    expect(moments()[0]).toHaveAttribute("data-health-moment", "visit");
    // No zero-deficit copy, no paywall.
    expect(document.body.textContent).not.toMatch(/0 of 9|Pro\b|Unlock/);
    // exactly one action plus the hide button
    expect(screen.getAllByRole("button")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Share one-pager" }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1));
    const shared = vi.mocked(navigator.clipboard.writeText).mock.calls[0][0];
    expect(shared).toMatch(/12-month checkup\W+feeding summary/);
    expect(await screen.findByText("Copied. Paste it into the patient portal or a text.")).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("visit_prep_share", { months: 12, how: "copied" });

    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(moments()).toHaveLength(0);
    expect(window.localStorage.getItem("tinytable.health.visit")).toBe(today);
  });

  it("names the day in plain words", () => {
    expect(visitWhen("2026-12-03", 0)).toBe("today");
    expect(visitWhen("2026-12-03", 1)).toBe("tomorrow");
    expect(visitWhen("2026-12-03", 3)).toBe("Thursday");
  });

  it("stays quiet on Today for a 9-month-old with nothing due (ladder and mode chooser live elsewhere now)", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addDays(addMonthsClamped(today, -9), -20)) });
    renderMoments();
    await waitFor(() => expect(moments()).toHaveLength(0));
    expect(screen.queryByText(/Lumps are a skill/)).not.toBeInTheDocument();
    expect(screen.queryByText(/different kind of week/)).not.toBeInTheDocument();
  });

  it("shows an active sick week as one line with a single 'Turn off'", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addDays(addMonthsClamped(today, -7), -20)), mode: { kind: "sick", since: today } });
    renderMoments();
    expect(await screen.findByRole("heading", { name: /Sick week is on/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
    await waitFor(() => expect(persisted().mode).toBeNull());
    expect(track).toHaveBeenCalledWith("mode_set", { kind: "off" });
    await waitFor(() => expect(moments()).toHaveLength(0));
  });

  it("graduates at 24 months in one line with 'Print the book', once", async () => {
    const today = localIsoDate(new Date());
    seed({ profile: profile(addDays(addMonthsClamped(today, -24), -20)) });
    renderMoments();
    expect(await screen.findByRole("heading", { name: "Milo's first year of tables is complete." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Print the book" })).toHaveAttribute("href", "/journal?print=1");
    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(window.localStorage.getItem("tinytable.health.graduation-done")).toBe("1");
    expect(moments()).toHaveLength(0);
  });
});
