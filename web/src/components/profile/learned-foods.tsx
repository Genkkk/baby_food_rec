"use client";

/**
 * Settings: "Learned from your logs". Foods loved in the logs as removable
 * chips; hidden until there is something to show. Refusals live in the
 * "Foods to skip" editor. Removing acts immediately and offers Undo in a
 * toast (undo over confirm).
 */

import { HeartIcon, XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Dish, useToast } from "@/components/ds";
import { foodIndex } from "@/data/foods";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import { GroupSection } from "./settings-row";

function foodName(id: string): string {
  const base = foodIndex().get(id)?.name.split(/[,(]/)[0].trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : id;
}

function FoodChips({ ids, onRemove, empty }: { ids: string[]; onRemove: (id: string) => void; empty: string }) {
  if (ids.length === 0) return <p className="t-footnote text-fg-muted">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((id) => {
        const name = foodName(id);
        return (
          <li key={id} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-sunken pl-1 text-[14px] font-semibold text-fg">
            <Dish foodId={id} size={36} halo={false} />
            <span className="max-w-[140px] truncate">{name}</span>
            <button
              type="button"
              onClick={() => onRemove(id)}
              aria-label={"Remove " + name}
              title={"Remove " + name}
              className="flex h-11 w-10 items-center justify-center rounded-full text-fg-subtle transition-colors hover:text-danger active:scale-[0.94]"
            >
              <XIcon size={14} weight="bold" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Block({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="px-4 py-4">
      <h3 className="t-footnote mb-2.5 flex items-center gap-1.5 font-semibold text-fg-muted">
        {icon}
        {title}
      </h3>
      {children}
    </li>
  );
}

export function LearnedFoodsCard() {
  const { state, updateProfile } = useApp();
  const toast = useToast();
  const profile = state.profile;

  // Hidden until the logs have taught us something (no empty states in Settings).
  if (!profile || profile.likedFoodIds.length === 0) return null;

  const remove = (id: string) => {
    const before = profile.likedFoodIds;
    updateProfile({ likedFoodIds: before.filter((x) => x !== id) });
    track("learned_removed", { kind: "like" });
    toast.show({
      message: foodName(id) + " removed",
      action: { label: "Undo", onClick: () => updateProfile({ likedFoodIds: before }) },
    });
  };

  return (
    <GroupSection
      title="Learned from your logs"
      footer="Foods loved twice show up more often. Foods refused twice rest for a while and appear under Foods to skip."
    >
      <Block icon={<HeartIcon size={16} weight="fill" className="text-ok" aria-hidden />} title="Loves">
        <FoodChips ids={profile.likedFoodIds} onRemove={remove} empty="" />
      </Block>
    </GroupSection>
  );
}
