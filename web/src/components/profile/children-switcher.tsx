"use client";

/**
 * Me → "Babies" (TT-27). Every child is a whole state document; this card
 * switches between them, starts a new one (old data stays saved), and removes
 * one behind a confirm sheet. No second nudge surface, no dead ends.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pip } from "@/components/pip/pip";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";
import { formatAge } from "@/lib/format";
import { track } from "@/lib/track";

export function ChildrenSwitcher() {
  const { children, currentChildId, switchChild, startNewChild, removeChild } = useApp();
  const router = useRouter();
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  if (children.length <= 1 && !confirmingAdd) {
    // The common case: one baby. Offer the door, don't make a section of it.
    return (
      <Card className="p-5">
        <CardTitle sub="Saved separately, on this device">Another baby on the way?</CardTitle>
        <div className="mt-3 flex items-start gap-3">
          <Pip mood="happy" size={48} />
          <PipBubble mood="happy" size={40}>
            Current baby&apos;s journal stays saved — a new one gets a fresh table.
          </PipBubble>
        </div>
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={() => setConfirmingAdd(true)}>
            Add a baby
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <CardTitle sub={children.length + (children.length === 1 ? " baby" : " babies")}>Babies</CardTitle>
      <ul className="mt-3 flex flex-col gap-2">
        {children.map((child) => {
          const active = child.id === currentChildId;
          return (
            <li
              key={child.id}
              className={
                "flex items-center gap-3 rounded-card border-2 px-3 py-2.5 " +
                (active ? "border-peach bg-peach-soft" : "border-line bg-paper")
              }
            >
              <span aria-hidden className="text-[20px]">
                {active ? "🐣" : "🥚"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-cocoa">{child.name}</span>
                <span className="block text-[12px] text-cocoa-soft">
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
                    className="text-berry-deep hover:bg-berry-soft"
                    onClick={() => setRemoving({ id: child.id, name: child.name })}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        <Button variant="secondary" size="sm" onClick={() => setConfirmingAdd(true)}>
          Add a baby
        </Button>
      </div>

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
          <div className="flex items-start gap-3">
            <Pip mood="excited" size={48} />
            <PipBubble mood="excited" size={40}>
              Two tables, one app. Current baby&apos;s journal stays saved — you can switch back
              anytime.
            </PipBubble>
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
    </Card>
  );
}
