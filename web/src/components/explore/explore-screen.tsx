"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ds";
import { FoodLookup } from "@/components/explore/food-lookup";
import { Library } from "@/components/explore/library";
import { PantryBlock } from "@/components/pantry/pantry-block";

/**
 * Foods tab (/explore): search-first. The "Can my baby eat…" lookup opens
 * the screen with instant verdicts, then "Cook from what you have" (the
 * pantry, #pantry) and the recipe library. A deep link /explore?q=<food>
 * (landing hero, food guides) prefills the lookup once on mount; the param
 * is then dropped from the URL so a refresh starts clean.
 */
export function ExploreScreen() {
  return (
    <div className="pb-4">
      <PageHeader title="Foods" />
      {/*
        useSearchParams needs a Suspense boundary while the page prerenders;
        the fallback renders the plain lookup so static HTML is complete.
      */}
      <Suspense fallback={<FoodLookup />}>
        <DeepLinkedLookup />
      </Suspense>
      <PantryBlock />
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
    // Read once, then clean the URL: the input owns the query from here.
    if (q !== null && q !== "") {
      router.replace("/explore", { scroll: false });
    }
  }, [q, router]);

  return <FoodLookup initialQuery={q ?? ""} />;
}
