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

const cont = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }));

describe("OnboardingWizard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => cleanup());

  it("shows progress and rejects a future birthday inline", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    expect(screen.getByRole("progressbar", { name: /setup progress/i })).toHaveAttribute("aria-valuetext", "Question 1 of 7");

    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: isoMonthsAway(2) } });
    expect(await screen.findByText("Birth date can't be in the future")).toBeInTheDocument();

    // Continuing is blocked: still on the first question.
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

  it("asks one question per screen, gates finishing on consent, and saves the profile", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);

    const birth = isoMonthsAway(-8);
    fireEvent.change(screen.getByLabelText(/baby's name/i), { target: { value: "Milo" } });
    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: birth } });
    cont();

    // Feeding approach: pick finger foods.
    await heading(/how will milo eat\?/i);
    fireEvent.click(screen.getByRole("radio", { name: /finger foods/i }));
    cont();

    // Allergies: avoid egg.
    await heading(/any allergies to avoid\?/i);
    fireEvent.click(screen.getByRole("button", { name: /^egg, no allergy$/i }));
    expect(screen.getByRole("button", { name: /^egg, avoiding$/i })).toHaveAttribute("aria-pressed", "true");
    cont();

    // Diet style: vegetarian.
    await heading(/does your family follow a diet\?/i);
    fireEvent.click(screen.getByRole("radio", { name: /vegetarian/i }));
    cont();

    // Dislikes: peas.
    await heading(/anything milo pushes away\?/i);
    fireEvent.click(screen.getByRole("button", { name: /peas/i }));
    cont();

    // Units: metric.
    await heading(/how do you measure\?/i);
    fireEvent.click(screen.getByRole("radio", { name: /metric/i }));
    cont();

    // Consent gates the finish button.
    await heading(/one last thing/i);
    const finish = screen.getByRole("button", { name: "Set the table" });
    expect(finish).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/parent or legal guardian/i));
    expect(finish).toBeEnabled();
    fireEvent.click(finish);

    expect(push).toHaveBeenCalledWith("/today");
    await waitFor(() => {
      expect(readState().profile).toEqual({
        name: "Milo",
        birthDate: birth,
        feedingApproach: "blw",
        dietStyle: "vegetarian",
        allergenAvoid: ["egg"],
        dislikedFoodIds: ["peas"],
        likedFoodIds: [],
        units: "metric",
      });
      expect(readState().consentAcceptedAt).toBeTruthy();
    });
  });

  it("lets every food rule be skipped, keeping safe defaults", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: isoMonthsAway(-10) } });
    cont();

    await heading(/how will your baby eat\?/i);
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("button", { name: "Skip" }));

    await heading(/one last thing/i);
    // Consent cannot be skipped.
    expect(screen.queryByRole("button", { name: "Skip" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/parent or legal guardian/i));
    fireEvent.click(screen.getByRole("button", { name: "Set the table" }));

    expect(push).toHaveBeenCalledWith("/today");
    await waitFor(() => {
      expect(readState().profile).toMatchObject({
        name: "Little one",
        feedingApproach: "mixed",
        dietStyle: "none",
        allergenAvoid: [],
        dislikedFoodIds: [],
        units: "us",
      });
    });
  });

  it("goes back without losing answers", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);
    fireEvent.change(screen.getByLabelText(/baby's name/i), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: isoMonthsAway(-9) } });
    cont();
    await heading(/how will ada eat\?/i);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await heading(/who's at the table\?/i);
    expect(screen.getByLabelText(/baby's name/i)).toHaveValue("Ada");
  });

  it("routes babies under 4 months to the readiness education screen", async () => {
    renderWizard();
    await heading(/who's at the table\?/i);

    fireEvent.change(screen.getByLabelText(/birthday/i), { target: { value: isoMonthsAway(-2) } });
    cont();

    await heading(/not quite at the table yet/i);
    expect(screen.getByText("Sits with support")).toBeInTheDocument();
    expect(screen.getByText("Lost the tongue-push reflex")).toBeInTheDocument();
    expect(screen.getByText("WHO")).toBeInTheDocument();
    expect(screen.getByText("AAP")).toBeInTheDocument();
    // Consent still gates this path's finish button.
    const finish = screen.getByRole("button", { name: "Finish setup" });
    expect(finish).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/parent or legal guardian/i));
    fireEvent.click(finish);
    expect(push).toHaveBeenCalledWith("/today");
  });
});
