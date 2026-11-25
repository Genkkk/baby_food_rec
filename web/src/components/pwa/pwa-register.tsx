"use client";

/**
 * PwaRegister — mount once in app/layout.tsx (inside AppStateProvider).
 * Invisible. Registers the service worker, mirrors today's meal names to a
 * storage key the notification text is built from, keeps today's recipe and
 * cook pages available offline, and re-posts the reminder schedule while the
 * app is open (service-worker timers are best effort; see lib/pwa.ts).
 */

import { useEffect } from "react";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import {
  anyReminderOn,
  loadReminderSettings,
  pickSlots,
  planMealNames,
  planPageUrls,
  precachePages,
  registerSw,
  scheduleMealtimeReminders,
  writeTodayDoc,
} from "@/lib/pwa";
import { track } from "@/lib/track";

/** How often the schedule is re-posted so the SW can re-arm after being idle-killed. */
const RESCHEDULE_MS = 10 * 60_000;

export function PwaRegister() {
  const { state, hydrated } = useApp();
  const today = localIsoDate();

  // 1. Service worker — production only (registerSw guards the rest).
  useEffect(() => {
    void registerSw();
  }, []);

  // Count notification taps (the SW posts back when it could not navigate).
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; slot?: string } | null;
      if (data?.type === "notificationclick") {
        track("reminder_notification_opened", { slot: typeof data.slot === "string" ? data.slot : "" });
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  // 2. Mirror today's meals for the notification text + keep today's recipe pages offline.
  useEffect(() => {
    if (!hydrated) return;
    const plan = state.plan && state.plan.date === today ? state.plan : null;
    writeTodayDoc({ date: today, meals: planMealNames(plan) });
    if (plan) void precachePages(planPageUrls(plan));
  }, [state.plan, hydrated, today]);

  // 3. Reminders — only when the parent switched them on. Re-post when the
  //    plan changes, every 10 minutes and when the page becomes visible.
  useEffect(() => {
    if (!hydrated) return;
    const settings = loadReminderSettings();
    if (!settings.granted || !anyReminderOn(settings)) return;
    const send = () => {
      // Catch-up (a window that began while the SW slept) only matters when
      // she is not looking at the app; in the foreground the nudge rail already speaks.
      void scheduleMealtimeReminders(pickSlots(settings), { catchUp: document.visibilityState !== "visible" });
    };
    send();
    const interval = window.setInterval(send, RESCHEDULE_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") send();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hydrated, state.plan, today]);

  return null;
}
