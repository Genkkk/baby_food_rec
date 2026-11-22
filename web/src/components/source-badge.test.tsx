import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SourceBadge, SourceLine } from "./source-badge";

describe("SourceBadge (trust wedge)", () => {
  it("renders the source key with an accessible tooltip title", () => {
    render(<SourceBadge source="LEAP" />);
    const el = screen.getByText("LEAP");
    expect(el).toBeInTheDocument();
    expect(el.getAttribute("title")).toMatch(/LEAP trial/i);
  });

  it("SourceLine renders children plus inline badges", () => {
    render(
      <SourceLine sources={["FDA", "NHS"]}>
        Hard rules from published guidance.
      </SourceLine>,
    );
    expect(screen.getByText(/Hard rules from published guidance/i)).toBeInTheDocument();
    expect(screen.getByText("FDA")).toBeInTheDocument();
    expect(screen.getByText("NHS")).toBeInTheDocument();
  });
});
