"use client";

/**
 * RecipeDetail (/recipes/[id]) — everything in the data, read-only (§4.5):
 * hero with the personal verdict (engine strings verbatim + source
 * badges), Cook this, favourite (Pro) and "Add to today's table", then
 * ingredients (both units), steps, tips, nutrition chips and the source
 * note. Unknown id → a teaching empty state, never a dead end.
 */

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { Clock, CookingPot, Users } from "lucide-react";
import { RECIPES } from "@/data/recipes";
import { FoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import {
  FOOD_INDEX,
  sourcesForCode,
  sourcesForText,
  sourcesForWarning,
  verdictMessages,
} from "@/components/explore/lookup-engine";
import { SourceBadge } from "@/components/source-badge";
import { SafetyChip } from "@/components/safety/safety-chip";
import { Button, Card, Chip, EmptyState, Row, SectionTitle, Sticker } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { amountFor } from "@/lib/format";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { TEXTURE_LABELS, type Nutrition, type Recipe } from "@/lib/domain/types";
import { AddToToday } from "./add-to-today";
import { FavouriteButton } from "./favourite-button";

export function RecipeDetail() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const recipe = RECIPES.find((r) => r.id === id) ?? null;

  if (!recipe) {
    return (
      <EmptyState
        title="Recipe not found"
        body="This one may have been renamed or is still in the kitchen. The library has plenty more."
        action={
          <Link
            href="/explore"
            className="inline-flex h-11 items-center justify-center rounded-full bg-peach px-4 font-display text-[15px] font-bold text-white shadow-pop transition-all hover:bg-peach-deep"
          >
            Back to the library
          </Link>
        }
      />
    );
  }

  return <RecipeBody recipe={recipe} />;
}

function RecipeBody({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const { state } = useApp();
  const profile = state.profile;

  const verdict = useMemo(() => {
    if (!profile) return null;
    return checkRecipe(recipe, FOOD_INDEX, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    });
  }, [recipe, profile, state.exposures]);

  const totalMin = recipe.prepMin + recipe.cookMin;
  const nutrition: { label: string }[] = nutritionChips(recipe);

  return (
    <div className="flex flex-col gap-5 pb-4">
      <Card className="p-4">
        <div className="flex items-start gap-4">
          <MealArt recipeId={recipe.id} size={96} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
              {recipe.name}
            </h1>
            <Row className="mt-2" gap="gap-1.5">
              <Sticker tone="butter" rotate={-2}>
                Stage {recipe.stage}
              </Sticker>
              <Chip tone="paper">
                <Clock className="h-3 w-3" aria-hidden />
                {totalMin} min
              </Chip>
              <Chip tone="paper">
                <Users className="h-3 w-3" aria-hidden />
                {recipe.servingsPerBatch ? "Makes " + recipe.servingsPerBatch : "1 serving"}
              </Chip>
              {verdict ? <SafetyChip verdict={verdict} /> : null}
            </Row>
            <p className="mt-2 text-[12px] text-cocoa-faint">
              {TEXTURE_LABELS[recipe.texture]} · prep {recipe.prepMin} min · cook {recipe.cookMin} min
            </p>
          </div>
        </div>

        <div className="mt-4">
          {verdict ? (
            <div className="space-y-2">
              {verdictMessages(verdict).map(({ code, message }) => (
                <p key={code + message} className="text-[13px] font-bold leading-relaxed text-berry-deep">
                  {message}
                  <BadgeRow sources={sourcesForCode(code)} />
                </p>
              ))}
              {verdict.warnings.map((warning) => (
                <p key={warning} className="text-[13px] font-bold leading-relaxed text-butter-deep">
                  {warning}
                  <BadgeRow sources={sourcesForWarning(warning)} />
                </p>
              ))}
            </div>
          ) : (
            <Card tone="cream" className="p-3">
              <p className="text-[13px] leading-relaxed text-cocoa-soft">
                Add your baby&rsquo;s birthday and I&rsquo;ll screen this recipe for age, allergens and
                choking rules.{" "}
                <Link href="/onboarding" className="font-bold text-peach-deep underline underline-offset-2">
                  Add birthday
                </Link>
              </p>
            </Card>
          )}
        </div>

        <div className="mt-4 flex items-start gap-2">
          <Button icon={<CookingPot />} onClick={() => router.push("/cook/" + recipe.id)}>
            Cook this
          </Button>
          <FavouriteButton recipeId={recipe.id} />
        </div>
        <div className="mt-3">
          <AddToToday recipe={recipe} />
        </div>
      </Card>

      <section aria-labelledby="ingredients-title">
        <SectionTitle>
          <span id="ingredients-title">Ingredients</span>
        </SectionTitle>
        <Card className="divide-y-2 divide-line p-0">
          {recipe.ingredients.map((ing) => {
            const food = FOOD_INDEX.get(ing.foodId);
            return (
              <div key={ing.foodId} className="flex items-center gap-3 px-4 py-2.5">
                <FoodArt id={ing.foodId} size={28} className="shrink-0" />
                <span className="min-w-0 flex-1 text-[15px] font-bold text-cocoa">
                  {food?.name ?? ing.foodId}
                </span>
                <span className="text-right text-[13px] text-cocoa-soft">
                  {amountFor(ing, profile?.units ?? "us")}
                </span>
              </div>
            );
          })}
        </Card>
      </section>

      <section aria-labelledby="steps-title">
        <SectionTitle>
          <span id="steps-title">Steps</span>
        </SectionTitle>
        <Card className="p-4">
          <ol className="space-y-3">
            {recipe.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-peach-soft font-display text-[14px] font-extrabold text-peach-deep">
                  {i + 1}
                </span>
                <p className="text-[15px] leading-relaxed text-cocoa">{step}</p>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      {recipe.tips && recipe.tips.length > 0 ? (
        <section aria-labelledby="tips-title">
          <SectionTitle>
            <span id="tips-title">Tips</span>
          </SectionTitle>
          <Card tone="butter" className="p-4">
            <ul className="space-y-2">
              {recipe.tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-[14px] leading-relaxed text-cocoa">
                  <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-butter-deep" />
                  {tip}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      {nutrition.length > 0 ? (
        <section aria-labelledby="nutrition-title">
          <SectionTitle>
            <span id="nutrition-title">Nutrition per serving</span>
          </SectionTitle>
          <Row gap="gap-2">
            {nutrition.map((n) => (
              <Chip key={n.label} tone="paper">
                {n.label}
              </Chip>
            ))}
          </Row>
        </section>
      ) : null}

      {recipe.sourceNote ? (
        <section aria-label="Source">
          <p className="text-[13px] leading-relaxed text-cocoa-soft">
            {recipe.sourceNote}
            <BadgeRow sources={sourcesForText(recipe.sourceNote)} />
          </p>
        </section>
      ) : null}
    </div>
  );
}

function BadgeRow({ sources }: { sources: ("AAP" | "NHS" | "FDA" | "WHO" | "LEAP" | "USDA")[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="ml-1.5 inline-flex gap-1 align-middle">
      {sources.map((s) => (
        <SourceBadge key={s} source={s} />
      ))}
    </span>
  );
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10);
}

/** kcal · protein · iron · calcium · omega-3 — only the fields present. */
function nutritionChips(recipe: Recipe): { label: string }[] {
  const n: Partial<Nutrition> = recipe.nutritionPerServing;
  const out: { label: string }[] = [];
  if (n.kcal !== undefined) out.push({ label: num(n.kcal) + " kcal" });
  if (n.proteinG !== undefined) out.push({ label: num(n.proteinG) + " g protein" });
  if (n.ironMg !== undefined) out.push({ label: num(n.ironMg) + " mg iron" });
  if (n.calciumMg !== undefined) out.push({ label: num(n.calciumMg) + " mg calcium" });
  if (n.omega3G !== undefined) out.push({ label: num(n.omega3G) + " g omega-3" });
  return out;
}
