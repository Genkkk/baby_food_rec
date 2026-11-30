"use client";

/**
 * FavouriteButton: the heart + "Favorite" (brief §4.5). Free for everyone;
 * instant with an Undo toast; favorites show up behind the library's
 * "Favorites" chip. (File and event names keep the original spelling.)
 */

import { HeartIcon } from "@phosphor-icons/react";
import { Button, cn, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";

export function FavouriteButton({ recipeId, block = false }: { recipeId: string; block?: boolean }) {
  const app = useApp();
  const toast = useToast();
  const saved = app.state.savedRecipeIds.includes(recipeId);

  const onTap = () => {
    app.toggleSavedRecipe(recipeId);
    if (!saved) track("favourite_added");
    toast.show({
      message: saved ? "Removed from favorites" : "Added to favorites",
      action: { label: "Undo", onClick: () => app.toggleSavedRecipe(recipeId) },
    });
  };

  return (
    <Button
      variant="secondary"
      size="lg"
      block={block}
      className="px-4"
      aria-label={saved ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={saved}
      onClick={onTap}
      icon={<HeartIcon size={20} weight={saved ? "fill" : "regular"} className={cn(saved && "text-danger")} aria-hidden />}
    >
      {saved ? "Favorited" : "Favorite"}
    </Button>
  );
}
