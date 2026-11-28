"use client";

/**
 * ReminderSettings: a Me group. Three opt-in switches (Breakfast, Lunch,
 * Dinner) that ask for notification permission on first use, persist to
 * "tinytable.reminders" and hand the slots to the service worker. Shows the
 * browser's permission state honestly; reminders only ever arrive while
 * TinyTable is open or installed (no push server).
 */

import { useState } from "react";
import { BellSimpleIcon, BellSimpleSlashIcon } from "@phosphor-icons/react";
import { Switch, cn } from "@/components/ds";
import { GroupSection } from "@/components/profile/settings-row";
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

/** What the browser says about notifications, in plain words. */
export function permissionNote(state: NotificationState): string {
  switch (state) {
    case "granted":
      return "On. Reminders arrive when a meal's window opens, while TinyTable is open or installed.";
    case "denied":
      return "Blocked by the browser. Turn on notifications for this site in your browser settings.";
    case "unsupported":
      return "This browser can't show notifications. On an iPhone or iPad, add TinyTable to your Home Screen first. Reminders work there.";
    default:
      return "The browser asks once, the first time you turn a reminder on. They arrive only while TinyTable is open or installed.";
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
        // Denied or dismissed: the switch stays off, and the note below says why.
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
    <div data-testid="reminder-settings">
      <GroupSection
        title="Reminders"
        footer="A gentle nudge when a meal's window opens, naming the dish planned for that slot."
      >
        {REMINDER_SLOTS.map((slot) => {
          const label = REMINDER_LABELS[slot] + " · " + reminderClock(slot);
          return (
            <li key={slot} className="flex min-h-14 items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block text-fg">{label}</span>
                {meals[slot] ? <span className="t-footnote mt-0.5 block truncate text-fg-subtle">{"Today: " + meals[slot]}</span> : null}
              </span>
              <Switch checked={settings[slot]} onChange={() => void toggle(slot)} label={label} />
            </li>
          );
        })}
        <li
          role="status"
          className={cn("t-footnote flex items-start gap-2.5 px-4 py-3", blocked ? "bg-warn-soft text-fg" : "bg-sunken/60 text-fg-muted")}
        >
          {blocked ? (
            <BellSimpleSlashIcon size={18} className="mt-px shrink-0 text-warn" aria-hidden />
          ) : (
            <BellSimpleIcon size={18} className="mt-px shrink-0 text-fg-subtle" aria-hidden />
          )}
          <span>{permissionNote(permission)}</span>
        </li>
      </GroupSection>
    </div>
  );
}
