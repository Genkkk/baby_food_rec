import { FoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import type { MealSlot } from "@/lib/domain/types";
import { cn } from "./cn";

/**
 * Dish: the product's one visual unit. A white plate (seen from above) on a
 * soft slot-coloured halo, with the meal or food art in the well. Food art
 * carries the colour; the UI chrome stays neutral.
 */
export type DishTone = MealSlot | "neutral" | "brand";

const HALO: Record<DishTone, string> = {
  breakfast: "bg-breakfast-soft",
  lunch: "bg-lunch-soft",
  snack: "bg-snack-soft",
  dinner: "bg-dinner-soft",
  neutral: "bg-sunken",
  brand: "bg-brand-soft",
};

export function Dish({
  recipeId,
  foodId,
  size = 72,
  tone = "neutral",
  halo = true,
  title,
  className,
}: {
  recipeId?: string | null;
  foodId?: string | null;
  size?: number;
  tone?: DishTone;
  /** false renders the plate alone (on coloured fields). */
  halo?: boolean;
  /** Accessible name; omit when decorative (the visible title names it). */
  title?: string;
  className?: string;
}) {
  const plate = Math.round(size * (halo ? 0.86 : 1));
  const art = Math.round(plate * 0.8);
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center rounded-full", halo && HALO[tone], className)}
      style={{ width: size, height: size }}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <span
        className="flex items-center justify-center rounded-full bg-surface shadow-[inset_0_0_0_1px_rgba(18,22,20,0.06),inset_0_-3px_8px_rgba(18,22,20,0.05),0_2px_6px_-2px_rgba(18,22,20,0.14)]"
        style={{ width: plate, height: plate }}
      >
        {recipeId ? (
          <MealArt recipeId={recipeId} size={art} onPlate />
        ) : foodId ? (
          <FoodArt id={foodId} size={Math.round(art * 0.92)} />
        ) : (
          <span className="block rounded-full bg-sunken" style={{ width: art * 0.5, height: art * 0.5 }} />
        )}
      </span>
    </span>
  );
}
