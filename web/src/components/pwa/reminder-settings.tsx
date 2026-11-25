"use client";

/**
 * ReminderSettings — a Me section (lead mounts it on /me). Three opt-in
 * toggles (Breakfast · Lunch · Dinner) that ask for notification permission
 * on first use, persist to "tinytable.reminders" and hand the slots to the
 * service worker. Shows the browser's permission state honestly; reminders
 * only ever arrive while TinyTable is open or installed (no push server).
 */

import { useState } from "react";
import { BellOff } from "lucide-react";
import { Card, CardTitle, Toggle } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import {
  loadReminderSettings,
  notificationState,
  pickSlots,
  planMealNames,
  reminderClock,
  REMINDER_LABELS,
  REMINDER_SLOTS,
  requestPermission,
  saveReminderSettings,
  scheduleMealtimeReminders,
  type NotificationState,
  type ReminderSettings as ReminderDoc,
  type ReminderSlot,
} from "@/lib/pwa";
import { track } from "@/lib/track";

/** What the browser says about notifications, in Pip's voice. */
export function permissionNote(state: NotificationState): string {
  switch (state) {
    case "granted":
      return "On. Pip rings when a meal's window opens — only while TinyTable is open or installed.";
    case "denied":
      return "Blocked by the browser — enable notifications for this site in Settings.";
    case "unsupported":
      return "This browser can't show notifications. On an iPhone or iPad, add TinyTable to your home screen first — reminders work there.";
    default:
      return "Pip asks the browser the first time you switch a reminder on. They arrive only while TinyTable is open or installed.";
  }
}

export function ReminderSettings() {
  const { state } = useApp();
  const [settings, setSettings] = useState<ReminderDoc>(() => loadReminderSettings());
  const [permission, setPermission] = useState<NotificationState>(() => notificationState());

  // What today's notification would say, per slot (the same names the page mirrors for the SW).
  const today = localIsoDate();
  const meals = state.plan && state.plan.date === today ? planMealNames(state.plan) : {};

  const toggle = async (slot: ReminderSlot) => {
    const turningOn = !settings[slot];
    let current = permission;
    if (turningOn && current !== "granted") {
      current = await requestPermission();
      setPermission(current);
      if (current !== "granted") {
        // Denied or dismissed: the toggle stays off, and the note below says why.
        const kept = { ...settings, granted: false };
        setSettings(kept);
        saveReminderSettings(kept);
        track("reminder_blocked", { slot });
        return;
      }
    }
    const next = { ...settings, [slot]: turningOn, granted: current === "granted" };
    setSettings(next);
    saveReminderSettings(next);
    track(turningOn ? "reminder_enabled" : "reminder_disabled", { slot });
    await scheduleMealtimeReminders(pickSlots(next), { catchUp: false });
  };

  const blocked = permission === "denied" || permission === "unsupported";

  return (
    <Card className="p-5" data-testid="reminder-settings">
      <CardTitle sub="While TinyTable is open or installed">Gentle reminders</CardTitle>
      <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
        A little nudge when a meal&apos;s window opens, naming the dish Pip picked for that slot.
      </p>

      <div className="mt-4 flex flex-col gap-4">
        {REMINDER_SLOTS.map((slot) => (
          <Toggle
            key={slot}
            checked={settings[slot]}
            onChange={() => void toggle(slot)}
            label={REMINDER_LABELS[slot] + " · " + reminderClock(slot)}
            hint={meals[slot] ? "Today: " + meals[slot] : undefined}
          />
        ))}
      </div>

      <p
        role="status"
        className={
          "mt-4 flex items-start gap-2 rounded-input border-2 px-3 py-2 text-[13px] leading-relaxed " +
          (blocked ? "border-berry-soft bg-berry-soft/60 text-cocoa" : "border-line bg-cream text-cocoa-soft")
        }
      >
        {blocked ? <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-berry-deep" aria-hidden /> : null}
        <span>{permissionNote(permission)}</span>
      </p>
    </Card>
  );
}
