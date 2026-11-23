"use client";

import Link from "next/link";
import { FOODS } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { SourceBadge } from "@/components/source-badge";
import type { Recipe } from "@/lib/domain/types";

function foodIndexLite() {
  return new Map(FOODS.map((f) => [f.id, f]));
}

/**
 * Live verdict for THIS baby: runs the same safety engine the planner uses,
 * so what you see here is exactly why a recipe would or wouldn't be planned.
 */
export function RecipeSafetyPanel({ recipe }: { recipe: Recipe }) {
  const { state, hydrated } = useApp();
  const profile = state.profile;

  if (!hydrated) {
    return <div className="card animate-pulse p-5">&nbsp;</div>;
  }

  if (!profile) {
    return (
      <div className="card border-dashed bg-card-soft p-5">
        <p className="text-sm text-ink-soft">
          🛡️ <Link href="/onboarding" className="squiggle font-bold text-ink">Set up your baby</Link> to
          see whether this recipe fits their exact age and allergies.
        </p>
      </div>
    );
  }

  const foods = foodIndexLite();
  const age = ageInMonths(profile.birthDate);
  const verdict = checkRecipe(recipe, foods, {
    ageMonths: age,
    profile: { allergenAvoid: profile.allergenAvoid },
    exposures: state.exposures,
  });

  if (verdict.blocked) {
    return (
      <div className="card border-rose/50 bg-rose-soft/60 p-5" data-testid="safety-blocked">
        <div className="flex items-start gap-3">
          <span className="text-2xl">⏸️</span>
          <div>
            <h2 className="font-display text-lg font-bold text-rose">
              Not for {profile.name} just yet
            </h2>
            <ul className="mt-2 space-y-1.5">
              {verdict.messages.map((m) => (
                <li key={m} className="text-sm font-semibold leading-relaxed text-ink">
                  · {m}
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-soft">
              Hard rules from published guidance — this recipe is kept out of
              all plans automatically. <SourceBadge source="AAP" />{" "}
              <SourceBadge source="NHS" /> <SourceBadge source="FDA" />
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card border-sage/50 bg-sage-soft/60 p-5" data-testid="safety-ok">
      <div className="flex items-start gap-3">
        <span className="text-2xl">✅</span>
        <div>
          <h2 className="font-display text-lg font-bold text-sage-deep">
            Safe for {profile.name} ({age} months)
          </h2>
          {verdict.warnings.length > 0 ? (
            <ul className="mt-1.5 space-y-1">
              {verdict.warnings.map((w) => (
                <li key={w} className="text-[13px] font-semibold leading-relaxed text-honey-deep">
                  · {w}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-[13px] text-ink-soft">
              No allergens or redlines flagged for this profile.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
