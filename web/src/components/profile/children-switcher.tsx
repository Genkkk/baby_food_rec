"use client";

/**
 * Me: the "Your baby" group (profile + siblings, TT-27) as ONE inset group:
 *  - the current baby: avatar, name, age and stage, a progress line; the row
 *    opens the edit sheet (name and birthday)
 *  - each sibling: a row that opens a small sheet with "Switch to …" and
 *    "Remove …" (removal confirms, because it can't be undone)
 *  - "Add a baby": confirms, then starts a fresh onboarding (old data stays)
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import { Button, Sheet } from "@/components/ds";
import { stageNameFor } from "@/components/onboarding/baby-basics";
import { useApp } from "@/lib/app-state";
import { formatAge } from "@/lib/format";
import { track } from "@/lib/track";
import { BabyEditSheet } from "./baby-card";
import { GroupSection, SettingsRow } from "./settings-row";

type Child = { id: string; name: string; birthDate: string; onboarded: boolean };

const ROW =
  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06] focus-visible:[outline-offset:-3px]";

function Avatar({ name, size, current }: { name: string; size: number; current?: boolean }) {
  return (
    <span
      aria-hidden
      className={
        "flex shrink-0 items-center justify-center rounded-full font-heading font-semibold " +
        (current ? "bg-brand-soft text-brand-fg" : "bg-sunken text-fg-muted")
      }
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {(name.trim()[0] ?? "B").toUpperCase()}
    </span>
  );
}

export function ChildrenSwitcher() {
  const { state, children, currentChildId, switchChild, startNewChild, removeChild } = useApp();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  const [acting, setActing] = useState<Child | null>(null);
  const [removing, setRemoving] = useState<Child | null>(null);

  const profile = state.profile;
  if (!profile) return null;

  const name = profile.name.trim() || "Baby";
  const logged = state.logs.length;
  const cleared = state.exposures.filter((e) => e.status === "cleared").length;
  const siblings = children.filter((c) => c.id !== currentChildId);
  const label = (c: Child) => c.name.trim() || "New baby";

  return (
    <>
      <GroupSection
        title={siblings.length > 0 ? "Your babies" : "Your baby"}
        id="me-babies"
        footer={
          siblings.length === 0
            ? "Each baby gets their own plan, journal and allergen map, saved separately on this device."
            : siblings.length + 1 + " babies, each saved separately on this device."
        }
      >
        <li>
          <button type="button" onClick={() => setEditing(true)} aria-label={"Edit " + name + "'s profile"} className={ROW + " min-h-20"}>
            <Avatar name={name} size={56} current />
            <span className="min-w-0 flex-1">
              <span className="t-headline block break-words text-fg">{name}</span>
              <span className="t-footnote tabular mt-0.5 block text-fg-muted">
                {formatAge(profile.birthDate)}, {stageNameFor(profile.birthDate).toLowerCase()}
              </span>
              <span className="t-footnote tabular block text-fg-muted">
                {logged} {logged === 1 ? "meal" : "meals"} logged, {cleared} of 9 allergens cleared
              </span>
            </span>
            <span className="t-callout shrink-0 text-fg-subtle">Edit</span>
            <CaretRightIcon aria-hidden size={16} weight="bold" className="shrink-0 text-fg-subtle" />
          </button>
        </li>

        {siblings.map((child) => (
          <li key={child.id}>
            <button type="button" onClick={() => setActing(child)} aria-label={label(child)} className={ROW + " min-h-14"}>
              <Avatar name={label(child)} size={40} />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate text-fg">{label(child)}</span>
                <span className="t-footnote block text-fg-muted">
                  {child.onboarded && child.birthDate ? formatAge(child.birthDate) + " old" : "Not set up yet"}
                </span>
              </span>
              <CaretRightIcon aria-hidden size={16} weight="bold" className="shrink-0 text-fg-subtle" />
            </button>
          </li>
        ))}

        <SettingsRow
          icon={<PlusIcon size={18} weight="bold" />}
          iconTone="brand"
          label="Add a baby"
          chevron={false}
          onClick={() => setConfirmingAdd(true)}
        />
      </GroupSection>

      {editing ? <BabyEditSheet onClose={() => setEditing(false)} /> : null}

      <Sheet
        open={acting !== null}
        onClose={() => setActing(null)}
        title={acting ? label(acting) : ""}
        description={acting?.onboarded && acting.birthDate ? formatAge(acting.birthDate) + " old" : "Not set up yet"}
      >
        {acting ? (
          <div className="flex flex-col gap-2">
            <Button
              block
              size="lg"
              onClick={() => {
                switchChild(acting.id);
                track("child_switched", { children: children.length });
                setActing(null);
                router.push("/today");
              }}
            >
              {"Switch to " + label(acting)}
            </Button>
            <Button
              block
              size="lg"
              variant="plain"
              className="text-danger"
              onClick={() => {
                setRemoving(acting);
                setActing(null);
              }}
            >
              {"Remove " + label(acting)}
            </Button>
          </div>
        ) : null}
      </Sheet>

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
          {name}&apos;s journal stays saved. The new baby gets their own plan, journal and allergen map. Nothing is shared between them.
        </p>
      </Sheet>

      <Sheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={"Remove " + (removing ? label(removing) : "this baby") + "?"}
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
          This deletes {removing ? label(removing) : "this baby"}&apos;s profile, plans, journal and allergen history from this device. It
          can&apos;t be undone, so save an encrypted backup first if you might want it back.
        </p>
      </Sheet>
    </>
  );
}
