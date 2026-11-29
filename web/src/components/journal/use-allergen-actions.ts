"use client";

import { useCallback } from "react";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import type { AllergenGroup } from "@/lib/domain/types";

/**
 * The allergen transitions the Journal and Allergen screens are allowed to
 * make — and nothing else. Every write keeps the two sources of truth in
 * step: the exposure record (status + dates) and `profile.allergenAvoid`,
 * which is what the safety engine's `allergen_match` rule reads (US-24: a
 * reaction must remove the group from *every* surface immediately).
 */
export function useAllergenActions() {
  const { state, introduceAllergen, resolveAllergen, updateProfile } = useApp();

  const markReacted = useCallback(
    (group: AllergenGroup, note?: string) => {
      track("reaction_marked", { group });
      resolveAllergen(group, "reacted", note);
      const avoid = state.profile?.allergenAvoid ?? [];
      if (state.profile && !avoid.includes(group)) {
        updateProfile({ allergenAvoid: [...avoid, group] });
      }
    },
    [state.profile, resolveAllergen, updateProfile],
  );

  const markCleared = useCallback(
    (group: AllergenGroup, note?: string) => {
      const wasReacted = state.exposures.some((e) => e.group === group && e.status === "reacted");
      resolveAllergen(group, "cleared", note);
      const avoid = state.profile?.allergenAvoid ?? [];
      // Only a reaction we logged ourselves comes off the avoid list; an
      // allergy the parent entered in Me stays until they remove it there.
      if (state.profile && wasReacted && avoid.includes(group)) {
        updateProfile({ allergenAvoid: avoid.filter((g) => g !== group) });
      }
    },
    [state.profile, state.exposures, resolveAllergen, updateProfile],
  );

  /** First taste today: the group starts its observation window. */
  const startObserving = useCallback(
    (group: AllergenGroup, date?: string) => {
      track("allergen_introduced", { group });
      introduceAllergen(group, date);
    },
    [introduceAllergen],
  );

  return { markReacted, markCleared, startObserving };
}
