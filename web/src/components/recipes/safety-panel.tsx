"use client";

import Link from "next/link";
import { FOODS } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { SourceBadge } from "@/components/source-badge";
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
    return <div className="panel animate-pulse rounded-2xl p-5">&nbsp;</div>;
  }

  if (!profile) {
    return (
      <div className="panel rounded-2xl p-5">
        <p className="text-sm text-text-mid">
          <ShieldCheck className="mr-2 inline h-4 w-4 text-lime" aria-hidden />
          <Link href="/onboarding" className="ulink text-lime">Set up your baby</Link> to see
          whether this recipe fits their exact age and allergies.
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
      <div
        className="panel-raised rounded-2xl border-berry/40 p-6"
        data-testid="safety-blocked"
      >
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-berry/40 bg-berry/10">
            <ShieldAlert className="h-5 w-5 text-berry" aria-hidden />
          </span>
          <div>
            <p className="hud text-berry">Blocked for {profile.name} · {age} mo</p>
            <ul className="mt-3 space-y-2">
              {verdict.messages.map((m) => (
                <li key={m} className="text-sm font-semibold leading-relaxed text-text-hi">
                  <span className="font-mono text-xs text-berry mr-2" aria-hidden>BLK</span>
                  {m}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-text-low">
              Hard rules from published guidance — excluded from all plans automatically.
              <SourceBadge source="AAP" />
              <SourceBadge source="NHS" />
              <SourceBadge source="FDA" />
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="panel-raised rounded-2xl border-mint/30 p-6"
      data-testid="safety-ok"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-mint/40 bg-mint/10">
          <ShieldCheck className="h-5 w-5 text-mint" aria-hidden />
        </span>
        <div>
          <p className="hud text-mint">Cleared for {profile.name} · {age} mo</p>
          {verdict.warnings.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {verdict.warnings.map((w) => (
                <li key={w} className="text-[13px] font-medium leading-relaxed text-apricot">
                  <span className="font-mono text-xs mr-2" aria-hidden>NB</span>
                  {w}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13px] text-text-mid">
              No allergens or redlines flagged for this profile.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
