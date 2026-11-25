"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FoodLookup } from "@/components/explore/food-lookup";
import { Library } from "@/components/explore/library";

/**
 * Explore (§4.5) — the lookup on top, the library below. A deep link
 * /explore?q=<food> (from the landing hero or a food guide) prefills the
 * lookup once on mount; the param is then dropped from the URL so a
 * refresh starts clean.
 */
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
      {/*
        useSearchParams needs a Suspense boundary while the page prerenders;
        the fallback renders the plain lookup so static HTML is complete.
      */}
      <Suspense fallback={<FoodLookup />}>
        <DeepLinkedLookup />
      </Suspense>
      <Library />
    </div>
  );
}

function DeepLinkedLookup() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const q = searchParams.get("q");
  const applied = useRef(false);

  useEffect(() => {
    if (applied.current) return;
    applied.current = true;
    // Read once, then clean the URL — the input owns the query from here.
    if (q !== null && q !== "") {
      router.replace("/explore", { scroll: false });
    }
  }, [q, router]);

  return <FoodLookup initialQuery={q ?? ""} />;
}
