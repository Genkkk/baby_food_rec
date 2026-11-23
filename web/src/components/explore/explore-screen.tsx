"use client";

import { FoodLookup } from "@/components/explore/food-lookup";
import { Library } from "@/components/explore/library";

export function ExploreScreen() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">
          Explore
        </h1>
        <p className="mt-0.5 text-[15px] text-cocoa-soft">
          Look a food up, browse the library, peek at a recipe.
        </p>
      </div>
      <FoodLookup />
      <Library />
    </div>
  );
}
