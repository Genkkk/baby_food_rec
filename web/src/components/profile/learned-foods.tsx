"use client";

/**
 * Me §4.7: "What Pip has learned": liked/disliked food ids as removable
 * chips with FoodArt, editable in place (brief principle 5).
 */

import { FoodArt } from "@/components/food-art/food-art";
import { GroupSection } from "./settings-row";
import { foodIndex } from "@/data/foods";
import { useApp } from "@/lib/app-state";

function FoodChipRow({
  ids,
  tone,
  onRemove,
}: {
  ids: string[];
  tone: "mint" | "berry";
  onRemove: (id: string) => void;
}) {
  const index = foodIndex();
  if (ids.length === 0) {
    return <p className="text-[14px] text-cocoa-faint">Nothing yet. Log a few meals and Pip will notice.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => {
        const name = index.get(id)?.name ?? id;
        return (
          <span
            key={id}
            className={
              "inline-flex items-center gap-1.5 rounded-full py-1 pl-1 pr-1 text-[13px] font-bold " +
              (tone === "mint" ? "bg-mint-soft text-mint-deep" : "bg-berry-soft text-berry-deep")
            }
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper">
              <FoodArt id={id} size={20} />
            </span>
            <span className="max-w-[140px] truncate">{name}</span>
            <button
              type="button"
              onClick={() => onRemove(id)}
              aria-label={"Remove " + name}
              className="-my-2 flex h-11 w-11 items-center justify-center rounded-full text-cocoa-soft transition-colors hover:text-berry-deep"
            >
              <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </span>
        );
      })}
    </div>
  );
}

export function LearnedFoodsCard() {
  const { state, updateProfile } = useApp();
  const profile = state.profile;

  if (!profile) return null;

  return (
    <GroupSection
      title="What Pip knows"
      footer="Pip learns from your meal logs: loved twice becomes a favourite, refused twice gets a rest. Remove anything that looks wrong."
    >
      <section className="px-4 py-4">
        <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-bold text-mint-deep">
          <span aria-hidden className="h-2 w-2 rounded-full bg-mint-deep" />
          Loves
        </h3>
        <FoodChipRow
          tone="mint"
          ids={profile.likedFoodIds}
          onRemove={(id) => updateProfile({ likedFoodIds: profile.likedFoodIds.filter((x) => x !== id) })}
        />
      </section>
      <section className="px-4 py-4">
        <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-bold text-berry-deep">
          <span aria-hidden className="h-2 w-2 rounded-full bg-berry" />
          Not a fan of
        </h3>
        <FoodChipRow
          tone="berry"
          ids={profile.dislikedFoodIds}
          onRemove={(id) => updateProfile({ dislikedFoodIds: profile.dislikedFoodIds.filter((x) => x !== id) })}
        />
      </section>
    </GroupSection>
  );
}
