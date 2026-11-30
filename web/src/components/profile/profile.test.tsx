import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRef, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ds";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { BackupCard } from "./backup-card";
import { ImportFlow, type ImportFlowHandle } from "./data-transfer-ui";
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

describe("BackupCard (export and import)", () => {
  it("explains that data lives in this browser and exports everything in one tap", async () => {
    seed();
    const createObjectURL = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    renderWithApp(<BackupCard />);
    expect(screen.getByText(/saved in this browser only/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /Export my data/ }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("backup_saved", expect.objectContaining({ babies: 1 }));
    expect(window.localStorage.getItem("tinytable.backup.lastExport")).toBe(localIsoDate());
    expect(await screen.findByText(/Last exported/)).toBeInTheDocument();
  });

  it("imports a file only after showing who is in it, then reloads", async () => {
    seed();
    const reload = vi.fn();
    const ref = createRef<ImportFlowHandle>();
    renderWithApp(<ImportFlow ref={ref} reload={reload} />);
    const exported = {
      format: "tinytable-export",
      version: 1,
      app: "TinyTable",
      exportedAt: "2026-11-20T10:00:00.000Z",
      data: { "tinytable.state.v2": JSON.stringify(doc({ logs: [{ id: "1" }, { id: "2" }] }, { name: "Ava" })) },
    };
    const input = screen.getByLabelText("TinyTable export file") as HTMLInputElement;
    const file = new File([JSON.stringify(exported)], "tinytable-ava.json", { type: "application/json" });
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    const sheet = await screen.findByRole("dialog", { name: "Import this data?" });
    expect(within(sheet).getByText(/Ava · 2 meals logged/)).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(within(sheet).getByRole("button", { name: "Replace and import" }));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(JSON.parse(window.localStorage.getItem(KEY)!).profile.name).toBe("Ava");
    expect(track).toHaveBeenCalledWith("backup_restored", { meals: 2 });
  });

  it("refuses a file that isn't a TinyTable export and changes nothing", async () => {
    seed();
    const ref = createRef<ImportFlowHandle>();
    renderWithApp(<ImportFlow ref={ref} reload={vi.fn()} />);
    const input = screen.getByLabelText("TinyTable export file") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(["hello"], "notes.json")] } });
    });
    expect(await screen.findByRole("dialog", { name: "Couldn't import this file" })).toBeInTheDocument();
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
