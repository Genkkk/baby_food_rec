import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaywallSheet } from "./pricing-sheet";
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

describe("PaywallSheet", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  afterEach(() => cleanup());

  it("opens with honest copy and both prices", async () => {
    renderSheet();
    expect(await screen.findByText("TinyTable Pro")).toBeInTheDocument();
    expect(screen.getByText(/\$12\.99/)).toBeInTheDocument();
    expect(screen.getByText(/\$79\.99/)).toBeInTheDocument();
    expect(screen.getByText("Save 49%")).toBeInTheDocument();
    expect(screen.getByText(/7-day free trial/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start free trial \(demo — no card charged\)/i })).toBeInTheDocument();
    expect(screen.getByText(/safety is never paywalled/i)).toBeInTheDocument();
  });

  it("checks out via the mock API and grants the trial entitlement", async () => {
    // New honest shape: the entitlement *is* the 7-day trial; renewsAt names
    // where the paid period would land.
    const trialEndsAt = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const renewsAt = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        simulated: true,
        planId: "yearly",
        entitlement: { tier: "pro", since: new Date().toISOString().slice(0, 10), plan: "yearly", expiresAt: trialEndsAt },
        trialEndsAt,
        renewsAt,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    renderSheet();
    fireEvent.click(await screen.findByRole("button", { name: /start free trial/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/checkout",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ planId: "yearly" }) }),
    );

    // Success state + the entitlement landed in app state.
    expect(await screen.findByText("Welcome to Pro! First 7 days are free.")).toBeInTheDocument();
    expect(screen.getByText(/then \$79\.99\/yr unless cancelled/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(readState().entitlement.tier).toBe("pro");
      expect(readState().entitlement.expiresAt).toBe(trialEndsAt);
      expect(readState().trialStartedAt).toBeTruthy();
    });
  });
});
