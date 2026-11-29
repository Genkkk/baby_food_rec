import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/share/[token]/route";
import { RECIPES } from "@/data/recipes";
import { isIronRichRecipe } from "@/components/today/meal-facts";
import { POST } from "@/app/api/share/route";
import { localIsoDate } from "@/lib/domain/tracking";
import { nextDay } from "@/lib/domain/tomorrow";
import type { DayPlan } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import {
  MAX_SHARES,
  capRecords,
  createShare,
  getShare,
  isValidToken,
  newToken,
  pruneExpired,
  readShares,
  validateSnapshot,
  writeShares,
} from "@/lib/share-store";
import { track } from "@/lib/track";
import { cleanShareUrl, defaultShareText, ShareButton } from "./share-button";
import { EMERGENCY_COPY, HONEY_LINE, ShareExpired, SharedTable, possessive } from "./shared-table";
import type { ShareCreateResponse, ShareRecord, ShareSnapshot } from "./share-types";

// next/link renders as a plain anchor in tests (no router context here).
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));

// Real recipes from the sourced library, so the test follows the data.
const RB = RECIPES.find((r) => r.mealSlots.includes("breakfast") && r.source?.publisher)!;
const RL = RECIPES.find((r) => r.mealSlots.includes("lunch") && r.id !== RB.id)!;
const RD = RECIPES.find((r) => r.mealSlots.includes("dinner") && r.id !== RB.id && r.id !== RL.id)!;
const R12 = RECIPES.find((r) => r.minAgeMonths >= 12 && r.mealSlots.includes("dinner"))!;

// Dates are relative to the real clock so nothing breaks at midnight.
const today = localIsoDate(new Date());
const tomorrow = nextDay(today);
const NOTE = "Thinned peanut butter only — never straight from a spoon.";
const SNACK_NOTE = "No snack fits at 7 months with a peanut-first day.";

const day = (date: string): DayPlan => ({
  date,
  stageId: 1,
  summary: "Four meals for Milo.",
  meals: {
    breakfast: {
      recipeId: RB.id,
      reason: "An iron-rich first taste of peanut.",
      safetyNotes: [NOTE],
      introducesAllergen: "peanut",
    },
    lunch: { recipeId: RL.id, reason: "", safetyNotes: [], introducesAllergen: null },
    snack: null,
    dinner: { recipeId: RD.id, reason: "", safetyNotes: [], introducesAllergen: null },
  },
  slotNotes: { snack: SNACK_NOTE },
});

const snapshot: ShareSnapshot = {
  title: "Tonight's table",
  babyName: "Milo",
  date: today,
  days: [day(today)],
  profileUnits: "us",
};

const LINK = { url: "/s/AbC12xYz98?host=1", token: "AbC12xYz98", expiresAt: "2026-12-02T12:00:00.000Z" };
const ABSOLUTE = new URL("/s/AbC12xYz98", window.location.origin).href;

const ok = () => new Response(JSON.stringify(LINK), { status: 200 });

function stubFetch(handler: () => Promise<Response> | Response = ok) {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) => handler());
  vi.stubGlobal("fetch", fn);
  return fn;
}

function setNavigator(key: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true });
}

function postedBody(fetchMock: { mock: { calls: unknown[][] } }): ShareSnapshot {
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return JSON.parse(String(init.body)) as ShareSnapshot;
}

/** A 7-day snapshot that is well over the 60 KB cap — on distinct dates, since duplicate days collapse. */
function fatSnapshot(): ShareSnapshot {
  const note = "n".repeat(240);
  let date = today;
  const days: DayPlan[] = [];
  for (let i = 0; i < 7; i++) {
    days.push({
      date,
      stageId: 1,
      summary: note,
      slotNotes: { breakfast: note, lunch: note, snack: note, dinner: note },
      meals: Object.fromEntries(
        ["breakfast", "lunch", "snack", "dinner"].map((s) => [
          s,
          { recipeId: "sweet-potato-puree", reason: note, safetyNotes: Array(8).fill(note), introducesAllergen: null },
        ]),
      ) as DayPlan["meals"],
    });
    date = nextDay(date);
  }
  return { ...snapshot, days };
}

function tmpFile(): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tt-share-")), "shares.json");
}

async function flushMicrotasks() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (navigator as unknown as Record<string, unknown>).share;
  delete (navigator as unknown as Record<string, unknown>).clipboard;
  vi.clearAllMocks();
});

describe("ShareButton", () => {
  it("posts the table and copies the absolute link when there is no share sheet", async () => {
    const fetchMock = stubFetch();
    const writeText = vi.fn(async () => undefined);
    setNavigator("clipboard", { writeText });

    render(<ShareButton title="Tonight's table" days={[day(today)]} babyName="Milo" date={today} profileUnits="metric" />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/share");
    expect(init.method).toBe("POST");
    expect(postedBody(fetchMock)).toEqual({
      title: "Tonight's table",
      babyName: "Milo",
      date: today,
      days: [day(today)],
      profileUnits: "metric",
    });
    // the absolute link, without the host's preview flag
    expect(writeText).toHaveBeenCalledWith(ABSOLUTE);
    expect(track).toHaveBeenCalledWith("share_created", { days: 1 });
  });

  it("hands the link to the system share sheet when the phone has one", async () => {
    stubFetch();
    const share = vi.fn(async () => undefined);
    const writeText = vi.fn(async () => undefined);
    setNavigator("share", share);
    setNavigator("clipboard", { writeText });

    render(<ShareButton title="Tomorrow's table" days={[day(today), day(tomorrow)]} babyName="Milo" date={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share).toHaveBeenCalledWith({
      title: "Tomorrow's table",
      text: defaultShareText("Tomorrow's table", "Milo"),
      url: ABSOLUTE,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith("share_created", { days: 2 });
    // the sheet was the confirmation — the button simply settles
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it("treats a dismissed share sheet as a choice, not a failure", async () => {
    stubFetch();
    setNavigator("share", vi.fn(async () => { throw new DOMException("cancelled", "AbortError"); }));
    const writeText = vi.fn(async () => undefined);
    setNavigator("clipboard", { writeText });

    render(<ShareButton title="Tonight's table" days={[day(today)]} date={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() => expect(track).toHaveBeenCalledWith("share_created", { days: 1 }));
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is busy while the link is being made, then lands on 'Link copied'", async () => {
    let resolve!: (r: Response) => void;
    stubFetch(() => new Promise<Response>((r) => (resolve = r)));
    setNavigator("clipboard", { writeText: vi.fn(async () => undefined) });

    render(<ShareButton title="Tonight's table" days={[day(today)]} date={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    const busy = screen.getByRole("button", { name: "Sharing…" });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute("aria-busy", "true");

    await act(async () => {
      resolve(ok());
      await flushMicrotasks();
    });
    expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });

  it("shows an error with a retry that works", async () => {
    let failing = true;
    const fetchMock = stubFetch(() =>
      failing ? new Response(JSON.stringify({ error: "storage_unavailable" }), { status: 500 }) : ok(),
    );
    setNavigator("clipboard", { writeText: vi.fn(async () => undefined) });

    render(<ShareButton title="Tonight's table" days={[day(today)]} date={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn’t make the link/i);
    expect(track).not.toHaveBeenCalled();

    failing = false;
    fireEvent.click(retry);
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the link itself when there is neither a share sheet nor a clipboard", async () => {
    stubFetch();
    render(<ShareButton title="Tonight's table" days={[day(today)]} date={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    const shown = await screen.findByRole("link", { name: ABSOLUTE });
    expect(shown).toHaveAttribute("href", ABSOLUTE);
    // the bubble can be dismissed, and the button is still there to retry
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("link", { name: ABSOLUTE })).toBeNull();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it("accepts the older variant names from existing call sites", () => {
    render(<ShareButton title="Tonight's table" days={[day(today)]} date={today} variant="ghost" label="Share today's table" />);
    expect(screen.getByRole("button", { name: "Share today's table" })).toBeEnabled();
  });

  it("returns to 'Share' two seconds after copying", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      stubFetch();
      setNavigator("clipboard", { writeText: vi.fn(async () => undefined) });
      render(<ShareButton title="Tonight's table" days={[day(today)]} date={today} />);

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Share" }));
        await flushMicrotasks();
      });
      expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("cleanShareUrl / defaultShareText", () => {
  it("makes the link absolute and drops the host preview flag", () => {
    expect(cleanShareUrl("/s/abc123?host=1", "https://tiny.example")).toBe("https://tiny.example/s/abc123");
    expect(cleanShareUrl("https://other.example/s/abc123", "https://tiny.example")).toBe("https://other.example/s/abc123");
  });

  it("writes Pip's one-line share text", () => {
    expect(defaultShareText("Tonight's table", "Milo")).toBe("Tonight's table for Milo, planned with TinyTable.");
    expect(defaultShareText("Tonight's table")).toBe("Tonight's table for the baby, planned with TinyTable.");
  });
});

describe("share store", () => {
  it("prunes expired entries and keeps live ones", () => {
    const now = new Date("2026-11-25T12:00:00Z");
    const live = { token: "live0000001", expiresAt: new Date(now.getTime() + 1000).toISOString() };
    const dead = { token: "dead0000001", expiresAt: now.toISOString() };
    const broken = { token: "broken00001", expiresAt: "nope" };
    expect(pruneExpired([live, dead, broken], now)).toEqual([live]);
  });

  it("keeps the newest records when over the cap", () => {
    const recs = Array.from({ length: 6 }, (_, i) => ({
      token: "t" + i,
      createdAt: new Date(Date.UTC(2026, 10, 25, 0, i)).toISOString(),
      expiresAt: "2026-12-02T00:00:00.000Z",
    }));
    const kept = capRecords(recs.reverse(), 3).map((r) => r.token);
    expect(kept).toEqual(["t5", "t4", "t3"]);
    expect(capRecords(recs, MAX_SHARES)).toHaveLength(6);
  });

  it("creates a 10-char token that reads back for 7 days, then is gone", () => {
    const file = tmpFile();
    const now = new Date("2026-11-25T12:00:00Z");
    const rec = createShare(snapshot, { file, now });

    expect(rec.token).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(isValidToken(rec.token)).toBe(true);
    expect(newToken()).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(rec.expiresAt).toBe("2026-12-02T12:00:00.000Z");
    expect(getShare(rec.token, { file, now })).toMatchObject({ token: rec.token, snapshot });
    expect(getShare(rec.token, { file, now: new Date("2026-12-02T12:00:01Z") })).toBeNull();
    expect(getShare("../etc/passwd", { file, now })).toBeNull();
    expect(getShare("short", { file, now })).toBeNull();
    expect(readShares(file)).toHaveLength(1);
  });

  it("prunes expired links and caps the file at 500 on every write", () => {
    const file = tmpFile();
    const now = new Date("2026-11-25T12:00:00Z");
    const mk = (i: number, createdAt: Date, expiresAt: Date): ShareRecord => ({
      token: "t".padEnd(9, "0") + i,
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      snapshot,
    });
    const expired = [mk(1, new Date("2026-11-01T00:00:00Z"), new Date("2026-11-08T00:00:00Z"))];
    const live = Array.from({ length: MAX_SHARES }, (_, i) =>
      mk(i + 2, new Date(Date.UTC(2026, 10, 25, 0, i)), new Date("2026-12-02T00:00:00Z")),
    );
    writeShares([...expired, ...live], file);

    const rec = createShare(snapshot, { file, now });
    const stored = readShares(file);
    expect(stored).toHaveLength(MAX_SHARES);
    expect(stored.some((r) => r.token === expired[0].token)).toBe(false); // pruned
    expect(stored.some((r) => r.token === live[0].token)).toBe(false); // oldest live evicted
    expect(stored.some((r) => r.token === live[live.length - 1].token)).toBe(true);
    expect(getShare(rec.token, { file, now })).not.toBeNull();
  });

  it("rejects bad shapes and oversize snapshots", () => {
    expect(validateSnapshot(null)).toMatchObject({ ok: false, error: "invalid_body" });
    expect(validateSnapshot({ ...snapshot, title: "   " })).toMatchObject({ ok: false, error: "title_required" });
    expect(validateSnapshot({ ...snapshot, date: "2026-13-40" })).toMatchObject({ ok: false, error: "date_invalid" });
    expect(validateSnapshot({ ...snapshot, days: [] })).toMatchObject({ ok: false, error: "days_required" });
    expect(validateSnapshot({ ...snapshot, days: Array(8).fill(day(today)) })).toMatchObject({ ok: false, error: "too_many_days" });
    expect(validateSnapshot({ ...snapshot, days: [{ nope: true }] })).toMatchObject({ ok: false, error: "day_invalid" });

    const tooBig = validateSnapshot(fatSnapshot());
    expect(tooBig).toMatchObject({ ok: false, error: "too_large" });
  });

  it("cleans what it accepts: trims, drops unknown slots and keys, collapses duplicate days", () => {
    const messy = {
      title: "  Tonight's table  ",
      babyName: " Milo ",
      date: today,
      days: [
        {
          ...day(today),
          extra: "drop me",
          meals: {
            ...day(today).meals,
            brunch: { recipeId: "sweet-potato-puree", reason: "", safetyNotes: [], introducesAllergen: null },
            lunch: { recipeId: "BAD ID!", reason: 5, safetyNotes: "nope", introducesAllergen: "latex" },
          },
        },
        day(today),
      ],
      profileUnits: "metric",
    };
    const result = validateSnapshot(messy);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot.title).toBe("Tonight's table");
    expect(result.snapshot.babyName).toBe("Milo");
    expect(result.snapshot.profileUnits).toBe("metric");
    expect(result.snapshot.days).toHaveLength(1);
    expect(result.snapshot.days[0]).not.toHaveProperty("extra");
    expect(result.snapshot.days[0].meals).not.toHaveProperty("brunch");
    expect(result.snapshot.days[0].meals.lunch).toBeUndefined(); // invalid pick → empty slot
    expect(result.snapshot.days[0].meals.breakfast).toEqual(day(today).meals.breakfast);
    expect(validateSnapshot({ ...snapshot, profileUnits: "cups" })).toMatchObject({ ok: true, snapshot: { profileUnits: "us" } });
  });
});

describe("share API routes", () => {
  let dir: string;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "tt-share-api-"));
    process.env.TINYTABLE_SHARES_FILE = path.join(dir, "shares.json");
  });
  afterAll(() => {
    delete process.env.TINYTABLE_SHARES_FILE;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const post = (body: unknown) =>
    POST(
      new Request("http://localhost/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  const get = (token: string) =>
    GET(new Request("http://localhost/api/share/" + token), { params: Promise.resolve({ token }) });

  it("POST returns the host preview link; GET reads the snapshot back; unknown tokens are 404", async () => {
    const res = await post(snapshot);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const created = (await res.json()) as ShareCreateResponse;
    expect(created.token).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(created.url).toBe("/s/" + created.token + "?host=1");
    expect(created.expiresAt).toBe(new Date(Date.parse(created.expiresAt) + 0).toISOString());

    const read = await get(created.token);
    expect(read.status).toBe(200);
    expect(await read.json()).toMatchObject({ snapshot, expiresAt: created.expiresAt });

    const missing = await get("zzzzzzzzzz");
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: "not_found" });
  });

  it("POST refuses invalid bodies (400), non-JSON (400) and oversize tables (413)", async () => {
    const bad = await post({ title: "x", date: "nope", days: [] });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "date_invalid" });

    const torn = await post("{not json");
    expect(torn.status).toBe(400);
    expect(await torn.json()).toMatchObject({ error: "invalid_json" });

    const tooBig = await post(fatSnapshot());
    expect(tooBig.status).toBe(413);
    expect(await tooBig.json()).toMatchObject({ error: "too_large" });
  });
});

describe("SharedTable", () => {
  const expiresAt = "2026-12-02T12:00:00.000Z";

  it("shows the table: header, each meal with time and art, first-taste sticker, verbatim safety notes and how-to links", () => {
    render(<SharedTable snapshot={snapshot} expiresAt={expiresAt} createdAt="2026-11-25T12:00:00.000Z" today={today} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Milo’s table");
    expect(screen.getByText("Tonight's table")).toBeInTheDocument();
    expect(screen.getByText("3 meals · read-only", { exact: false })).toBeInTheDocument();

    // breakfast: name, window, reason, sticker, safety note verbatim
    const name = RB.name;
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", "/cook/" + RB.id + "?slot=breakfast&date=" + today);
    expect(screen.getByText("Breakfast")).toBeInTheDocument();
    expect(screen.getByText("7am–10am")).toBeInTheDocument();
    expect(screen.getByText("An iron-rich first taste of peanut.")).toBeInTheDocument();
    expect(screen.getByText("First peanut taste")).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    if (isIronRichRecipe(RB)) expect(screen.getAllByText("Iron-rich").length).toBeGreaterThan(0);
    // each recipe names its source, linked
    expect(screen.getAllByRole("link", { name: RB.source.publisher })[0]).toHaveAttribute("href", RB.source.url);
    const how = screen.getAllByRole("link", { name: "How to make" });
    expect(how).toHaveLength(3); // breakfast, lunch, dinner — the empty snack has none
    expect(how[0]).toHaveAttribute("href", "/cook/" + RB.id + "?slot=breakfast&date=" + today);
    expect(how[1]).toHaveAttribute("href", "/cook/" + encodeURIComponent(RL.id) + "?slot=lunch&date=" + today);
    // the art link is labelled for screen readers; the peach button reads "How to make" (as on MealCard)
    expect(screen.getAllByRole("link", { name: "How to make " + name })).toHaveLength(1);

    // lunch + dinner present, snack explicitly empty with Pip's reason verbatim
    expect(screen.getByRole("link", { name: RL.name })).toBeInTheDocument();
    expect(screen.getByText(SNACK_NOTE)).toBeInTheDocument();

    // the caregiver card: honey redline with its badges, the emergency copy
    expect(screen.getByText(HONEY_LINE)).toBeInTheDocument();
    // source acronyms collapse to one plain, linked line for the page
    expect(screen.getByText(/Checked against/)).toHaveTextContent("Checked against AAP and FDA guidance.");
    expect(screen.getByRole("link", { name: "FDA" })).toHaveAttribute("href", expect.stringContaining("fda.gov"));
    expect(screen.getByText(EMERGENCY_COPY)).toBeInTheDocument();
    expect(screen.getByText(/First peanut taste at breakfast\. Serve it early in the day/)).toBeInTheDocument();

    // public frame: light logo header, read-only, printable, no app chrome
    expect(screen.getByRole("link", { name: "TinyTable home" })).toHaveAttribute("href", "/");
    expect(screen.getByText("Read-only")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Print" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).toBeNull();

    // footer
    expect(screen.getByText(/Shared from TinyTable · read-only · expires/)).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/)).toBeInTheDocument();
    expect(screen.queryByText(/Preview/)).toBeNull();

    expect(track).toHaveBeenCalledWith("share_viewed", { days: 1, host: false });
  });

  it("labels today and tomorrow, skips the honey line past two years, and flags the host's preview", () => {
    const older: DayPlan = {
      date: tomorrow,
      stageId: 4,
      summary: "",
      meals: { dinner: { recipeId: R12.id, reason: "", safetyNotes: [], introducesAllergen: null } },
    };
    render(
      <SharedTable
        snapshot={{ ...snapshot, babyName: undefined, days: [day(today), older] }}
        expiresAt={expiresAt}
        today={today}
        host
      />,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tonight's table");
    expect(screen.getByRole("heading", { name: "Today · " + formatDateShort(today) })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tomorrow · " + formatDateShort(tomorrow) })).toBeInTheDocument();
    expect(screen.getByText("· 4 meals · read-only", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/This is what your partner will see/)).toBeInTheDocument();
    expect(screen.getByText(/Every meal here was screened for age/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: R12.name })).toBeInTheDocument();
    expect(screen.getAllByText("Dinner")).toHaveLength(2); // today's and tomorrow's
    expect(screen.queryByText("Breakfast")).toBeInTheDocument(); // still on today
    expect(screen.queryByText(HONEY_LINE)).toBeNull();
    expect(track).toHaveBeenCalledWith("share_viewed", { days: 2, host: true });
  });

  it("has a kind expired state", () => {
    render(<ShareExpired />);
    expect(screen.getByText("This table link has closed")).toBeInTheDocument();
    expect(screen.getByText(/Ask the parent to share again/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "TinyTable home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "What is TinyTable?" })).toHaveAttribute("href", "/");
  });

  it("forms possessives", () => {
    expect(possessive("Milo")).toBe("Milo’s");
    expect(possessive("James")).toBe("James’");
  });
});
