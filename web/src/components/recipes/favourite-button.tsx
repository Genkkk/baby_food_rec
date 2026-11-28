"use client";

/**
 * FavouriteButton: save a recipe (brief §4.5, §9). Favourites are Pro: free
 * users see an inline "Pro" tag on the button and get the paywall sheet on
 * tap, never a silent no-op. Saving is instant with an Undo toast.
 */

import { HeartIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button, cn, useToast } from "@/components/ds";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { useApp } from "@/lib/app-state";

export function FavouriteButton({ recipeId, block = false }: { recipeId: string; block?: boolean }) {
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
    <>
      <Button
        variant="secondary"
        size="lg"
        block={block}
        className="px-4"
        aria-label={saved ? "Remove from favourites" : app.isPro ? "Save to favourites" : "Save to favourites (Pro)"}
        aria-pressed={saved}
        onClick={onTap}
        icon={<HeartIcon size={20} weight={saved ? "fill" : "regular"} className={cn(saved && "text-danger")} aria-hidden />}
      >
        {saved ? "Saved" : "Save"}
        {!app.isPro ? (
          <span aria-hidden className="rounded-full bg-brand-soft px-2 py-px text-[12px] font-semibold text-brand-fg">
            Pro
          </span>
        ) : null}
      </Button>
      <PaywallSheet open={paywall} onClose={() => setPaywall(false)} reason="Saved favourite recipes are part of Pro." />
    </>
  );
}
