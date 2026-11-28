"use client";

import { BasketIcon } from "@phosphor-icons/react";
import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ButtonLink, List, ListItem, PageHeader, Section } from "@/components/ds";
import { FoodLookup } from "@/components/explore/food-lookup";
import { Library } from "@/components/explore/library";
import { useApp } from "@/lib/app-state";

/**
 * Foods tab (/explore), v5 spec §5 "Foods": search-first. The "Can my baby
 * eat…" lookup opens the screen with instant verdicts, then the pantry entry
 * and the recipe library. A deep link /explore?q=<food> (landing hero, food
 * guides) prefills the lookup once on mount; the param is then dropped from
 * the URL so a refresh starts clean.
 */
export function ExploreScreen() {
  return (
    <div className="pb-4">
      <PageHeader
        title="Foods"
        actions={
          <ButtonLink href="/pantry" variant="secondary" size="sm" icon={<BasketIcon size={18} aria-hidden />}>
            Pantry
          </ButtonLink>
        }
      />
      {/*
        useSearchParams needs a Suspense boundary while the page prerenders;
        the fallback renders the plain lookup so static HTML is complete.
      */}
      <Suspense fallback={<FoodLookup />}>
        <DeepLinkedLookup />
      </Suspense>
      <PantryEntry />
      <Library />
    </div>
  );
}

function PantryEntry() {
  const { state } = useApp();
  const n = state.pantryFoodIds.length;
  return (
    <Section aria-label="Cook from what you have" className="md:max-w-[640px]">
      <List>
        <ListItem
          href="/pantry"
          leading={
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand">
              <BasketIcon size={22} weight="fill" aria-hidden />
            </span>
          }
          title="Cook from what you have"
          subtitle={
            n === 0
              ? "Tick what's in the kitchen and see what you can make"
              : n === 1
                ? "1 food in your pantry"
                : n + " foods in your pantry"
          }
        />
      </List>
    </Section>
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
