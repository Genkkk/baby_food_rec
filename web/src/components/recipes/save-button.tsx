"use client";

import { useApp } from "@/lib/app-state";

export function SaveButton({ recipeId }: { recipeId: string }) {
  const { state, hydrated, toggleSavedRecipe } = useApp();
  if (!hydrated) return null;
  const saved = state.savedRecipeIds.includes(recipeId);
  return (
    <button
      type="button"
      onClick={() => toggleSavedRecipe(recipeId)}
      aria-pressed={saved}
      className={
        "inline-flex items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] no-print " +
        (saved
          ? "border-rose bg-rose-soft text-rose"
          : "border-line bg-card text-ink-soft hover:border-rose hover:text-rose")
      }
    >
      <span className="text-base leading-none">{saved ? "♥" : "♡"}</span>
      {saved ? "Saved" : "Save"}
    </button>
  );
}
