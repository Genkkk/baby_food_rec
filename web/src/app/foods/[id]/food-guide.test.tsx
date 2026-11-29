import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FoodGuide } from "./food-guide";
import { foodById } from "./_lib";

/**
 * The static food guide body: the warning said once (danger only for true
 * hazards, verbatim), one plain source line, shape rules, related recipes
 * and the onboarding CTA.
 */

describe("FoodGuide", () => {
  it("says the honey redline once, verbatim, in a danger Callout, then when it opens up", () => {
    render(<FoodGuide food={foodById("honey")!} />);
    expect(screen.getByRole("heading", { level: 1, name: /can baby eat honey?/i })).toBeInTheDocument();
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("Not before 2 years");
    expect(alerts[0]).toHaveTextContent("No honey before 2 years. Medical guidance sets the minimum at 12 months (infant botulism risk); TinyTable waits until age 2 to be extra careful.");
    expect(screen.getAllByText(/No honey before 2 years/)).toHaveLength(1);
    const yes = screen.getByText("Yes, from 2 years.");
    expect(alerts[0].compareDocumentPosition(yes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // By age: one "Not yet" row (6 to 18, calm info), one "Safe" row (24, sage).
    expect(screen.getByText("6 to 18")).toBeInTheDocument();
    expect(screen.getByText("Not yet", { exact: true }).className).toContain("info");
    expect(screen.getByText("Safe", { exact: true }).className).toContain("ok");
    expect(screen.getByText("Wait until 2 years.")).toBeInTheDocument();
  });

  it("uses one plain source line with links instead of acronym chips, and no engine-speak", () => {
    const { container } = render(<FoodGuide food={foodById("honey")!} />);
    const lines = screen.getAllByText(/checked against/i);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveTextContent(/FDA/);
    expect(screen.getByRole("link", { name: /^FDA:/ })).toHaveAttribute("href", expect.stringContaining("fda.gov"));
    expect(container.textContent).not.toMatch(/engine/i);
  });

  it("keeps a later first food calm: info, not red", () => {
    render(<FoodGuide food={foodById("edamame")!} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Not before 9 months")).toBeInTheDocument();
    expect(screen.queryByText(/your baby is 6 months/)).toBeNull();
  });

  it("shows the grape choking shape rule", () => {
    render(<FoodGuide food={foodById("grape")!} />);
    expect(screen.getByText(/Always quarter grapes lengthwise/i)).toBeInTheDocument();
  });

  it("links related recipes, the personal lookup and the onboarding CTA", () => {
    render(<FoodGuide food={foodById("sweet-potato")!} />);
    const links = screen.getAllByRole("link").map((a) => a.getAttribute("href") ?? "");
    expect(links.filter((h) => h.startsWith("/recipes/")).length).toBeGreaterThan(0);
    expect(links).toContain("/onboarding");
    expect(screen.getByRole("link", { name: /check it for your baby/i })).toHaveAttribute("href", "/explore?q=Sweet%20potato");
  });

  it("links sibling guides in the same category for internal linking", () => {
    render(<FoodGuide food={foodById("strawberry")!} />);
    const nav = screen.getByRole("navigation", { name: /more fruits guides/i });
    const hrefs = [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.every((h) => h?.startsWith("/foods/") && h !== "/foods/strawberry")).toBe(true);
  });
});
