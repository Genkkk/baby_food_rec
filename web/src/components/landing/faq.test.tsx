import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Landing from "@/app/page";
import { AppStateProvider } from "@/lib/app-state";

/**
 * Landing (TT-18): the hero promise and product preview, the "can my baby
 * eat" lookup answered by the safety engine, safety rules with sources,
 * honest pricing, food-guide links, and the FAQ on the page AND as FAQPage
 * JSON-LD for search engines.
 */

function mount() {
  return render(
    <AppStateProvider>
      <Landing />
    </AppStateProvider>,
  );
}

function jsonLd(): Record<string, unknown> {
  const script = document.querySelector('script[type="application/ld+json"]');
  expect(script).not.toBeNull();
  return JSON.parse(script?.textContent ?? "{}") as Record<string, unknown>;
}

describe("landing (TT-18)", () => {
  afterEach(() => cleanup());

  it("renders the hero without waiting for storage (SEO), with one signup intent", () => {
    mount();
    expect(screen.getByRole("heading", { level: 1, name: /what's on your baby's table today\?/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /preview of the today screen/i })).toBeInTheDocument();

    const signup = screen.getAllByRole("link").filter((a) => a.getAttribute("href") === "/onboarding");
    expect(signup.length).toBeGreaterThanOrEqual(1);
    // One label per intent: every signup link says the same thing.
    for (const a of signup) expect(a).toHaveTextContent("Get started");
    expect(screen.getByRole("link", { name: /can my baby eat/i })).toHaveAttribute("href", "#can-my-baby-eat");
  });

  it("renders the FAQ and the FAQPage JSON-LD", () => {
    mount();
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

  it("answers the lookup with the engine's verbatim safety copy and sources", () => {
    mount();
    const lookup = screen.getByRole("region", { name: /can my baby eat/i });
    // Opens on an answer: honey at 9 months is a hard redline.
    expect(within(lookup).getByText("Not before 12 months")).toBeInTheDocument();
    expect(within(lookup).getByText("Honey is off the table before 12 months (infant botulism risk).")).toBeInTheDocument();
    expect(within(lookup).getByRole("link", { name: /U\.S\. FDA/ })).toBeInTheDocument();
    // Said once, in one danger callout; no restatements, no data-maintainer asides.
    expect(within(lookup).getAllByRole("alert")).toHaveLength(1);
    expect(within(lookup).queryByText(/honey starts at 12 months/i)).not.toBeInTheDocument();
    expect(within(lookup).queryByText(/suited to 12/i)).not.toBeInTheDocument();
    expect(lookup).not.toHaveTextContent(/the engine enforces/i);

    // At 12 months the same engine clears it.
    fireEvent.click(within(lookup).getByRole("radio", { name: "12 months" }));
    expect(within(lookup).getByText("Yes, from 12 months")).toBeInTheDocument();
    expect(within(lookup).queryByText("Honey is off the table before 12 months (infant botulism risk).")).not.toBeInTheDocument();
    expect(lookup).not.toHaveTextContent(/the engine enforces/i);

    // Typing suggests foods; tapping one answers for it and links its guide.
    fireEvent.change(within(lookup).getByLabelText("Can my baby eat"), { target: { value: "strawb" } });
    fireEvent.click(within(lookup).getByRole("button", { name: /ask about strawberr/i }));
    expect(within(lookup).getByRole("heading", { level: 3, name: /strawberr/i })).toBeInTheDocument();
    expect(within(lookup).getByRole("link", { name: /full strawberr.* guide/i })).toHaveAttribute("href", "/foods/strawberry");
  });

  it("lists the safety rules with linked sources", () => {
    mount();
    const safety = screen.getByRole("region", { name: /rules run first/i });
    expect(within(safety).getByText("No honey before 12 months")).toBeInTheDocument();
    expect(within(safety).getByText("High-mercury fish blocked")).toBeInTheDocument();
    for (const src of ["AAP", "NHS", "FDA", "LEAP"]) {
      expect(within(safety).getAllByText(src).length).toBeGreaterThan(0);
    }
  });

  it("states pricing honestly: both prices, the trial, safety never paywalled, no account", () => {
    mount();
    const pricing = screen.getByRole("region", { name: /free to start/i });
    expect(within(pricing).getByText(/\$12\.99/)).toBeInTheDocument();
    expect(within(pricing).getByText(/\$79\.99\/yr/)).toBeInTheDocument();
    expect(within(pricing).getByText(/7-day free trial on every plan/i)).toBeInTheDocument();
    expect(within(pricing).getByText(/safety is never paywalled/i)).toBeInTheDocument();
    expect(within(pricing).getByText(/safety screening on every recipe/i)).toBeInTheDocument();
    expect(within(pricing).getByText(/no account\. your baby's data stays on your phone/i)).toBeInTheDocument();
    expect(within(pricing).getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
  });

  it("links the top food guides into the programmatic pages", () => {
    mount();
    expect(screen.getByText(/food guides for the things parents ask/i)).toBeInTheDocument();
    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href") ?? "")
      .filter((href) => href.startsWith("/foods/"));
    expect(links).toContain("/foods/honey");
    expect(links).toContain("/foods/strawberry");
    expect(links.length).toBeGreaterThanOrEqual(12);
  });
});
