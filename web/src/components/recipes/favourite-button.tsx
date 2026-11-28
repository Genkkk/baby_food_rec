"use client";

/**
 * FavouriteButton — the heart on the recipe hero (brief §4.5, §9).
 * Favourites are Pro: free users get a small "Pro" sticker and the
 * paywall sheet on tap, never a silent no-op.
 */

import { Heart } from "lucide-react";
import { useState } from "react";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { IconButton } from "@/components/ui";
import { useApp } from "@/lib/app-state";

export function FavouriteButton({ recipeId }: { recipeId: string }) {
  const app = useApp();
  const [paywall, setPaywall] = useState(false);
  const saved = app.state.savedRecipeIds.includes(recipeId);

  const onTap = () => {
    if (app.isPro) {
      app.toggleSavedRecipe(recipeId);
    } else {
      setPaywall(true);
    }
  };

  return (
    <div className="relative inline-flex flex-col items-center">
      <IconButton
        label={saved ? "Remove from favourites" : "Save to favourites"}
        tone={saved ? "berry" : "secondary"}
        onClick={onTap}
      >
        <Heart className={saved ? "h-5 w-5 fill-current" : "h-5 w-5"} aria-hidden />
      </IconButton>
      {!app.isPro ? (
        <span className="pointer-events-none absolute -right-1 -top-1 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-butter">
          Pro
        </span>
      ) : null}
      <PaywallSheet
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="Saved favourite recipes are part of Pro."
      />
    </div>
  );
}
