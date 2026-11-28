"use client";

/**
 * FavouriteButton: the heart on the recipe page (brief §4.5, §9).
 * Favourites are Pro: free users see a small "Pro" tag and get the paywall
 * sheet on tap, never a silent no-op. Saving is instant with an Undo toast.
 */

import { HeartIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { IconButton, cn, useToast } from "@/components/ds";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { useApp } from "@/lib/app-state";

export function FavouriteButton({ recipeId }: { recipeId: string }) {
  const app = useApp();
  const toast = useToast();
  const [paywall, setPaywall] = useState(false);
  const saved = app.state.savedRecipeIds.includes(recipeId);

  const onTap = () => {
    if (!app.isPro) {
      setPaywall(true);
      return;
    }
    app.toggleSavedRecipe(recipeId);
    toast.show({
      message: saved ? "Removed from saved" : "Saved to your recipes",
      action: { label: "Undo", onClick: () => app.toggleSavedRecipe(recipeId) },
    });
  };

  return (
    <div className="relative inline-flex">
      <IconButton
        label={saved ? "Remove from favourites" : app.isPro ? "Save to favourites" : "Save to favourites (Pro)"}
        aria-pressed={saved}
        variant="plain"
        onClick={onTap}
        className={cn(saved && "text-danger")}
      >
        <HeartIcon size={24} weight={saved ? "fill" : "regular"} aria-hidden />
      </IconButton>
      {!app.isPro ? (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-0.5 top-0 rounded-full bg-fg px-1.5 py-px text-[10px] font-semibold leading-[14px] text-fg-inverse"
        >
          Pro
        </span>
      ) : null}
      <PaywallSheet open={paywall} onClose={() => setPaywall(false)} reason="Saved favourite recipes are part of Pro." />
    </div>
  );
}
