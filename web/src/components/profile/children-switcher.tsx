"use client";

/**
 * Me: "Babies" (TT-27). Every child is a whole state document; this group
 * switches between them, starts a new one (old data stays saved), and removes
 * one behind a confirm sheet, because removal can't be undone.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { Badge, Button, IconButton, Sheet, cn } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { formatAge } from "@/lib/format";
import { track } from "@/lib/track";
import { GroupSection, SettingsRow } from "./settings-row";

export function ChildrenSwitcher() {
  const { state, children, currentChildId, switchChild, startNewChild, removeChild } = useApp();
  const router = useRouter();
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  // app-state's `children` can lag one render behind removeChild, so hide removed ids right away.
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const kids = children.filter((c) => !removedIds.includes(c.id));

  const list =
    kids.length > 0
      ? kids
      : state.profile
        ? [{ id: currentChildId, name: state.profile.name, birthDate: state.profile.birthDate, onboarded: true }]
        : [];

  return (
    <>
      <GroupSection
        title="Babies"
        footer={
          kids.length <= 1
            ? "Another little one? Each baby gets their own plan, journal and allergen map, saved separately on this device."
            : kids.length + " babies, each saved separately on this device."
        }
      >
        {list.map((child) => {
          const active = child.id === currentChildId;
          const name = child.name.trim() || "Baby";
          return (
            <li key={child.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5">
              <span
                aria-hidden
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-heading text-[17px] font-semibold",
                  active ? "bg-brand-soft text-brand-fg" : "bg-sunken text-fg-muted",
                )}
              >
                {name[0].toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate text-fg">{name}</span>
                <span className="t-footnote block text-fg-subtle">
                  {child.onboarded && child.birthDate ? formatAge(child.birthDate) + " old" : "Not set up yet"}
                </span>
              </span>
              {active ? (
                <Badge tone="brand">Current</Badge>
              ) : (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={"Switch to " + name}
                    onClick={() => {
                      switchChild(child.id);
                      track("child_switched", { children: children.length });
                      router.push("/today");
                    }}
                  >
                    Switch
                  </Button>
                  <IconButton label={"Remove " + name} className="text-danger" onClick={() => setRemoving({ id: child.id, name })}>
                    <TrashIcon size={20} aria-hidden />
                  </IconButton>
                </div>
              )}
            </li>
          );
        })}
        <SettingsRow
          icon={<PlusIcon size={18} weight="bold" />}
          iconTone="brand"
          label="Add a baby"
          chevron={false}
          onClick={() => setConfirmingAdd(true)}
        />
      </GroupSection>

      <Sheet
        open={confirmingAdd}
        onClose={() => setConfirmingAdd(false)}
        title="Add a baby?"
        description="You can switch back anytime."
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
              Set up a new baby
            </Button>
          </div>
        }
      >
        <p className="t-body text-fg-muted">
          {(state.profile?.name.trim() || "Your current baby") + "'s"} journal stays saved. The new baby gets their own plan, journal
          and allergen map. Nothing is shared between them.
        </p>
      </Sheet>

      <Sheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={"Remove " + (removing?.name ?? "this baby") + "?"}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Keep
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (removing) {
                  removeChild(removing.id);
                  setRemovedIds((ids) => [...ids, removing.id]);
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
        <p className="t-body text-fg-muted">
          This deletes {removing?.name}&apos;s profile, plans, journal and allergen history from this device. It can&apos;t be undone,
          so save an encrypted backup first if you might want it back.
        </p>
      </Sheet>
    </>
  );
}
