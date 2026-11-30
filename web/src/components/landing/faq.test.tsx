import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Landing from "@/app/page";
import { AppStateProvider } from "@/lib/app-state";

/**
 * Landing (TT-18): the hero promise and product preview, the "can my baby
 * eat" lookup answered by the safety rules, safety rules with sources,
 * "it's free" (no prices, no AI talk), food-guide links, and the FAQ on the page AND as FAQPage
 * JSON-LD for search engines.
 */

const track = vi.fn();
vi.mock("@/lib/track", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/track")>()),
  track: (...args: unknown[]) => track(...args),
}));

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
      "How are recipes picked?",
      "Is it free?",
      "Is TinyTable medical advice?",
      "Where is my baby's data stored?",
    ]) {
      expect(screen.getByText(question)).toBeInTheDocument();
    }

    const ld = jsonLd();
    expect(ld["@type"]).toBe("FAQPage");
    const entities = ld.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(entities).toHaveLength(5);
    expect(entities[0].name).toBe("When can my baby start solids?");
    expect(entities[0].acceptedAnswer.text).toContain("around 6 months");
    const free = entities.find((e) => e.name === "Is it free?");
    expect(free?.acceptedAnswer.text).toMatch(/no account and no ads/);
    const picked = entities.find((e) => e.name === "How are recipes picked?");
    expect(picked?.acceptedAnswer.text).toMatch(/safety rules/i);
    expect(picked?.acceptedAnswer.text).toMatch(/NHS Best Start in Life/);
    expect(picked?.acceptedAnswer.text).toMatch(/random/i);
    expect(entities.map((e) => e.name)).toContain("Where is my baby's data stored?");
  });

  it("answers the lookup with the rules' verbatim safety copy and sources", () => {
    mount();
    const lookup = screen.getByRole("region", { name: /can my baby eat/i });
    // Opens on an answer: honey at 9 months is a hard redline.
    expect(within(lookup).getByText("Not before 2 years")).toBeInTheDocument();
    expect(within(lookup).getByText("No honey before 2 years. Medical guidance sets the minimum at 12 months (infant botulism risk); TinyTable waits until age 2 to be extra careful.")).toBeInTheDocument();
    // One plain source line instead of acronym badges.
    expect(within(lookup).getByText(/^Checked against/)).toHaveTextContent("Checked against AAP and FDA guidance.");
    expect(within(lookup).getByRole("link", { name: /^FDA:/ })).toHaveAttribute("target", "_blank");
    // Said once, in one danger callout; no restatements, no data-maintainer asides.
    expect(within(lookup).getAllByRole("alert")).toHaveLength(1);
    expect(within(lookup).queryByText(/honey starts at 12 months/i)).not.toBeInTheDocument();
    expect(within(lookup).queryByText(/suited to 12/i)).not.toBeInTheDocument();
    expect(lookup).not.toHaveTextContent(/the engine enforces/i);

    // Still blocked at 12 months (TinyTable waits until 2 years).
    fireEvent.click(within(lookup).getByRole("radio", { name: "12 months" }));
    expect(within(lookup).getByText("Not before 2 years")).toBeInTheDocument();
    expect(within(lookup).queryByText("No honey before 2 years. Medical guidance sets the minimum at 12 months (infant botulism risk); TinyTable waits until age 2 to be extra careful.")).toBeInTheDocument();
    expect(lookup).not.toHaveTextContent(/the engine enforces/i);

    // Typing suggests foods; tapping one answers for it and links its guide.
    fireEvent.change(within(lookup).getByLabelText("Can my baby eat"), { target: { value: "strawb" } });
    fireEvent.click(within(lookup).getByRole("button", { name: /ask about strawberr/i }));
    expect(track).toHaveBeenCalledWith("food_lookup", expect.objectContaining({ verdict: "yes" }));
    expect(within(lookup).getByRole("heading", { level: 3, name: /strawberr/i })).toBeInTheDocument();
    expect(within(lookup).getByRole("link", { name: /full strawberr.* guide/i })).toHaveAttribute("href", "/foods/strawberry");
  });

  it("lists the safety rules with one linked source line", () => {
    mount();
    const safety = screen.getByRole("region", { name: /safety rules decide/i });
    expect(within(safety).getByText("No honey before 2 years")).toBeInTheDocument();
    expect(within(safety).getByText("High-mercury fish blocked")).toBeInTheDocument();
    expect(within(safety).getByText(/^Checked against/)).toHaveTextContent("Checked against AAP, FDA and NHS guidance.");
    expect(within(safety).getAllByRole("link")).toHaveLength(3);
  });

  it("says where recipes come from and how they are picked", () => {
    mount();
    const how = screen.getByRole("region", { name: /one loop, every day/i });
    expect(how).toHaveTextContent(/NHS Best Start in Life, First Steps Nutrition Trust, US\s+university extension programs and the AAP/);
    expect(how).toHaveTextContent(/picked at random from what's safe/);
    expect(screen.getByRole("heading", { level: 2, name: "Can my baby eat honey?" })).toBeInTheDocument();
  });

  it("says plainly it is free, with no prices, trials or AI talk", () => {
    mount();
    const free = screen.getByRole("region", { name: /free\. no account\. no ads\./i });
    expect(within(free).getByRole("link", { name: /get started/i })).toHaveAttribute("href", "/onboarding");
    expect(within(free).getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/shuffled fresh each day/i);
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toMatch(/\b(trial|Pro|Pip|AI|agent|engine)\b/);
    expect(screen.queryByRole("link", { name: /pricing/i })).not.toBeInTheDocument();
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
