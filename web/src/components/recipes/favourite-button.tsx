"use client";

/**
 * FavouriteButton — the heart on the recipe hero (brief §4.5, §9).
 * Favourites are Pro: free users get a small "Pro" sticker and the
 * paywall sheet on tap, never a silent no-op.
 */

import { Heart } from "lucide-react";
import { useState } from "react";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { IconButton, Sticker } from "@/components/ui";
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
        <Sticker tone="lilac" rotate={3} className="absolute -right-3 -top-2 origin-center scale-90">
          Pro
        </Sticker>
      ) : null}
      <PaywallSheet
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="Saved favourite recipes are part of Pro."
      />
    </div>
  );
}
