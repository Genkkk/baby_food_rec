"use client";

import Link from "next/link";
import { FOODS } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { SourceBadge } from "@/components/source-badge";
import type { Recipe } from "@/lib/domain/types";
import { DIET_STYLE_LABELS } from "@/lib/domain/types";

function foodIndexLite() {
  return new Map(FOODS.map((f) => [f.id, f]));
}

/** Mirrors the planner's diet filter so the detail page explains diet blocks. */
function dietBlockReason(recipe: Recipe, style: keyof typeof DIET_STYLE_LABELS): string | null {
  if (style === "none") return null;
  const foods = foodIndexLite();
  const ings = recipe.ingredients.map((i) => foods.get(i.foodId)).filter(Boolean);
  const has = (pred: (f: NonNullable<(typeof ings)[number]>) => boolean) => ings.some((f) => f && pred(f));
  const meat = has((f) => f.category === "meat");
  const fish = has((f) => f.category === "fish");
  const dairy = has((f) => f.category === "dairy");
  const egg = has((f) => f.category === "egg");
  const pork = recipe.ingredients.some((i) => ["pork", "bacon", "ham", "sausage"].includes(i.foodId));
  const shell = has((f) => f.allergenGroup === "shellfish");
  const gluten = has((f) => f.allergenGroup === "wheat");
  const why =
    style === "vegetarian" && (meat || fish) ? "it contains meat or fish"
    : style === "vegan" && (meat || fish || dairy || egg) ? "it contains animal products"
    : style === "pescatarian" && meat ? "it contains meat"
    : style === "halal" && pork ? "it contains pork"
    : style === "kosher" && (pork || shell || (meat && dairy)) ? "it doesn't meet kosher rules"
    : style === "gluten_free" && gluten ? "it contains wheat (gluten)"
    : null;
  return why;
}

/**
 * Live verdict for THIS baby: runs the same safety engine the planner uses,
 * so what you see here is exactly why a recipe would or wouldn't be planned.
 * Diet-style blocks (US-15) are shown distinctly from hard safety blocks —
 * they're a family choice, not a redline.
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
          <span className="text-2xl" aria-hidden>⏸️</span>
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
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
              Hard rules from published guidance — this recipe is kept out of
              all plans automatically.
              <SourceBadge source="AAP" /> <SourceBadge source="NHS" /> <SourceBadge source="FDA" />
            </p>
          </div>
        </div>
      </div>
    );
  }

  const dietWhy = dietBlockReason(recipe, profile.dietStyle);
  // Choking shape rules (US-19): surface the verbatim shapeRule for any
  // shape-rule food so parents get the exact cut.
  const shapeRules = recipe.ingredients
    .map((i) => foods.get(i.foodId))
    .filter((f): f is NonNullable<typeof f> => !!f && f.chokingHazard !== "none" && !!f.shapeRule)
    .map((f) => ({ name: f.name, rule: f.shapeRule as string, hazard: f.chokingHazard }));

  return (
    <div className="space-y-3" data-testid="safety-ok">
      <div className="card border-sage/50 bg-sage-soft/60 p-5">
        <div className="flex items-start gap-3">
          <span className="text-2xl" aria-hidden>✅</span>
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
              <p className="mt-1 text-[13px] text-ink-soft">No allergens or redlines flagged for this profile.</p>
            )}
          </div>
        </div>
      </div>

      {dietWhy && (
        <div className="card border-sky/40 bg-sky-soft/50 p-5" data-testid="diet-blocked">
          <div className="flex items-start gap-3">
            <span className="text-2xl" aria-hidden>🏡</span>
            <div>
              <h2 className="font-display text-lg font-bold text-sky-deep">
                Outside your {DIET_STYLE_LABELS[profile.dietStyle].toLowerCase()} rule
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                Safety-wise this is fine for {profile.name} — but {dietWhy}, so the planner skips it.
                Change the rule in{" "}
                <Link href="/settings" className="squiggle font-bold text-ink">Settings</Link> if that&apos;s changed.
              </p>
            </div>
          </div>
        </div>
      )}

      {shapeRules.length > 0 && (
        <div className="card border-peach/50 bg-peach-soft/50 p-5" data-testid="shape-rules">
          <h2 className="font-display text-lg font-bold text-peach-deep">How to cut it safely</h2>
          <ul className="mt-2 space-y-2">
            {shapeRules.map((s) => (
              <li key={s.name} className="text-[13px] leading-relaxed text-ink">
                <strong>{s.name}:</strong> {s.rule}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-soft"><SourceBadge source="NHS" /> Choking shape guidance</p>
        </div>
      )}
    </div>
  );
}
