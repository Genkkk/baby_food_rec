"use client";

import { Heart } from "lucide-react";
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
      className={"inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors no-print " + (saved ? "border-berry/40 bg-berry-soft text-berry" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft hover:text-ink")}
    >
      <Heart className={"h-3.5 w-3.5 " + (saved ? "fill-current" : "")} aria-hidden />
      {saved ? "Saved" : "Save"}
    </button>
  );
}
