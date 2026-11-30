import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ds";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { BackupCard } from "./backup-card";
import { ChildrenSwitcher } from "./children-switcher";
import { LearnedFoodsCard } from "./learned-foods";
import { PediatricianCard } from "./pediatrician-card";
import { PrivacyCard } from "./privacy-card";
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

describe("Baby group", () => {
  it("shows the baby's age in plain words (no stats), and saves a new name from the edit sheet", async () => {
    seed({}, { birthDate: localIsoDate(new Date(Date.now() - 250 * 86_400_000)) });
    renderWithApp(<ChildrenSwitcher />);
    expect(await screen.findByRole("heading", { name: "Baby" })).toBeInTheDocument();
    expect(screen.getByText("8 months old")).toBeInTheDocument();
    expect(screen.queryByText(/meals logged|allergens cleared/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit Milo's profile" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit profile" });
    const nameInput = within(dialog).getByDisplayValue("Milo");
    fireEvent.change(nameInput, { target: { value: "Theo" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(profileOf().name).toBe("Theo"));
    expect(profileOf().name).toBe("Theo");
  });
});

describe("FoodRulesGroup", () => {
  it("lists the current rules and opens the matching editor sheet", async () => {
    seed({}, { allergenAvoid: ["peanut"], units: "metric", dislikedFoodIds: ["broccoli"] });
    renderWithApp(<FoodRulesGroup />);
    const approach = await screen.findByRole("button", { name: /Feeding approach/ });
    expect(approach).toHaveTextContent("A bit of both");
    expect(screen.getByRole("button", { name: /^Allergies/ })).toHaveTextContent("Peanut");
    expect(screen.getByRole("button", { name: /Foods to skip/ })).toHaveTextContent("1 food");
    expect(screen.getByRole("button", { name: /Units/ })).toHaveTextContent("Metric");

    fireEvent.click(screen.getByRole("button", { name: /^Allergies/ }));
    const dialog = await screen.findByRole("dialog", { name: "Allergies" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Allergies" })).toBeNull());
  });

  it("sets cooking time from a sheet, defaulting to Any", async () => {
    seed();
    renderWithApp(<FoodRulesGroup />);
    const row = await screen.findByRole("button", { name: /Cooking time/ });
    expect(row).toHaveTextContent("Any");
    fireEvent.click(row);
    const dialog = await screen.findByRole("dialog", { name: "Cooking time" });
    fireEvent.click(within(dialog).getByRole("radio", { name: "20 min" }));
    await waitFor(() => expect(profileOf().timeBudget).toBe(20));
    expect(track).toHaveBeenCalledWith("time_budget_set", { min: 20 });
    expect(screen.getByRole("button", { name: /Cooking time/ })).toHaveTextContent("Up to 20 min");
  });

  it("links the allergen order with the full pediatrician hint", async () => {
    seed();
    renderWithApp(<FoodRulesGroup />);
    const order = await screen.findByRole("link", { name: /Allergen order/ });
    expect(order).toHaveAttribute("href", "/allergens");
    expect(order).toHaveTextContent("Recommended");
    expect(order).toHaveTextContent("Change it if your pediatrician suggested a different order.");
  });

  it("shows a custom allergen order", async () => {
    seed({ allergenOrder: ["peanut", "egg"] });
    renderWithApp(<FoodRulesGroup />);
    const order = await screen.findByRole("link", { name: /Allergen order/ });
    expect(order).toHaveTextContent("Custom");
    expect(order).toHaveTextContent("starting with Peanut");
  });
});

describe("LearnedFoodsCard", () => {
  it("removes a learned food at once and puts it back with Undo", async () => {
    seed({}, { likedFoodIds: ["banana"], dislikedFoodIds: ["broccoli"] });
    renderWithApp(<LearnedFoodsCard />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove Banana" }));
    await waitFor(() => expect(profileOf().likedFoodIds).toEqual([]));
    expect(track).toHaveBeenCalledWith("learned_removed", { kind: "like" });
    // With nothing learned, the group hides itself.
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Learned from your logs" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(profileOf().likedFoodIds).toEqual(["banana"]));
    expect(profileOf().dislikedFoodIds).toEqual(["broccoli"]);
    expect(screen.getByRole("heading", { name: "Learned from your logs" })).toBeInTheDocument();
  });

  it("stays hidden until the logs have taught something", async () => {
    seed();
    renderWithApp(<LearnedFoodsCard />);
    await screen.findByTestId("probe");
    expect(screen.queryByRole("heading", { name: "Learned from your logs" })).toBeNull();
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
    expect(await screen.findByRole("heading", { name: "Baby" })).toBeInTheDocument();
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

describe("PediatricianCard", () => {
  it("prints the summary and tracks it", async () => {
    seed();
    const print = vi.fn();
    vi.stubGlobal("print", print);
    renderWithApp(<PediatricianCard />);
    fireEvent.click(await screen.findByRole("button", { name: "Print summary" }));
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(track).toHaveBeenCalledWith("pediatrician_summary_opened");
    expect(track).toHaveBeenCalledWith("print", { what: "pediatrician_summary" });
  });
});

describe("BackupCard", () => {
  it("only saves when the passphrases match, then downloads an encrypted file", async () => {
    seed();
    const createObjectURL = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const { encryptBackup } = await import("@/lib/backup");
    renderWithApp(<BackupCard />);
    fireEvent.click(await screen.findByRole("button", { name: /Save a backup/ }));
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
    fireEvent.click(screen.getByRole("button", { name: "Clear my data" }));
    const dialog = await screen.findByRole("dialog", { name: "Clear all my data?" });
    expect(profileOf()).not.toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, clear everything" }));
    await waitFor(() => expect(profileOf()).toBeNull());
    expect(push).toHaveBeenCalledWith("/");
  });

  it("offers a break (exit survey) before clearing", async () => {
    seed();
    const onTakeBreak = vi.fn();
    renderWithApp(<PrivacyCard onTakeBreak={onTakeBreak} />);
    fireEvent.click(await screen.findByRole("button", { name: "Clear my data" }));
    const dialog = await screen.findByRole("dialog", { name: "Clear all my data?" });
    expect(within(dialog).getByText("Taking a break instead?")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tell us what changed" }));
    expect(onTakeBreak).toHaveBeenCalledTimes(1);
    expect(profileOf()).not.toBeNull();
  });
});
