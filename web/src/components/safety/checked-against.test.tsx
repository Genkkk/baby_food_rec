import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CheckedAgainst, knownSources } from "./checked-against";

describe("CheckedAgainst", () => {
  afterEach(() => cleanup());

  it("sorts sources into one canonical order and drops duplicates and unknowns", () => {
    expect(knownSources(["FDA", "AAP", "FDA", "nope", "WHO", "NHS", "CDC"])).toEqual(["AAP", "CDC", "FDA", "NHS", "WHO"]);
    expect(knownSources(["LEAP", "AAP"])).toEqual(["AAP", "LEAP"]);
  });

  it("reads the same whatever order it is given, each source linked", () => {
    render(<CheckedAgainst sources={["NHS", "FDA", "AAP"]} />);
    expect(screen.getByText(/^Checked against/)).toHaveTextContent("Checked against AAP, FDA and NHS guidance.");
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["AAP", "FDA", "NHS"]);
  });

  it("takes a custom lead-in and renders nothing for no sources", () => {
    const { container, rerender } = render(<CheckedAgainst sources={["WHO", "AAP"]}>Based on</CheckedAgainst>);
    expect(container).toHaveTextContent("Based on AAP and WHO guidance.");
    rerender(<CheckedAgainst sources={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
