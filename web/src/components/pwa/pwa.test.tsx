import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppStateProvider } from "@/lib/app-state";
import { recipeName } from "@/lib/format";
import { RECIPES } from "@/data/recipes";
import { track } from "@/lib/track";
import {
  buildScheduleMessage,
  DEFAULT_REMINDER_SETTINGS,
  INSTALL_DISMISSED_KEY,
  loadReminderSettings,
  planMealNames,
  planPageUrls,
  readTodayDoc,
  reminderClock,
  REMINDERS_KEY,
  reminderText,
  saveReminderSettings,
  scheduleMealtimeReminders,
  TODAY_KEY,
  todayMeals,
  writeTodayDoc,
} from "@/lib/pwa";
import { localIsoDate } from "@/lib/domain/tracking";
import type { DayPlan } from "@/lib/domain/types";
import { InstallCard } from "./install-card";
import { PwaRegister } from "./pwa-register";
import { permissionNote, ReminderSettings } from "./reminder-settings";

vi.mock("@/lib/track", () => ({
  setTrackDeviceId: vi.fn(),
  track: vi.fn(),
  flush: vi.fn(),
}));

const STATE_KEY = "tinytable.state.v2";
// Dates are relative to the real clock: app-state promotes a "tomorrow" plan
// whose date has arrived, so a hard-coded date would break at midnight.
const today = localIsoDate(new Date());
const yesterday = localIsoDate(new Date(Date.now() - 86_400_000));

// Recipe ids come from the generated library, so the fixture survives library rebuilds.
const pick = (slot: "breakfast" | "lunch" | "snack" | "dinner", skip: string[] = []) =>
  (RECIPES.find((r) => r.mealSlots.includes(slot) && !skip.includes(r.id)) ?? RECIPES[0]).id;
const BREAKFAST = pick("breakfast");
const LUNCH = pick("lunch", [BREAKFAST]);
const SNACK = pick("snack", [BREAKFAST, LUNCH]);
const DINNER = pick("dinner", [BREAKFAST, LUNCH, SNACK]);

const plan: DayPlan = {
  date: today,
  meals: {
    breakfast: { recipeId: BREAKFAST, reason: "", safetyNotes: [], introducesAllergen: null },
    lunch: { recipeId: LUNCH, reason: "", safetyNotes: [], introducesAllergen: null },
    snack: { recipeId: SNACK, reason: "", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: DINNER, reason: "", safetyNotes: [], introducesAllergen: null },
  },
  summary: "",
  stageId: 2,
};

function seedState(over: Record<string, unknown> = {}) {
  window.localStorage.setItem(
    STATE_KEY,
    JSON.stringify({
      version: 2,
      deviceId: "t",
      profile: { name: "Milo", birthDate: "2026-02-24", feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us" },
      onboardedAt: today,
      consentAcceptedAt: today,
      plan,
      history: [],
      logs: [],
      exposures: [],
      savedRecipeIds: [],
      pantryFoodIds: [],
      rejected: null,
      praise: { dismissedOn: null, earned: [] },
      tomorrowPlan: null,
      shopping: null,
      ...over,
    }),
  );
}

/** A fake navigator.serviceWorker whose active worker records postMessage calls. */
function mockServiceWorker() {
  const postMessage = vi.fn();
  const registration = { active: { postMessage }, waiting: null, installing: null };
  Object.defineProperty(navigator, "serviceWorker", {
    value: {
      register: vi.fn(async () => registration),
      ready: Promise.resolve(registration),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    configurable: true,
  });
  return postMessage;
}

type Perm = "default" | "denied" | "granted";
function mockNotifications(permission: Perm, result: Perm = permission) {
  // Like a real browser: the permission flips once the parent has answered.
  const requestPermission = vi.fn(async () => {
    (window.Notification as unknown as { permission: Perm }).permission = result;
    return result;
  });
  Object.defineProperty(window, "Notification", {
    value: { permission, requestPermission },
    configurable: true,
    writable: true,
  });
  return requestPermission;
}

function offerInstall(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string; platform: string }>;
  };
  event.prompt = vi.fn(async () => undefined);
  event.userChoice = Promise.resolve({ outcome, platform: "web" });
  act(() => window.dispatchEvent(event));
  return event;
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production"); // the SW only registers in production builds
});

afterEach(() => {
  vi.unstubAllEnvs();
  act(() => window.dispatchEvent(new Event("appinstalled"))); // clears the deferred install prompt
  window.sessionStorage.clear();
  vi.clearAllMocks();
});

describe("pwa helpers", () => {
  it("builds an all-off schedule by default with the Today timeline's windows", () => {
    const msg = buildScheduleMessage(DEFAULT_REMINDER_SETTINGS);
    expect(msg).toMatchObject({
      type: "schedule",
      date: today,
      slots: { breakfast: false, lunch: false, dinner: false },
      windows: {
        breakfast: { start: "07:00", end: "10:00" },
        lunch: { start: "11:30", end: "14:00" },
        dinner: { start: "17:30", end: "19:30" },
      },
      texts: {},
      catchUp: false,
    });
  });

  it("carries the reminder text for the enabled slots only, naming today's dish", () => {
    const msg = buildScheduleMessage(
      { breakfast: false, lunch: true, dinner: true },
      { meals: { lunch: "Cod, pea & leek purée", dinner: "Fluffy ricotta pancakes" }, catchUp: true },
    );
    expect(Object.keys(msg.texts).sort()).toEqual(["dinner", "lunch"]);
    expect(msg.texts.lunch).toEqual({ title: "Lunchtime", body: "Cod, pea & leek purée is on the table." });
    expect(msg.texts.dinner?.body).toBe("Fluffy ricotta pancakes are on the table.");
    expect(msg.catchUp).toBe(true);
    expect(reminderText("breakfast").body).toBe("Today's table is ready in TinyTable.");
  });

  it("labels the toggles 7am · 11:30am · 5:30pm", () => {
    expect(reminderClock("breakfast")).toBe("7am");
    expect(reminderClock("lunch")).toBe("11:30am");
    expect(reminderClock("dinner")).toBe("5:30pm");
  });

  it("persists reminder settings with the permission and defaults to off", () => {
    expect(loadReminderSettings()).toEqual(DEFAULT_REMINDER_SETTINGS);
    saveReminderSettings({ breakfast: false, lunch: true, dinner: false, granted: true });
    expect(JSON.parse(window.localStorage.getItem(REMINDERS_KEY) ?? "{}")).toEqual({
      breakfast: false,
      lunch: true,
      dinner: false,
      granted: true,
    });
    expect(loadReminderSettings()).toEqual({ breakfast: false, lunch: true, dinner: false, granted: true });
  });

  it("ignores a meal mirror from another day", () => {
    writeTodayDoc({ date: yesterday, meals: { lunch: "Old stew" } });
    expect(todayMeals()).toEqual({});
    expect(readTodayDoc()).toEqual({ date: yesterday, meals: { lunch: "Old stew" } });
    writeTodayDoc({ date: today, meals: { lunch: "Cod, pea & leek purée" } });
    expect(todayMeals()).toEqual({ lunch: "Cod, pea & leek purée" });
  });

  it("names the plan's meals and lists their recipe + cook pages", () => {
    const names = planMealNames(plan);
    expect(names.lunch).toBe(recipeName(LUNCH));
    expect(Object.keys(names).sort()).toEqual(["breakfast", "dinner", "lunch", "snack"]);
    expect(planPageUrls(plan)).toContain("/cook/" + LUNCH);
    expect(planPageUrls(plan)).toContain("/recipes/" + BREAKFAST);
    expect(planPageUrls(null)).toEqual([]);
  });
});

describe("scheduleMealtimeReminders", () => {
  it("hands the schedule to the service worker once the browser allows notifications", async () => {
    const postMessage = mockServiceWorker();
    mockNotifications("granted");
    writeTodayDoc({ date: today, meals: { lunch: recipeName(LUNCH) } });
    const ok = await scheduleMealtimeReminders({ breakfast: false, lunch: true, dinner: false });
    expect(ok).toBe(true);
    expect(postMessage).toHaveBeenCalledTimes(1);
    const msg = postMessage.mock.calls[0][0] as ReturnType<typeof buildScheduleMessage>;
    expect(msg.type).toBe("schedule");
    expect(msg.slots).toEqual({ breakfast: false, lunch: true, dinner: false });
    expect(msg.texts.lunch?.body).toBe(reminderText("lunch", recipeName(LUNCH)).body);
    expect(msg.texts.lunch?.body).toContain(recipeName(LUNCH));
  });

  it("is an honest no-op without permission (nothing is posted)", async () => {
    const postMessage = mockServiceWorker();
    mockNotifications("denied");
    expect(await scheduleMealtimeReminders({ breakfast: true, lunch: true, dinner: true })).toBe(false);
    expect(postMessage).not.toHaveBeenCalled();
  });
});

describe("PwaRegister", () => {
  it("mirrors today's meal names for the notification text", async () => {
    seedState();
    render(
      <AppStateProvider>
        <PwaRegister />
      </AppStateProvider>,
    );
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(TODAY_KEY) ?? "{}").meals?.lunch).toBe(recipeName(LUNCH)));
  });

  it("mirrors no meals when the saved plan is from another day", async () => {
    seedState({ plan: { ...plan, date: yesterday } });
    render(
      <AppStateProvider>
        <PwaRegister />
      </AppStateProvider>,
    );
    await waitFor(() => expect(window.localStorage.getItem(TODAY_KEY)).not.toBeNull());
    expect(JSON.parse(window.localStorage.getItem(TODAY_KEY) ?? "{}")).toEqual({ date: today, meals: {} });
  });

  it("re-posts the schedule when reminders are switched on", async () => {
    const postMessage = mockServiceWorker();
    mockNotifications("granted");
    window.localStorage.setItem(REMINDERS_KEY, JSON.stringify({ breakfast: false, lunch: true, dinner: false, granted: true }));
    seedState();
    render(
      <AppStateProvider>
        <PwaRegister />
      </AppStateProvider>,
    );
    await waitFor(() => expect(postMessage).toHaveBeenCalled());
    const messages = postMessage.mock.calls.map((c) => c[0] as { type: string; slots?: unknown; catchUp?: boolean });
    const schedule = messages.find((m) => m.type === "schedule");
    expect(schedule?.slots).toEqual({ breakfast: false, lunch: true, dinner: false });
    // The test page is "visible" in jsdom, so no catch-up fires behind the nudge rail.
    expect(schedule?.catchUp).toBe(false);
    expect(messages.some((m) => m.type === "precache")).toBe(true);
  });
});

describe("InstallCard", () => {
  it("is quiet until the browser offers installation, then installs in one tap and tells the counters", async () => {
    mockNotifications("granted");
    const { container, rerender } = render(<InstallCard />);
    expect(container).toBeEmptyDOMElement();
    const event = offerInstall("accepted");
    rerender(<InstallCard />);
    expect(await screen.findByTestId("install-card")).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("install_prompt_shown");
    expect(screen.getByText(/Keep TinyTable on your home screen/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /add to home screen/i }));
    await waitFor(() => expect(event.prompt).toHaveBeenCalledTimes(1));
    expect(track).toHaveBeenCalledWith("install_accepted");
    await waitFor(() => expect(screen.queryByTestId("install-card")).toBeNull());
  });

  it("stays quiet for the session when dismissed", async () => {
    offerInstall("dismissed");
    const { rerender } = render(<InstallCard />);
    rerender(<InstallCard />);
    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    expect(window.sessionStorage.getItem(INSTALL_DISMISSED_KEY)).toBe("1");
    expect(track).toHaveBeenCalledWith("install_dismissed", { via: "x" });
    expect(screen.queryByTestId("install-card")).toBeNull();
  });
});

describe("ReminderSettings", () => {
  it("starts off, asks the browser on the first switch, persists and schedules", async () => {
    const postMessage = mockServiceWorker();
    const requestPermission = mockNotifications("default", "granted");
    seedState();
    render(
      <AppStateProvider>
        <ReminderSettings />
      </AppStateProvider>,
    );
    expect(screen.getByRole("heading", { name: "Reminders" })).toBeInTheDocument();
    const lunch = screen.getByRole("switch", { name: /Lunch · 11:30am/ });
    expect(lunch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(lunch);
    await waitFor(() => expect(lunch).toHaveAttribute("aria-checked", "true"));
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(loadReminderSettings()).toEqual({ breakfast: false, lunch: true, dinner: false, granted: true });
    expect(track).toHaveBeenCalledWith("reminder_enabled", { slot: "lunch" });
    const schedule = postMessage.mock.calls.map((c) => c[0] as { type: string }).find((m) => m.type === "schedule");
    expect(schedule).toBeTruthy();
    // The toggle shows what today's nudge will name.
    expect(screen.getByText("Today: " + recipeName(LUNCH))).toBeInTheDocument();
  });

  it("keeps the toggle off and says so when the browser blocks notifications", async () => {
    mockNotifications("denied", "denied");
    seedState();
    render(
      <AppStateProvider>
        <ReminderSettings />
      </AppStateProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(permissionNote("denied"));
    expect(permissionNote("denied")).toMatch(/^Blocked by the browser/);
    const dinner = screen.getByRole("switch", { name: /Dinner · 5:30pm/ });
    fireEvent.click(dinner);
    await waitFor(() => expect(track).toHaveBeenCalledWith("reminder_blocked", { slot: "dinner" }));
    expect(dinner).toHaveAttribute("aria-checked", "false");
    expect(loadReminderSettings()).toEqual(DEFAULT_REMINDER_SETTINGS);
  });
});
