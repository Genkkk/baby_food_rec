import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FoodGuide } from "./food-guide";
import { foodById } from "./_lib";

/**
 * The static food guide body: engine strings verbatim, badges, shape rules,
 * related recipes and the onboarding CTA.
 */

describe("FoodGuide", () => {
  it("shows the honey redline verbatim with FDA/AAP badges and a 12-month lift", () => {
    render(<FoodGuide food={foodById("honey")!} />);
    expect(screen.getByRole("heading", { level: 1, name: /can baby eat honey?/i })).toBeInTheDocument();
    // The redline line appears on every blocked band (6 mo and 9 mo).
    expect(
      screen.getAllByText("Honey is off the table before 12 months (infant botulism risk).").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("FDA").length).toBeGreaterThan(0);
    expect(screen.getAllByText("AAP").length).toBeGreaterThan(0);
    // and the Safe badge on every band from 12 months (12, 18, 24).
    expect(screen.getAllByText("Safe", { exact: true })).toHaveLength(3);
    expect(screen.getAllByText("Not yet", { exact: true })).toHaveLength(2);
  });

  it("shows the grape choking shape rule and the 9-month lift", () => {
    render(<FoodGuide food={foodById("grape")!} />);
    expect(
      screen.getByText(/Always quarter grapes lengthwise/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Grapes starts at 9 months; your baby is 6 months./)).toBeInTheDocument();
  });

  it("links related recipes and the onboarding CTA for a safe food", () => {
    render(<FoodGuide food={foodById("strawberry")!} />);
    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href") ?? "");
    expect(links.filter((h) => h.startsWith("/recipes/")).length).toBeGreaterThan(0);
    expect(links).toContain("/onboarding");
    expect(screen.getByText(/can baby eat strawberries?/i)).toBeInTheDocument();
  });

  it("renders engine lines inside Callouts and offers the personal lookup", () => {
    const { container } = render(<FoodGuide food={foodById("honey")!} />);
    const callouts = [...container.querySelectorAll("li .rounded-panel")].map((n) => n.textContent ?? "");
    expect(callouts.some((t) => t.includes("Honey is off the table before 12 months"))).toBe(true);
    const lookup = screen.getByRole("link", { name: /check it for your baby/i });
    expect(lookup).toHaveAttribute("href", "/explore?q=Honey");
  });

  it("links sibling guides in the same category for internal linking", () => {
    render(<FoodGuide food={foodById("strawberry")!} />);
    const nav = screen.getByRole("navigation", { name: /more fruits guides/i });
    const hrefs = [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.every((h) => h?.startsWith("/foods/") && h !== "/foods/strawberry")).toBe(true);
  });
});
