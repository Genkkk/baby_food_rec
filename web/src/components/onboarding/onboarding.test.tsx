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

const track = vi.fn();
vi.mock("@/lib/track", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/track")>()),
  track: (...args: unknown[]) => track(...args),
}));

/** Local-ISO date N months away (negative = past), robust to month lengths. */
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

/** Spy via the rendered state (this environment's localStorage is inert). */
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

async function heading(name: RegExp) {
  return screen.findByRole("heading", { level: 1, name });
}

/** Pick a birthday through the Month / Day / Year selects. */
function setBirth(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  fireEvent.change(screen.getByLabelText("Birth year"), { target: { value: String(y) } });
  fireEvent.change(screen.getByLabelText("Birth month"), { target: { value: String(m) } });
  fireEvent.change(screen.getByLabelText("Birth day"), { target: { value: String(d) } });
}

function tomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return String(d.getFullYear()) + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

const cont = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }));

describe("OnboardingWizard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => cleanup());

  it("shows 3-step progress, the on-device promise, and rejects a future birthday inline", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    expect(screen.getByRole("progressbar", { name: /setup progress/i })).toHaveAttribute("aria-valuetext", "Step 1 of 3");
    expect(screen.getByText("Everything stays in this browser. Export a copy anytime in Settings.")).toBeInTheDocument();

    // A locale-proof picker: Month / Day / Year, not the OS date input.
    expect(screen.getByRole("group", { name: "Birthday" })).toBeInTheDocument();
    const future = tomorrowIso();
    if (future.slice(0, 4) !== String(new Date().getFullYear())) return; // Dec 31: no future day selectable this year
    setBirth(future);
    expect(await screen.findByText("Birth date can't be in the future")).toBeInTheDocument();

    // Continuing is blocked: still on the first screen.
    cont();
    expect(screen.getByRole("heading", { level: 1, name: /who's at the table\?/i })).toBeInTheDocument();
  });

  it("requires a birthday before moving on", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    cont();
    expect(await screen.findByText(/add a birthday/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: /who's at the table\?/i })).toBeInTheDocument();
  });

  it("takes three screens, makes consent the CTA, and saves the profile with defaults", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);

    const birth = isoMonthsAway(-8);
    fireEvent.change(screen.getByLabelText(/baby's name/i), { target: { value: "Milo" } });
    setBirth(birth);
    cont();

    // Allergies: avoid egg.
    await heading(/any allergies\?/i);
    fireEvent.click(screen.getByRole("button", { name: /^egg, no allergy$/i }));
    expect(screen.getByRole("button", { name: /^egg, avoiding$/i })).toHaveAttribute("aria-pressed", "true");
    cont();

    // Ready: the setup summary and the verbatim consent line above the CTA.
    await heading(/milo's table is ready/i);
    expect(screen.getByText("Egg")).toBeInTheDocument();
    expect(screen.getByText(/parent or legal guardian of this child and consent to TinyTable storing this profile/i)).toBeInTheDocument();
    expect(readState().consentAcceptedAt).toBeFalsy();
    fireEvent.click(screen.getByRole("button", { name: "Set the table" }));

    expect(push).toHaveBeenCalledWith("/today");
    // Anonymous funnel events: started on arrival, completed with the age in months only.
    expect(track).toHaveBeenCalledWith("onboarding_started");
    expect(track).toHaveBeenCalledWith("onboarding_completed", { age_months: 8 });
    await waitFor(() => {
      expect(readState().profile).toEqual({
        name: "Milo",
        birthDate: birth,
        feedingApproach: "mixed",
        dietStyle: "none",
        allergenAvoid: ["egg"],
        dislikedFoodIds: [],
        likedFoodIds: [],
        units: "us",
      });
      expect(readState().consentAcceptedAt).toBeTruthy();
    });
  });

  it("lets allergies be skipped, keeping none", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    setBirth(isoMonthsAway(-10));
    cont();

    await heading(/any allergies\?/i);
    fireEvent.click(screen.getByRole("button", { name: /^egg, no allergy$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Not sure? Skip for now." }));

    await heading(/your table is ready/i);
    fireEvent.click(screen.getByRole("button", { name: "Set the table" }));
    await waitFor(() => {
      expect(readState().profile).toMatchObject({ name: "Little one", allergenAvoid: [], units: "us" });
    });
  });

  it("goes back without losing answers", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    fireEvent.change(screen.getByLabelText(/baby's name/i), { target: { value: "Ada" } });
    setBirth(isoMonthsAway(-9));
    cont();
    await heading(/any allergies\?/i);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await heading(/who's at the table\?/i);
    expect(screen.getByLabelText(/baby's name/i)).toHaveValue("Ada");
  });

  it("routes babies under 4 months to the readiness education screen", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);

    setBirth(isoMonthsAway(-2));
    cont();

    await heading(/not quite at the table yet/i);
    expect(screen.getByText("Sits with support")).toBeInTheDocument();
    expect(screen.getByText("Lost the tongue-push reflex")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^WHO:/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^AAP:/ })).toBeInTheDocument();
    expect(screen.getByText(/parent or legal guardian/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Finish setup" }));
    expect(push).toHaveBeenCalledWith("/today");
    await waitFor(() => expect(readState().consentAcceptedAt).toBeTruthy());
  });
});
