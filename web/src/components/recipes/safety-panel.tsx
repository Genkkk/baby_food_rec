"use client";

import Link from "next/link";
import { Card } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { FOODS } from "@/data/foods";
import type { Recipe } from "@/lib/domain/types";
import { ShieldAlert, ShieldCheck } from "lucide-react";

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
    return <Card className="animate-pulse border-dashed">Checking…</Card>;
  }

  if (!profile) {
    return (
      <Card className="border-2 border-dashed border-ink/15 bg-cream-deep/40">
        <p className="text-sm text-ink-soft">
          <ShieldCheck className="mr-1.5 inline h-4 w-4 text-forest" aria-hidden />
          <Link href="/onboarding">Set up your baby</Link> to see whether this
          recipe fits their exact age and allergies.
        </p>
      </Card>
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
      <Card className="border-berry/40 bg-berry-soft/50" data-testid="safety-blocked">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-berry" aria-hidden />
          <div>
            <h2 className="font-display text-lg font-semibold text-berry">
              Not for {profile.name} right now
            </h2>
            <ul className="mt-2 space-y-1.5">
              {verdict.messages.map((m) => (
                <li key={m} className="text-sm font-semibold leading-relaxed text-berry">
                  · {m}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-ink-soft">
              Hard rules from published guidance — this recipe is excluded from
              all plans automatically. <SourceBadge source="AAP" />{" "}
              <SourceBadge source="NHS" /> <SourceBadge source="FDA" />
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="border-forest/30 bg-sage-soft/40" data-testid="safety-ok">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-forest" aria-hidden />
        <div>
          <h2 className="font-display text-lg font-semibold text-forest">
            Safe for {profile.name} ({age} months)
          </h2>
          {verdict.warnings.length > 0 ? (
            <ul className="mt-1.5 space-y-1">
              {verdict.warnings.map((w) => (
                <li key={w} className="text-[13px] font-semibold leading-relaxed text-[#7a5410]">
                  · {w}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-[13px] text-forest/80">
              No allergens or redlines flagged for this profile.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
