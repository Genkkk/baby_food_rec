/**
 * PWA helpers (TT-01) — service-worker registration, the install prompt,
 * standalone detection and opt-in mealtime reminders. Everything here is
 * client-only and degrades to a no-op when the API is missing.
 *
 * Reminders are best effort and honest about it: the service worker arms a
 * timer while the app is open (or installed), so the Me copy says "only
 * while TinyTable is open or installed". A service worker cannot read
 * localStorage, so the page mirrors today's meals to it by message.
 */

import { useCallback, useEffect, useState } from "react";
import { recipeName } from "@/lib/format";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, SLOT_WINDOWS, type DayPlan, type MealSlot } from "@/lib/domain/types";

export const SW_URL = "/sw.js";
/** The current plan's meal names, for notification text: { date, meals: { slot: recipeName } }. */
export const TODAY_KEY = "tinytable.today";
/** Reminder preferences: { breakfast, lunch, dinner, granted }. */
export const REMINDERS_KEY = "tinytable.reminders";
/** InstallCard dismissal — session only, so it can ask again tomorrow. */
export const INSTALL_DISMISSED_KEY = "tinytable.install.dismissed";

// ---------- reminders: data ----------

export const REMINDER_SLOTS = ["breakfast", "lunch", "dinner"] as const;
export type ReminderSlot = (typeof REMINDER_SLOTS)[number];

export interface ReminderSlots {
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
}

export interface ReminderSettings extends ReminderSlots {
  /** The browser has granted notification permission (a cache of Notification.permission). */
  granted: boolean;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  breakfast: false,
  lunch: false,
  dinner: false,
  granted: false,
};

/** Local clock windows — the same ones the Today timeline uses. */
export const REMINDER_WINDOWS: Record<ReminderSlot, { start: string; end: string }> = {
  breakfast: SLOT_WINDOWS.breakfast,
  lunch: SLOT_WINDOWS.lunch,
  dinner: SLOT_WINDOWS.dinner,
};

export const REMINDER_LABELS: Record<ReminderSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

const REMINDER_TITLES: Record<ReminderSlot, string> = {
  breakfast: "Breakfast time",
  lunch: "Lunchtime",
  dinner: "Dinnertime",
};

/** "07:00" → "7am", "11:30" → "11:30am" — for the Me toggles. */
export function reminderClock(slot: ReminderSlot): string {
  const [h, m] = REMINDER_WINDOWS[slot].start.split(":").map(Number);
  const ampm = h < 12 ? "am" : "pm";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m ? hour + ":" + String(m).padStart(2, "0") + ampm : hour + ampm;
}

export function anyReminderOn(slots: ReminderSlots): boolean {
  return REMINDER_SLOTS.some((s) => slots[s]);
}

/** Only the three switchable slots, from a settings object. */
export function pickSlots(settings: ReminderSlots): ReminderSlots {
  return { breakfast: settings.breakfast, lunch: settings.lunch, dinner: settings.dinner };
}

export function loadReminderSettings(): ReminderSettings {
  try {
    const raw = window.localStorage.getItem(REMINDERS_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_SETTINGS };
    const p = JSON.parse(raw) as Partial<ReminderSettings> | null;
    return {
      breakfast: p?.breakfast === true,
      lunch: p?.lunch === true,
      dinner: p?.dinner === true,
      granted: p?.granted === true,
    };
  } catch {
    return { ...DEFAULT_REMINDER_SETTINGS };
  }
}

export function saveReminderSettings(settings: ReminderSettings): void {
  try {
    window.localStorage.setItem(REMINDERS_KEY, JSON.stringify({ ...pickSlots(settings), granted: settings.granted }));
  } catch {
    /* storage blocked — settings last for this session */
  }
}

// ---------- today's meals (notification text) ----------

export interface TodayDoc {
  date: string;
  meals: Partial<Record<MealSlot, string>>;
}

/** { slot: recipeName } for every filled slot of a plan. */
export function planMealNames(plan: DayPlan | null): Partial<Record<MealSlot, string>> {
  const out: Partial<Record<MealSlot, string>> = {};
  if (!plan) return out;
  for (const slot of SLOT_ORDER) {
    const name = recipeName(plan.meals[slot]?.recipeId ?? null);
    if (name) out[slot] = name;
  }
  return out;
}

/** Pages worth having offline for a plan: the recipe and cook view of each meal. */
export function planPageUrls(plan: DayPlan | null): string[] {
  const ids = SLOT_ORDER.map((s) => plan?.meals[s]?.recipeId).filter((id): id is string => !!id);
  return [...new Set(ids)].flatMap((id) => ["/recipes/" + id, "/cook/" + id]);
}

export function writeTodayDoc(doc: TodayDoc): void {
  try {
    window.localStorage.setItem(TODAY_KEY, JSON.stringify(doc));
  } catch {
    /* storage blocked — reminders fall back to the generic text */
  }
}

export function readTodayDoc(): TodayDoc | null {
  try {
    const raw = window.localStorage.getItem(TODAY_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<TodayDoc> | null;
    if (!d || typeof d.date !== "string" || !d.meals || typeof d.meals !== "object") return null;
    return { date: d.date, meals: d.meals as TodayDoc["meals"] };
  } catch {
    return null;
  }
}

/** Today's meal names, or {} when the mirror is missing or from another day. */
export function todayMeals(date = localIsoDate()): Partial<Record<MealSlot, string>> {
  const doc = readTodayDoc();
  return doc && doc.date === date ? doc.meals : {};
}

// ---------- reminders: copy + payload ----------

export interface ReminderText {
  title: string;
  body: string;
}

/** Meal reminder notification: "Lunchtime" / "Sweet potato & cod purée is on the table." */
export function reminderText(slot: ReminderSlot, mealName?: string | null): ReminderText {
  const meal = mealName?.trim() || "";
  if (!meal) return { title: REMINDER_TITLES[slot], body: "Today's table is ready in TinyTable." };
  // Most names are one dish ("…purée is"); plural names ("pancakes", "fingers") take "are".
  const plural = /[^u]s$/.test(meal) && !/(cous|us)$/.test(meal);
  return { title: REMINDER_TITLES[slot], body: meal + (plural ? " are" : " is") + " on the table." };
}

export interface ScheduleMessage {
  type: "schedule";
  /** Local ISO date the slots refer to (the SW ignores a schedule from another day). */
  date: string;
  slots: ReminderSlots;
  windows: Record<ReminderSlot, { start: string; end: string }>;
  /** Notification copy per enabled slot — the SW shows exactly this. */
  texts: Partial<Record<ReminderSlot, ReminderText>>;
  /** Fire now when a window is already open today (the page was asleep when it began). */
  catchUp: boolean;
}

export function buildScheduleMessage(
  slots: ReminderSlots,
  opts: { date?: string; meals?: Partial<Record<ReminderSlot, string>>; catchUp?: boolean } = {},
): ScheduleMessage {
  const date = opts.date ?? localIsoDate();
  const meals = opts.meals ?? {};
  const texts: ScheduleMessage["texts"] = {};
  for (const slot of REMINDER_SLOTS) {
    if (slots[slot]) texts[slot] = reminderText(slot, meals[slot]);
  }
  return {
    type: "schedule",
    date,
    slots: pickSlots(slots),
    windows: REMINDER_WINDOWS,
    texts,
    catchUp: opts.catchUp === true,
  };
}

// ---------- install / standalone ----------

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const matches = (q: string) => typeof window.matchMedia === "function" && window.matchMedia(q).matches;
  return (
    matches("(display-mode: standalone)") ||
    matches("(display-mode: window-controls-overlay)") ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Register the service worker. Production only: `next dev` rebuilds chunks on every edit and a stale shell cache would shadow them. */
export async function registerSw(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  if (process.env.NODE_ENV !== "production") return null;
  try {
    return await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  } catch {
    return null; // plain http on another device, storage blocked — the app works without the SW
  }
}

/** The service worker to post to: active, else the one still installing. */
function swWorker(registration: ServiceWorkerRegistration): ServiceWorker | null {
  return registration.active ?? registration.waiting ?? registration.installing;
}

/** The browser's beforeinstallprompt event (not in lib.dom). */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listening = false;
const subscribers = new Set<() => void>();

function announce() {
  for (const fn of subscribers) fn();
}

function listenForInstallPrompt(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e: Event) => {
    // We show our own card instead of Chrome's mini-infobar (one prompt, our copy).
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    announce();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    announce();
  });
}

export type InstallOutcome = "accepted" | "dismissed" | "unavailable";

/**
 * True once the browser has offered installation (Chrome/Edge; iOS Safari
 * never fires it — there the InstallCard stays quiet). `promptInstall` is
 * one-shot: the event is consumed when the browser's dialog is shown.
 */
export function useBeforeInstallPrompt(): { canInstall: boolean; promptInstall: () => Promise<InstallOutcome> } {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(deferredPrompt);
  const [standalone] = useState(() => isStandalone());

  useEffect(() => {
    listenForInstallPrompt();
    const update = () => setPrompt(deferredPrompt);
    subscribers.add(update);
    return () => {
      subscribers.delete(update);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<InstallOutcome> => {
    const event = deferredPrompt;
    if (!event) return "unavailable";
    deferredPrompt = null;
    announce();
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      return outcome === "accepted" ? "accepted" : "dismissed";
    } catch {
      return "dismissed";
    }
  }, []);

  return { canInstall: !!prompt && !standalone, promptInstall };
}

// ---------- reminders: permission + scheduling ----------

export type NotificationState = NotificationPermission | "unsupported";

export function notificationState(): NotificationState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return window.Notification.permission;
}

/** Asks the browser. Never re-prompts: once denied, only the browser's settings can change it. */
export async function requestPermission(): Promise<NotificationState> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  try {
    return (await window.Notification.requestPermission()) || "denied";
  } catch {
    return "denied";
  }
}

interface PeriodicSyncRegistration extends ServiceWorkerRegistration {
  periodicSync?: { register(tag: string, options: { minInterval: number }): Promise<void> };
}

/**
 * Hands the reminder slots to the service worker, which arms a timer per
 * slot and shows the local notification at the window start. Resolves false
 * when nothing will fire (no service worker, permission missing) so callers
 * can be honest. Also registers Periodic Background Sync where it exists
 * (Chrome, installed apps only) so the SW can wake up without the page.
 */
export async function scheduleMealtimeReminders(
  slots: ReminderSlots,
  opts: { catchUp?: boolean; date?: string } = {},
): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  if (notificationState() !== "granted") return false;
  const registration = await registerSw();
  if (!registration) return false;
  const message = buildScheduleMessage(slots, { date: opts.date, meals: todayMeals(opts.date), catchUp: opts.catchUp });
  swWorker(registration)?.postMessage(message);
  const periodic = registration as PeriodicSyncRegistration;
  if (periodic.periodicSync && typeof periodic.periodicSync.register === "function") {
    try {
      await periodic.periodicSync.register("tinytable-reminders", { minInterval: 12 * 60 * 60 });
    } catch {
      /* Chrome only; needs an installed app — the in-page timer covers everyone else */
    }
  }
  return true;
}

/** Asks the service worker to keep these pages for offline (today's recipes and cook views). */
export async function precachePages(urls: string[]): Promise<void> {
  if (urls.length === 0 || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const registration = await registerSw();
  if (!registration) return;
  swWorker(registration)?.postMessage({ type: "precache", urls });
}
