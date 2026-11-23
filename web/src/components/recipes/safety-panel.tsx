"use client";

import Link from "next/link";
import { FOODS } from "@/data/foods";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { useApp } from "@/lib/app-state";
import { SourceBadge } from "@/components/source-badge";
import type { Recipe } from "@/lib/domain/types";
import { DIET_STYLE_LABELS } from "@/lib/domain/types";
import { ShieldCheck, ShieldAlert, Utensils, Scissors } from "lucide-react";

function foodIndexLite() {
  return new Map(FOODS.map((f) => [f.id, f]));
}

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
  if (style === "vegetarian" && (meat || fish)) return "it contains meat or fish";
  if (style === "vegan" && (meat || fish || dairy || egg)) return "it contains animal products";
  if (style === "pescatarian" && meat) return "it contains meat";
  if (style === "halal" && pork) return "it contains pork";
  if (style === "kosher" && (pork || shell || (meat && dairy))) return "it does not meet kosher rules";
  if (style === "gluten_free" && gluten) return "it contains wheat";
  return null;
}

export function RecipeSafetyPanel({ recipe }: { recipe: Recipe }) {
  const { state, hydrated } = useApp();
  const profile = state.profile;

  if (!hydrated) return <div className="card animate-pulse p-4">&nbsp;</div>;

  if (!profile) {
    return (
      <div className="card-flat border-dashed bg-card-soft p-4 text-sm text-ink-soft">
        <Link href="/onboarding" className="font-medium text-ink underline underline-offset-2">Set up your baby</Link> to see whether this recipe fits their age and allergies.
      </div>
    );
  }

  const foods = foodIndexLite();
  const age = ageInMonths(profile.birthDate);
  const verdict = checkRecipe(recipe, foods, { ageMonths: age, profile: { allergenAvoid: profile.allergenAvoid }, exposures: state.exposures });

  if (verdict.blocked) {
    return (
      <div className="card border-berry/40 bg-berry-soft/50 p-4" data-testid="safety-blocked">
        <div className="flex gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-berry" aria-hidden />
          <div>
            <h2 className="font-semibold text-berry">Not for {profile.name} yet</h2>
            <ul className="mt-1.5 space-y-1">
              {verdict.messages.map((m) => <li key={m} className="text-sm text-ink">{m}</li>)}
            </ul>
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
              Hard rules from published guidance. Kept out of all plans automatically.
              <SourceBadge source="AAP" /> <SourceBadge source="NHS" /> <SourceBadge source="FDA" />
            </p>
          </div>
        </div>
      </div>
    );
  }

  const dietWhy = dietBlockReason(recipe, profile.dietStyle);
  const shapeRules = recipe.ingredients
    .map((i) => foods.get(i.foodId))
    .filter((f): f is NonNullable<typeof f> => !!f && f.chokingHazard !== "none" && !!f.shapeRule)
    .map((f) => ({ name: f.name, rule: f.shapeRule as string }));

  return (
    <div className="space-y-3" data-testid="safety-ok">
      <div className="card border-sage/40 bg-sage-soft/50 p-4">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sage-deep" aria-hidden />
          <div>
            <h2 className="font-semibold text-sage-deep">Safe for {profile.name}, {age} months</h2>
            {verdict.warnings.length > 0 ? (
              <ul className="mt-1.5 space-y-1">
                {verdict.warnings.map((w) => <li key={w} className="text-[13px] text-amber-deep">{w}</li>)}
              </ul>
            ) : (
              <p className="mt-1 text-[13px] text-ink-soft">No allergens or redlines flagged for this profile.</p>
            )}
          </div>
        </div>
      </div>

      {dietWhy && (
        <div className="card border-sky/30 bg-sky-soft/50 p-4" data-testid="diet-blocked">
          <div className="flex gap-3">
            <Utensils className="mt-0.5 h-5 w-5 shrink-0 text-sky" aria-hidden />
            <div>
              <h2 className="font-semibold text-sky">Outside your {DIET_STYLE_LABELS[profile.dietStyle].toLowerCase()} rule</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                Safety-wise this is fine for {profile.name}, but {dietWhy}, so the planner skips it.
                Change the rule in <Link href="/settings" className="font-medium text-ink underline underline-offset-2">Settings</Link> if that has changed.
              </p>
            </div>
          </div>
        </div>
      )}

      {shapeRules.length > 0 && (
        <div className="card border-amber/40 bg-amber-soft/40 p-4" data-testid="shape-rules">
          <h2 className="flex items-center gap-2 font-semibold text-amber-deep"><Scissors className="h-4 w-4" aria-hidden />How to cut it safely</h2>
          <ul className="mt-2 space-y-2">
            {shapeRules.map((s) => <li key={s.name} className="text-[13px] leading-relaxed text-ink"><span className="font-medium">{s.name}.</span> {s.rule}</li>)}
          </ul>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-soft"><SourceBadge source="NHS" /> Choking shape guidance</p>
        </div>
      )}
    </div>
  );
}
