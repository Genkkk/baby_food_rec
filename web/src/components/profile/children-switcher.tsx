"use client";

/**
 * Me → "Babies" (TT-27). Every child is a whole state document; this card
 * switches between them, starts a new one (old data stays saved), and removes
 * one behind a confirm sheet. No second nudge surface, no dead ends.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Pip } from "@/components/pip/pip";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";
import { formatAge } from "@/lib/format";
import { track } from "@/lib/track";
import { GroupSection, SettingsRow } from "./settings-row";

export function ChildrenSwitcher() {
  const { state, children, currentChildId, switchChild, startNewChild, removeChild } = useApp();
  const router = useRouter();
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  const list =
    children.length > 0
      ? children
      : state.profile
        ? [{ id: currentChildId, name: state.profile.name, birthDate: state.profile.birthDate, onboarded: true }]
        : [];

  return (
    <>
      <GroupSection
        title="Babies"
        footer={
          children.length <= 1
            ? "Another baby on the way? Each one gets a fresh table, saved separately on this device."
            : children.length + " babies, each saved separately on this device."
        }
      >
        {list.map((child) => {
          const active = child.id === currentChildId;
          const initial = (child.name.trim()[0] ?? "B").toUpperCase();
          return (
            <div key={child.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5">
              <span
                aria-hidden
                className={
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[18px] font-extrabold " +
                  (active ? "bg-butter text-ink" : "bg-cream-deep text-cocoa-soft")
                }
              >
                {initial}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold text-cocoa">{child.name}</span>
                <span className="block text-[13px] text-cocoa-faint">
                  {child.onboarded && child.birthDate ? formatAge(child.birthDate) + " old" : "Not set up yet"}
                </span>
              </span>
              {active ? (
                <Chip tone="peach">Current</Chip>
              ) : (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-11"
                    onClick={() => {
                      switchChild(child.id);
                      track("child_switched", { children: children.length });
                      router.push("/today");
                    }}
                  >
                    Switch
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 text-berry-deep hover:bg-berry-soft"
                    onClick={() => setRemoving({ id: child.id, name: child.name })}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </div>
          );
        })}
        <SettingsRow
          icon={<Plus />}
          iconTone="peach"
          label="Add a baby"
          chevron={false}
          onClick={() => setConfirmingAdd(true)}
        />
      </GroupSection>

      <Sheet
        open={confirmingAdd}
        onClose={() => setConfirmingAdd(false)}
        title="Add a baby?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmingAdd(false)}>
              Not now
            </Button>
            <Button
              onClick={() => {
                setConfirmingAdd(false);
                startNewChild();
                track("child_added");
                router.push("/onboarding");
              }}
            >
              Start a new table
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-butter">
              <Pip mood="excited" size={40} />
            </span>
            <p className="font-display text-[17px] font-bold leading-snug text-cocoa">
              Two tables, one app. Current baby&apos;s journal stays saved, and you can switch back anytime.
            </p>
          </div>
          <p className="text-[13px] leading-relaxed text-cocoa-soft">
            The new baby gets their own plan, journal and allergen map. Nothing is shared
            between them.
          </p>
        </div>
      </Sheet>

      <Sheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this baby?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Keep
            </Button>
            <Button
              variant="berry"
              onClick={() => {
                if (removing) {
                  removeChild(removing.id);
                  track("child_removed", { children: children.length });
                }
                setRemoving(null);
              }}
            >
              Remove
            </Button>
          </div>
        }
      >
        <p className="text-[14px] leading-relaxed text-cocoa">
          This deletes {removing?.name}&apos;s profile, plans, journal and allergen history from
          this device. It can&apos;t be undone — save an encrypted backup first if you might
          want it back.
        </p>
      </Sheet>
    </>
  );
}
