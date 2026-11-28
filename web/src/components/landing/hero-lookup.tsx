"use client";

/**
 * HeroLookup (TT-18): the "Can baby eat…?" box right in the landing hero.
 * Type a food, get plate suggestions, tap one to land in Explore with the
 * query pre-filled (/explore?q=). No profile is needed to ask.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { FoodArt } from "@/components/food-art/food-art";
import { Plate } from "@/components/ui";
import { searchFoods } from "@/components/explore/lookup-engine";
import { track } from "@/lib/track";

export function HeroLookup() {
  const [query, setQuery] = useState("");
  const suggestions = useMemo(() => searchFoods(query), [query]);

  return (
    <div className="mt-7 w-full max-w-md">
      <label className="group flex h-16 items-center gap-3 rounded-full bg-paper pl-5 pr-2 shadow-float ring-1 ring-line transition-shadow focus-within:ring-2 focus-within:ring-peach">
        <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 shrink-0 text-cocoa-faint" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.2-4.2" />
        </svg>
        <input
          aria-label="Can baby eat"
          placeholder="Can baby eat…? strawberries, honey"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] text-cocoa placeholder:text-cocoa-faint focus:outline-none focus-visible:outline-none"
        />
      </label>
      {query.trim() !== "" && suggestions.length > 0 ? (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
          {suggestions.map((food) => (
            <Link
              key={food.id}
              href={"/explore?q=" + encodeURIComponent(food.name)}
              onClick={() => track("lookup", { surface: "landing" })}
              className="group flex w-[80px] shrink-0 flex-col items-center gap-1.5 rounded-card py-1 animate-pop-in"
            >
              <Plate size={60}>
                <FoodArt id={food.id} size={38} />
              </Plate>
              <span className="line-clamp-2 text-center text-[12px] font-semibold leading-tight text-cocoa group-hover:text-peach-deep">
                {food.name}
              </span>
            </Link>
          ))}
        </div>
      ) : null}
      {query.trim() !== "" && suggestions.length === 0 ? (
        <p className="mt-3 pl-5 text-[13px] text-cocoa-faint">
          No food by that name yet. Ask in the app and Pip will help.
        </p>
      ) : null}
    </div>
  );
}
