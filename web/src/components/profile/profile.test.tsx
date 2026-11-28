import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ds";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { FREE_ENTITLEMENT } from "@/lib/domain/billing";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { BackupCard } from "./backup-card";
import { ChildrenSwitcher } from "./children-switcher";
import { LearnedFoodsCard } from "./learned-foods";
import { PediatricianCard } from "./pediatrician-card";
import { PrivacyCard } from "./privacy-card";
import { ProCard } from "./pro-card";
import { FoodRulesGroup } from "./quick-editors";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("@/lib/track", () => ({ setTrackDeviceId: vi.fn(), track: vi.fn(), flush: vi.fn() }));
vi.mock("@/lib/backup", () => ({
  encryptBackup: vi.fn(async () => new Uint8Array([1, 2, 3])),
  decryptBackup: vi.fn(async () => {
    throw new Error("That passphrase doesn't open this backup.");
  }),
  parseBackupState: vi.fn(),
}));

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());
const inAMonth = localIsoDate(new Date(Date.now() + 30 * 86_400_000));

function doc(over: Record<string, unknown> = {}, profile: Record<string, unknown> = {}) {
  return {
    version: 2,
    deviceId: "device-123",
    profile: {
      name: "Milo",
      birthDate: "2026-02-24",
      feedingApproach: "mixed",
      dietStyle: "none",
      allergenAvoid: [],
      dislikedFoodIds: [],
      likedFoodIds: [],
      units: "us",
      ...profile,
    },
    onboardedAt: today,
    consentAcceptedAt: today,
    plan: null,
    history: [],
    logs: [],
    exposures: [],
    savedRecipeIds: [],
    pantryFoodIds: [],
    entitlement: FREE_ENTITLEMENT,
    usage: null,
    trialStartedAt: null,
    rejected: null,
    praise: { dismissedOn: null, earned: [] },
    tomorrowPlan: null,
    shopping: null,
    mode: null,
    daycare: null,
    allergenOrder: null,
    lapse: null,
    childId: "t",
    ...over,
  };
}

function seed(over: Record<string, unknown> = {}, profile: Record<string, unknown> = {}) {
  window.localStorage.setItem(KEY, JSON.stringify(doc(over, profile)));
}

function Probe() {
  const { state, children } = useApp();
  return (
    <div
      data-testid="probe"
      data-profile={JSON.stringify(state.profile)}
      data-tier={state.entitlement.tier}
      data-children={children.map((c) => c.name).join(",")}
    />
  );
}
const probe = () => screen.getByTestId("probe");
const profileOf = () => JSON.parse(probe().getAttribute("data-profile") ?? "null");

function renderWithApp(ui: ReactNode) {
  return render(
    <AppStateProvider>
      <ToastProvider>
        {ui}
        <Probe />
      </ToastProvider>
    </AppStateProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom has no matchMedia; the ds Sheet asks it whether to render as a dialog.
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("Your baby group", () => {
  it("shows the baby with progress, and saves a new name from the edit sheet", async () => {
    seed({ exposures: [{ group: "egg", status: "cleared", firstTriedDate: today }] });
    renderWithApp(<ChildrenSwitcher />);
    expect(await screen.findByRole("heading", { name: "Your baby" })).toBeInTheDocument();
    expect(screen.getByText("0 meals logged, 1 of 9 allergens cleared")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit Milo's profile" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit profile" });
    const nameInput = within(dialog).getByDisplayValue("Milo");
    fireEvent.change(nameInput, { target: { value: "Theo" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(profileOf().name).toBe("Theo"));
    expect(profileOf().birthDate).toBe("2026-02-24");
  });
});

describe("FoodRulesGroup", () => {
  it("lists the current rules and opens the matching editor sheet", async () => {
    seed({}, { allergenAvoid: ["peanut"], units: "metric" });
    renderWithApp(<FoodRulesGroup />);
    const approach = await screen.findByRole("button", { name: /Feeding approach/ });
    expect(approach).toHaveTextContent("A bit of both");
    expect(screen.getByRole("button", { name: /Known allergies/ })).toHaveTextContent("Peanut");
    expect(screen.getByRole("button", { name: /Units/ })).toHaveTextContent("Metric");

    fireEvent.click(screen.getByRole("button", { name: /Known allergies/ }));
    const dialog = await screen.findByRole("dialog", { name: "Known allergies" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Known allergies" })).toBeNull());
  });
});

describe("LearnedFoodsCard", () => {
  it("removes a learned food at once and puts it back with Undo", async () => {
    seed({}, { likedFoodIds: ["banana"], dislikedFoodIds: ["broccoli"] });
    renderWithApp(<LearnedFoodsCard />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove Banana" }));
    await waitFor(() => expect(profileOf().likedFoodIds).toEqual([]));
    expect(track).toHaveBeenCalledWith("learned_removed", { kind: "like" });
    expect(screen.getByText("Nothing yet. Log a few meals and Pip will notice.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(profileOf().likedFoodIds).toEqual(["banana"]));
    expect(profileOf().dislikedFoodIds).toEqual(["broccoli"]);
  });
});

describe("ChildrenSwitcher", () => {
  function seedSiblings() {
    const milo = doc();
    const ava = doc({ childId: "s" }, { name: "Ava", birthDate: "2025-12-01" });
    seed();
    window.localStorage.setItem("tinytable.children", JSON.stringify({ activeId: "t", docs: { t: milo, s: ava } }));
  }

  it("marks the current baby, switches to a sibling and goes to Today", async () => {
    seedSiblings();
    renderWithApp(<ChildrenSwitcher />);
    expect(await screen.findByRole("heading", { name: "Your babies" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ava" }));
    const sheet = await screen.findByRole("dialog", { name: "Ava" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Switch to Ava" }));
    await waitFor(() => expect(profileOf().name).toBe("Ava"));
    expect(track).toHaveBeenCalledWith("child_switched", { children: 2 });
    expect(push).toHaveBeenCalledWith("/today");
  });

  it("removes a sibling only after the confirm sheet", async () => {
    seedSiblings();
    renderWithApp(<ChildrenSwitcher />);
    fireEvent.click(await screen.findByRole("button", { name: "Ava" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Ava" })).getByRole("button", { name: "Remove Ava" }));
    const dialog = await screen.findByRole("dialog", { name: "Remove Ava?" });
    expect(probe().getAttribute("data-children")).toContain("Ava");
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Ava" })).toBeNull());
    expect(probe().getAttribute("data-children")).not.toContain("Ava");
    expect(Object.keys(JSON.parse(window.localStorage.getItem("tinytable.children") ?? "{}").docs)).toEqual(["t"]);
    expect(track).toHaveBeenCalledWith("child_removed", { children: 2 });
  });

  it("starts a new baby through onboarding after confirming", async () => {
    seed();
    renderWithApp(<ChildrenSwitcher />);
    fireEvent.click(await screen.findByRole("button", { name: "Add a baby" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a baby?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Set up a new baby" }));
    expect(track).toHaveBeenCalledWith("child_added");
    expect(push).toHaveBeenCalledWith("/onboarding");
  });
});

describe("ProCard", () => {
  it("offers Pro to free users and restores a purchase found for this device", async () => {
    seed();
    const fetchMock = vi.fn(async () => ({
      json: async () => ({ entitlement: { tier: "pro", since: today, plan: "yearly", expiresAt: inAMonth } }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    renderWithApp(<ProCard />);
    expect(await screen.findByRole("link", { name: "See what Pro adds" })).toHaveAttribute("href", "/pricing");
    fireEvent.click(screen.getByRole("button", { name: /Restore purchases/ }));
    expect((await screen.findAllByText("Purchases restored. Pro is back on.")).length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledWith("/api/entitlement?deviceId=device-123");
    expect(probe().getAttribute("data-tier")).toBe("pro");
    expect(track).toHaveBeenCalledWith("purchases_restore");
  });

  it("says so when no purchase is found, and when the store is unreachable", async () => {
    seed();
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({ entitlement: null }) })));
    renderWithApp(<ProCard />);
    fireEvent.click(await screen.findByRole("button", { name: /Restore purchases/ }));
    expect((await screen.findAllByText("No purchases found for this device yet.")).length).toBeGreaterThan(0);

    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    fireEvent.click(screen.getByRole("button", { name: /Restore purchases/ }));
    expect((await screen.findAllByText("Couldn't reach the store just now. Try again in a moment.")).length).toBeGreaterThan(0);
  });

  it("lets a Pro user downgrade behind a confirmation", async () => {
    seed({ entitlement: { tier: "pro", since: today, plan: "yearly", expiresAt: inAMonth } });
    renderWithApp(<ProCard />);
    fireEvent.click(await screen.findByRole("button", { name: "Downgrade to free" }));
    const dialog = await screen.findByRole("dialog", { name: "Downgrade to free?" });
    expect(probe().getAttribute("data-tier")).toBe("pro");
    fireEvent.click(within(dialog).getByRole("button", { name: "Downgrade" }));
    await waitFor(() => expect(probe().getAttribute("data-tier")).toBe("free"));
  });
});

describe("PediatricianCard", () => {
  it("prints the summary and shows the allergen order in use", async () => {
    seed({ allergenOrder: ["peanut", "egg"] });
    const print = vi.fn();
    vi.stubGlobal("print", print);
    renderWithApp(<PediatricianCard />);
    const order = await screen.findByRole("link", { name: /Allergen order/ });
    expect(order).toHaveAttribute("href", "/allergens");
    expect(order).toHaveTextContent("Custom");
    expect(order).toHaveTextContent("Peanut first");
    fireEvent.click(screen.getByRole("button", { name: "Print summary" }));
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
  });

  it("falls back to the recommended order", async () => {
    seed();
    renderWithApp(<PediatricianCard />);
    expect(await screen.findByRole("link", { name: /Allergen order/ })).toHaveTextContent("Recommended");
  });
});

describe("BackupCard", () => {
  it("only saves when the passphrases match, then downloads an encrypted file", async () => {
    seed();
    const createObjectURL = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const { encryptBackup } = await import("@/lib/backup");
    renderWithApp(<BackupCard />);
    fireEvent.click(await screen.findByRole("button", { name: /Save an encrypted backup/ }));
    const dialog = await screen.findByRole("dialog", { name: "Save an encrypted backup" });
    const save = within(dialog).getByRole("button", { name: "Save backup" });
    fireEvent.change(within(dialog).getByLabelText("Passphrase"), { target: { value: "carrots" } });
    fireEvent.change(within(dialog).getByLabelText("Confirm passphrase"), { target: { value: "carrot" } });
    expect(save).toBeDisabled();
    expect(within(dialog).getByText("The two passphrases don't match yet.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Confirm passphrase"), { target: { value: "carrots" } });
    await act(async () => {
      fireEvent.click(save);
    });
    expect(encryptBackup).toHaveBeenCalledWith(expect.any(String), "carrots");
    expect(createObjectURL).toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith("backup_saved");
    expect(await screen.findByText(/Backup saved/)).toBeInTheDocument();
  });

  it("confirms before restoring and shows the error when the backup can't be opened", async () => {
    seed();
    renderWithApp(<BackupCard />);
    const input = (await screen.findByLabelText("Backup file")) as HTMLInputElement;
    const file = new File(["{}"], "tinytable-backup.json", { type: "application/json" });
    fireEvent.change(input, { target: { files: [file] } });
    const sheet = await screen.findByRole("dialog", { name: "Restore from a backup" });
    expect(within(sheet).getByText("tinytable-backup.json")).toBeInTheDocument();
    fireEvent.change(within(sheet).getByLabelText("Backup passphrase"), { target: { value: "wrong-pass" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Restore this backup" }));
    const confirm = await screen.findByRole("dialog", { name: "Replace everything on this device?" });
    await act(async () => {
      fireEvent.click(within(confirm).getByRole("button", { name: "Yes, restore" }));
    });
    expect(await screen.findByText("That passphrase doesn't open this backup.")).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("backup_restore_failed");
    expect(profileOf().name).toBe("Milo");
  });
});

describe("PrivacyCard", () => {
  it("keeps the device id behind Data requests and clears everything only after confirming", async () => {
    seed();
    renderWithApp(<PrivacyCard />);
    fireEvent.click(await screen.findByRole("button", { name: "Data requests" }));
    const ids = await screen.findByRole("dialog", { name: "Data requests" });
    expect(within(ids).getByText("device-123")).toBeInTheDocument();
    fireEvent.click(within(ids).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Data requests" })).toBeNull());
    expect(screen.queryByText("device-123")).toBeNull();
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
    fireEvent.click(screen.getByRole("button", { name: "Clear all my data" }));
    const dialog = await screen.findByRole("dialog", { name: "Clear all my data?" });
    expect(profileOf()).not.toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, clear everything" }));
    await waitFor(() => expect(profileOf()).toBeNull());
    expect(push).toHaveBeenCalledWith("/");
  });
});
