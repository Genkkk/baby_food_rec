"use client";

/**
 * HeroLookup (TT-18) — the "Can baby eat…?" box right in the landing hero.
 * Type a food, get FoodArt suggestions, tap one to land in Explore with the
 * query pre-filled (/explore?q=). No profile is needed to ask.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { FoodArt } from "@/components/food-art/food-art";
import { TextInput } from "@/components/ui";
import { searchFoods } from "@/components/explore/lookup-engine";
import { track } from "@/lib/track";

export function HeroLookup() {
  const [query, setQuery] = useState("");
  const suggestions = useMemo(() => searchFoods(query), [query]);

  return (
    <div className="mx-auto mt-4 w-full max-w-md text-left">
      <TextInput
        aria-label="Can baby eat"
        placeholder="Can baby eat…? strawberries, salmon, honey"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim() !== "" && suggestions.length > 0 ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {suggestions.map((food) => (
            <Link
              key={food.id}
              href={"/explore?q=" + encodeURIComponent(food.name)}
              onClick={() => track("lookup", { surface: "landing" })}
              className="flex w-[76px] shrink-0 flex-col items-center gap-0.5 rounded-card border-2 border-line bg-cream px-1 py-1.5 transition-colors hover:border-peach focus-visible:border-peach focus-visible:outline-none"
            >
              <FoodArt id={food.id} size={40} />
              <span className="line-clamp-2 text-center text-[11px] font-bold leading-tight text-cocoa">
                {food.name}
              </span>
            </Link>
          ))}
        </div>
      ) : null}
      {query.trim() !== "" && suggestions.length === 0 ? (
        <p className="mt-2 text-center text-[12px] text-cocoa-faint">
          No food by that name yet — ask in the app and Pip will help.
        </p>
      ) : null}
    </div>
  );
}
