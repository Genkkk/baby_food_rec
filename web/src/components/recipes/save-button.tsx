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
        "hud inline-flex items-center gap-2 rounded-lg border px-4 py-2 transition-all no-print " +
        (saved
          ? "border-apricot/50 bg-apricot/10 text-apricot"
          : "border-line-strong bg-white/[0.03] text-text-mid hover:border-apricot/50 hover:text-apricot")
      }
    >
      <span className="font-mono text-sm leading-none">{saved ? "♥" : "♡"}</span>
      {saved ? "SAVED" : "SAVE"}
    </button>
  );
}
