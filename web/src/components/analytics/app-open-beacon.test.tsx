import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const trackMock = vi.fn();
let pathname = "/today";

vi.mock("@/lib/track", () => ({ track: (...a: unknown[]) => trackMock(...a), flush: vi.fn(), setTrackDeviceId: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { AppOpenBeacon, SEEN_KEY, SESSION_KEY, routeForAnalytics } from "./app-open-beacon";

beforeEach(() => {
  trackMock.mockReset();
  window.sessionStorage.clear();
  window.localStorage.clear();
  pathname = "/today";
});

describe("AppOpenBeacon", () => {
  it("sends app_open once per browser session", () => {
    const a = render(<AppOpenBeacon />);
    a.unmount();
    render(<AppOpenBeacon />);
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("app_open", { route: "/today", standalone: false, returning: false });
    expect(window.sessionStorage.getItem(SESSION_KEY)).toBe("1");
  });

  it("marks a later session from the same browser as returning", () => {
    window.localStorage.setItem(SEEN_KEY, "2026-11-01");
    pathname = "/s/AbCdEf123";
    render(<AppOpenBeacon />);
    expect(trackMock).toHaveBeenCalledWith("app_open", { route: "/s/[token]", standalone: false, returning: true });
  });

  it("does not count the owner dashboard", () => {
    pathname = "/admin";
    render(<AppOpenBeacon />);
    expect(trackMock).not.toHaveBeenCalled();
  });

  it("keeps routes short and token-free", () => {
    expect(routeForAnalytics(null)).toBe("/");
    expect(routeForAnalytics("/recipes/oat-porridge/cook")).toBe("/recipes/oat-porridge");
  });
});
