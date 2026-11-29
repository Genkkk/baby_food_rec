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
    // The page-level verdict leads with the danger Callout, then the "yes from" line.
    const alerts = screen.getAllByRole("alert");
    expect(alerts[0]).toHaveTextContent("Not before 12 months");
    expect(alerts[0]).toHaveTextContent("Honey is off the table before 12 months (infant botulism risk).");
    const yes = screen.getByText("Yes, from about 12 months.");
    expect(alerts[0].compareDocumentPosition(yes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 6 and 9 months merge into one "6 to 9" row with the redline verbatim, also danger.
    expect(alerts).toHaveLength(2);
    expect(alerts[1]).toHaveTextContent("Honey is off the table before 12 months (infant botulism risk).");
    expect(screen.getAllByText("FDA").length).toBeGreaterThan(0);
    expect(screen.getAllByText("AAP").length).toBeGreaterThan(0);
    // One "Not yet" row (6 to 9), one "Safe" row (12 to 24).
    expect(screen.getByText("6 to 9")).toBeInTheDocument();
    expect(screen.getByText("12 to 24")).toBeInTheDocument();
    expect(screen.getAllByText("Safe", { exact: true })).toHaveLength(1);
    expect(screen.getAllByText("Not yet", { exact: true })).toHaveLength(1);
  });

  it("shows the grape choking shape rule and the 9-month lift", () => {
    render(<FoodGuide food={foodById("grape")!} />);
    expect(
      screen.getByText(/Always quarter grapes lengthwise/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Grapes starts at 9 months; your baby is 6 months./).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("Not before 9 months");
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
