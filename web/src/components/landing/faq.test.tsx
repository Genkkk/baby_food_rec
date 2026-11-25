import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";
import { AppStateProvider } from "@/lib/app-state";

/**
 * Landing FAQ (TT-18): the three questions must be visible on the page AND
 * shipped as FAQPage JSON-LD in the served markup for search engines.
 */

function mount() {
  return render(
    <AppStateProvider>
      <LandingPage />
    </AppStateProvider>,
  );
}

function jsonLd(): Record<string, unknown> {
  const script = document.querySelector('script[type="application/ld+json"]');
  expect(script).not.toBeNull();
  return JSON.parse(script?.textContent ?? "{}") as Record<string, unknown>;
}

describe("landing FAQ (TT-18)", () => {
  it("renders the FAQ cards and the FAQPage JSON-LD", async () => {
    mount();
    // hydration flips in an effect — wait for the hero to appear
    expect(await screen.findByText(/what's on your baby's table today?/i)).toBeInTheDocument();

    for (const question of [
      "When can my baby start solids?",
      "Is TinyTable medical advice?",
      "Where is my baby's data stored?",
    ]) {
      expect(screen.getByText(question)).toBeInTheDocument();
    }

    const ld = jsonLd();
    expect(ld["@type"]).toBe("FAQPage");
    const entities = ld.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(entities).toHaveLength(3);
    expect(entities[0].name).toBe("When can my baby start solids?");
    expect(entities[0].acceptedAnswer.text).toContain("around 6 months");
    expect(entities[2].name).toBe("Where is my baby's data stored?");
  });

  it("carries the price line and the no-account trust row", async () => {
    mount();
    expect(await screen.findByText(/\$12\.99\/mo · \$79\.99\/yr · 7-day free trial · no card for the trial/)).toBeInTheDocument();
    expect(screen.getByText(/free forever: the daily plan/i)).toBeInTheDocument();
    expect(screen.getByText(/no account — everything stays on your phone/i)).toBeInTheDocument();
    const trust = screen.getByText(/no account — everything stays on your phone/i).closest("div");
    for (const badge of ["AAP", "NHS", "FDA", "WHO", "CDC"]) {
      expect(within(trust as HTMLElement).getByText(badge)).toBeInTheDocument();
    }
  });

  it("links the top food guides into the programmatic pages", async () => {
    mount();
    expect(await screen.findByText(/food guides for the things parents ask/i)).toBeInTheDocument();
    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href") ?? "")
      .filter((href) => href.startsWith("/foods/"));
    expect(links).toContain("/foods/honey");
    expect(links).toContain("/foods/strawberry");
    expect(links.length).toBeGreaterThanOrEqual(12);
  });
});
