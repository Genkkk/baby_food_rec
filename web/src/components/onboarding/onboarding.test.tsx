import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingWizard } from "./onboarding-wizard";
import { AppStateProvider, useApp } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/onboarding",
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

/** Local-ISO date N months away (negative = future), robust to month lengths. */
function isoMonthsAway(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return (
    String(d.getFullYear()).padStart(4, "0") +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/**
 * Spy via the rendered state (this environment's localStorage is inert): a
 * tiny consumer inside the provider mirrors the persisted document.
 */
function StateProbe() {
  const { state } = useApp();
  return (
    <div data-testid="state-probe">
      {JSON.stringify({ profile: state.profile, consentAcceptedAt: state.consentAcceptedAt })}
    </div>
  );
}

function readState(): { profile: BabyProfile | null; consentAcceptedAt: string | null } {
  return JSON.parse(screen.getByTestId("state-probe").textContent ?? "{}");
}

function renderWizard() {
  return render(
    <AppStateProvider>
      <OnboardingWizard />
      <StateProbe />
    </AppStateProvider>,
  );
}

async function waitForStep1() {
  await screen.findByRole("heading", { level: 1, name: /who's at the table\?/i });
}

describe("OnboardingWizard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => cleanup());

  it("rejects a future birthday inline", async () => {
    renderWizard();
    await waitForStep1();

    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: isoMonthsAway(2) } });

    expect(await screen.findByText("Birth date can't be in the future")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("gates finishing on consent and saves the profile in the right shape", async () => {
    renderWizard();
    await waitForStep1();

    const birth = isoMonthsAway(-8);
    fireEvent.change(screen.getByLabelText(/baby's name/i), { target: { value: "Milo" } });
    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: birth } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 2 — defaults are preselected, straight through.
    expect(
      await screen.findByRole("heading", { level: 1, name: /any food rules\?/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 3 — consent gates the finish button.
    expect(await screen.findByRole("heading", { level: 1, name: /units \+ consent/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "I agree" })).toBeDisabled();

    fireEvent.click(screen.getByLabelText(/parent or legal guardian/i));
    expect(screen.getByRole("button", { name: "Set the table" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Set the table" }));

    expect(push).toHaveBeenCalledWith("/today");
    await waitFor(() => {
      expect(readState().profile).toEqual({
        name: "Milo",
        birthDate: birth,
        feedingApproach: "mixed",
        dietStyle: "none",
        allergenAvoid: [],
        dislikedFoodIds: [],
        likedFoodIds: [],
        units: "us",
      });
      expect(readState().consentAcceptedAt).toBeTruthy();
    });
  });

  it("routes babies under 4 months to the readiness education screen", async () => {
    renderWizard();
    await waitForStep1();

    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: isoMonthsAway(-2) } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: /not quite at the table yet/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Sits with support")).toBeInTheDocument();
    expect(screen.getByText("Lost the tongue-push reflex")).toBeInTheDocument();
    expect(screen.getByText("WHO")).toBeInTheDocument();
    expect(screen.getByText("AAP")).toBeInTheDocument();
    // Consent still gates this path's Finish button.
    expect(screen.getByRole("button", { name: "I agree" })).toBeDisabled();
  });
});
