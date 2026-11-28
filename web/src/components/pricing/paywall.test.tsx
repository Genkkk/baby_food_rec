import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaywallSheet } from "./pricing-sheet";
import { PricingTable } from "./pricing-table";
import { AppStateProvider, useApp } from "@/lib/app-state";
import type { Entitlement } from "@/lib/domain/billing";

/** Spy via the rendered state (this environment's localStorage is inert). */
function StateProbe() {
  const { state } = useApp();
  return (
    <div data-testid="state-probe">
      {JSON.stringify({ entitlement: state.entitlement, trialStartedAt: state.trialStartedAt })}
    </div>
  );
}

function readState(): { entitlement: Entitlement; trialStartedAt: string | null } {
  return JSON.parse(screen.getByTestId("state-probe").textContent ?? "{}");
}

function renderSheet(reason?: string) {
  return render(
    <AppStateProvider>
      <PaywallSheet open onClose={vi.fn()} reason={reason} />
      <StateProbe />
    </AppStateProvider>,
  );
}

function demoCheckout(planId: "monthly" | "yearly") {
  const trialEndsAt = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      simulated: true,
      planId,
      entitlement: { tier: "pro", since: new Date().toISOString().slice(0, 10), plan: planId, expiresAt: trialEndsAt },
      trialEndsAt,
    }),
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, trialEndsAt };
}

describe("PaywallSheet", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    // jsdom has no matchMedia; the ds Sheet asks it whether to render as a dialog.
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });
  afterEach(() => cleanup());

  it("opens with honest copy, both prices and the trial", async () => {
    renderSheet();
    expect(await screen.findByRole("dialog", { name: "TinyTable Pro" })).toBeInTheDocument();
    expect(screen.getByText("$12.99")).toBeInTheDocument();
    expect(screen.getByText("$79.99")).toBeInTheDocument();
    expect(screen.getByText("Save 49%")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /annual/i })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Start 7-day free trial" })).toBeInTheDocument();
    expect(screen.getByText(/then \$79\.99\/yr unless you cancel/i)).toBeInTheDocument();
    expect(screen.getByText(/free keeps what matters.*safety is never paywalled\./i)).toBeInTheDocument();
  });

  it("shows the reason it appeared, verbatim", async () => {
    renderSheet("Saved favorite recipes are part of Pro.");
    expect(await screen.findByText("Saved favorite recipes are part of Pro.")).toBeInTheDocument();
  });

  it("checks out via the API and grants the trial entitlement", async () => {
    const { fetchMock, trialEndsAt } = demoCheckout("yearly");
    renderSheet();
    fireEvent.click(await screen.findByRole("button", { name: "Start 7-day free trial" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/checkout",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ planId: "yearly" }) }),
    );

    expect(await screen.findByText("You're on Pro. The first 7 days are free.")).toBeInTheDocument();
    expect(screen.getByText(/then \$79\.99\/yr unless you cancel/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(readState().entitlement.tier).toBe("pro");
      expect(readState().entitlement.expiresAt).toBe(trialEndsAt);
      expect(readState().trialStartedAt).toBeTruthy();
    });
  });

  it("sends the chosen plan when switching to monthly", async () => {
    const { fetchMock } = demoCheckout("monthly");
    renderSheet();
    fireEvent.click(await screen.findByRole("radio", { name: /monthly/i }));
    expect(screen.getByText(/then \$12\.99\/mo unless you cancel/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start 7-day free trial" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/checkout",
      expect.objectContaining({ body: JSON.stringify({ planId: "monthly" }) }),
    );
    expect(await screen.findByText("You're on Pro. The first 7 days are free.")).toBeInTheDocument();
    expect(screen.getByText(/then \$12\.99\/mo unless you cancel/i)).toBeInTheDocument();
  });

  it("says nothing was charged when checkout fails, and stays free", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "stripe_unavailable" }) }));
    renderSheet();
    fireEvent.click(await screen.findByRole("button", { name: "Start 7-day free trial" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/nothing was charged/i);
    expect(readState().entitlement.tier).toBe("free");
  });
});

describe("PricingTable", () => {
  afterEach(() => cleanup());

  it("keeps safety rows included on Free", () => {
    render(<PricingTable />);
    const row = screen.getByRole("rowheader", { name: "Safety screening on every recipe" }).closest("tr") as HTMLElement;
    expect(row.querySelectorAll(".sr-only")[0]).toHaveTextContent("Included");
    expect(row.querySelectorAll(".sr-only")[1]).toHaveTextContent("Included");
  });
});
