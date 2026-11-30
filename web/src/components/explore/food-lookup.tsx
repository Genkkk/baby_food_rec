"use client";

/**
 * FoodLookup: "Can my baby eat…" (v5 spec §5 Foods, brief §4.5).
 *
 * Answer first: every row already carries THIS baby's verdict from the
 * safety engine (age, avoid list and hard redlines), before anyone taps.
 * Tapping a row opens the full answer with the engine's strings verbatim in
 * Callouts and the guidance-source badges beside each line. No birthday yet
 * means a nudge to add one, never a generic guess.
 */

import { ArrowRightIcon, CaretRightIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  ButtonLink,
  Callout,
  Chip,
  Dish,
  IconButton,
  List,
  ListItem,
  Panel,
  SearchField,
  type BadgeTone,
} from "@/components/ds";
import { ChipRail } from "./chip-rail";
import { CheckedAgainst } from "@/components/safety/checked-against";
import type { SourceKey } from "@/components/source-badge";
import { FOODS } from "@/data/foods";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import type { SafetyContext } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { CATEGORY_LABELS, type Food, type FoodCategory } from "@/lib/domain/types";
import {
  answerFor,
  searchFoods,
  sourcesForCode,
  sourcesForWarning,
  verdictMessages,
  type LookupAnswer,
} from "./lookup-engine";

/** The questions parents ask most: answered before anyone types. */
const POPULAR = ["honey", "egg", "peanut-butter", "strawberry", "grape", "salmon", "avocado"];

/** Category chips, in the order parents reach for them; empty groups drop out. */
const CATEGORY_ORDER: FoodCategory[] = [
  "fruit",
  "vegetable",
  "grain",
  "meat",
  "fish",
  "egg",
  "dairy",
  "legume",
  "nut_seed",
  "fat_oil",
  "herb_spice",
  "pantry",
];

/** Rows shown for a category before "Show all". */
const CATEGORY_PAGE = 8;

/** Badge copy and tone for one verdict (sentence case, no dashes). */
export function verdictBadge(answer: LookupAnswer, food: Food): { label: string; tone: BadgeTone } {
  switch (answer.kind) {
    case "yes":
      return { label: "Yes, from " + food.minAgeMonths + " months", tone: "ok" };
    case "not_yet":
      return { label: "Not yet, starts at " + food.minAgeMonths + " months", tone: "info" };
    case "avoided":
      return { label: answer.headline, tone: "danger" };
    case "redline":
      return { label: answer.headline, tone: "danger" };
  }
}

/** Choking-shape guidance for one food (null when the food has none). */
export function shapeGuidanceFor(food: Food): string | null {
  if (food.chokingHazard === "age_shape_rule" && food.shapeRule) return food.shapeRule;
  if (food.chokingHazard === "needs_processing") {
    return food.name + " must be fully puréed, mashed or spread thin. Never serve it whole or in a thick glob.";
  }
  return null;
}

/**
 * False on the first (hydrating) render, true after mount. This block sits
 * in a Suspense boundary that can hydrate after the app state has loaded
 * from storage; rendering the stored profile in that first pass would not
 * match the server HTML (which never has a profile).
 */
function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

function useSafetyContext(): SafetyContext | null {
  const { state } = useApp();
  const mounted = useMounted();
  const profile = mounted ? state.profile : null;
  return useMemo(() => {
    if (!profile) return null;
    return {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    };
  }, [profile, state.exposures]);
}

export function FoodLookup({ initialQuery = "" }: { initialQuery?: string }) {
  const { state } = useApp();
  const ctx = useSafetyContext();
  const mounted = useMounted();
  const babyName = (mounted && state.profile?.name?.trim()) || "";
  const question = "Can " + (babyName || "my baby") + " eat…";

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<FoodCategory | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const categories = useMemo(
    () => CATEGORY_ORDER.filter((c) => FOODS.some((f) => f.category === c)),
    [],
  );
  const popular = useMemo(
    () => POPULAR.map((id) => FOODS.find((f) => f.id === id)).filter((f): f is Food => Boolean(f)),
    [],
  );

  const results: Food[] = useMemo(() => {
    if (category !== null) {
      return FOODS.filter((f) => f.category === category && (q === "" || f.name.toLowerCase().includes(q)));
    }
    if (q === "") return popular;
    return searchFoods(query, 8);
  }, [category, q, query, popular]);

  const selected = selectedId !== null ? FOODS.find((f) => f.id === selectedId) ?? null : null;
  const capped = category !== null && !showAll && q === "" ? results.slice(0, CATEGORY_PAGE) : results;
  const listTitle =
    category !== null ? CATEGORY_LABELS[category] : q === "" ? "Most asked" : results.length === 1 ? "1 match" : results.length + " matches";

  // Desktop shows an answer from the start (the first row), so the right
  // column is never empty; on phones the answer only opens on a tap.
  const preview = selected ?? capped[0] ?? null;

  return (
    <section aria-label="Food lookup">
      <h2 aria-hidden className="t-headline mb-3 text-fg">
        {question}
      </h2>
      <div className="grid grid-cols-1 items-start gap-x-6 md:grid-cols-2">
        <div className={selected ? "max-md:hidden md:contents" : "md:contents"}>
          <div className="min-w-0 md:col-start-1">
            <SearchField
              label={question}
              icon={<MagnifyingGlassIcon size={20} aria-hidden />}
              autoComplete="off"
              placeholder="Strawberries, salmon, honey"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedId(null);
              }}
            />
            <ChipRail label="Food groups" className="mt-3">
              {categories.map((c) => (
                <Chip
                  key={c}
                  selected={category === c}
                  onClick={() => {
                    setCategory(category === c ? null : c);
                    setShowAll(false);
                    setSelectedId(null);
                  }}
                >
                  {CATEGORY_LABELS[c]}
                </Chip>
              ))}
            </ChipRail>
            <div className="mt-4">
              {results.length === 0 ? (
                <Panel tone="sunken" className="t-callout text-fg-muted">
                  No food by that name yet. Try &ldquo;banana&rdquo;, &ldquo;salmon&rdquo; or &ldquo;yogurt&rdquo;.
                </Panel>
              ) : (
                <>
                  <p className="t-footnote mb-2 px-1 font-semibold text-fg-subtle">{listTitle}</p>
                  <List label="Foods">
                    {capped.map((food) => (
                      <FoodRow
                        key={food.id}
                        food={food}
                        ctx={ctx}
                        selected={food.id === preview?.id}
                        onPick={() => setSelectedId(food.id)}
                      />
                    ))}
                  </List>
                  {capped.length < results.length ? (
                    <button
                      type="button"
                      onClick={() => setShowAll(true)}
                      className="t-footnote mt-1 inline-flex min-h-11 items-center px-1 font-semibold text-brand-fg hover:underline"
                    >
                      Show all {results.length} {category !== null ? CATEGORY_LABELS[category].toLowerCase() : "foods"}
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
        <div className={(selected ? "" : "max-md:hidden ") + "min-w-0 md:sticky md:top-8 md:col-start-2 md:row-start-1"}>
          {selected ? (
            <AnswerPanel food={selected} ctx={ctx} onClose={() => setSelectedId(null)} />
          ) : preview ? (
            <AnswerPanel food={preview} ctx={ctx} preview />
          ) : null}
        </div>
      </div>
    </section>
  );
}

function FoodRow({ food, ctx, selected, onPick }: { food: Food; ctx: SafetyContext | null; selected?: boolean; onPick: () => void }) {
  const badge = useMemo(() => {
    if (!ctx) return { label: "From " + food.minAgeMonths + " months", tone: "neutral" as BadgeTone };
    return verdictBadge(answerFor(food, ctx), food);
  }, [food, ctx]);
  return (
    <ListItem
      className={selected ? "bg-brand-soft/60" : undefined}
      onClick={onPick}
      ariaLabel={"Ask about " + food.name + ": " + badge.label}
      leading={<Dish foodId={food.id} size={44} />}
      title={food.name}
      subtitle={
        <Badge tone={badge.tone} className="mt-1">
          {badge.label}
        </Badge>
      }
      trailing={<CaretRightIcon size={16} weight="bold" className="text-fg-subtle" aria-hidden />}
    />
  );
}

function AnswerPanel({
  food,
  ctx,
  onClose,
  preview = false,
}: {
  food: Food;
  ctx: SafetyContext | null;
  onClose?: () => void;
  /** Desktop's default answer (first row); not a lookup the parent asked for. */
  preview?: boolean;
}) {
  const answer = useMemo<LookupAnswer | null>(() => (ctx ? answerFor(food, ctx) : null), [food, ctx]);

  const kind = answer ? answer.kind : "no_profile";
  useEffect(() => {
    if (preview) return;
    // Anonymous: the verdict kind only, never the food.
    track("food_lookup", { verdict: kind });
  }, [food.id, preview, kind]);
  const closeBtn = onClose ? (
    <IconButton label="Look up another food" onClick={onClose} className="-mr-2 -mt-2">
      <XIcon size={20} aria-hidden />
    </IconButton>
  ) : null;

  if (!answer) {
    return (
      <Panel data-testid="lookup-no-profile" role="region" aria-label={food.name + ": the answer"} aria-live="polite">
        <div className="flex items-start gap-4">
          <Dish foodId={food.id} size={80} title={food.name} />
          <div className="min-w-0 flex-1 pt-1">
            <h3 className="t-headline text-fg">{food.name}</h3>
            <Badge className="mt-1.5">Usually from {food.minAgeMonths} months</Badge>
          </div>
          {closeBtn}
        </div>
        <p className="t-callout mt-4 text-fg-muted">
          Add your baby&rsquo;s birthday for a personal answer. Ages change fast in the first year.
        </p>
        <ButtonLink href="/onboarding" className="mt-4">
          Add birthday
        </ButtonLink>
      </Panel>
    );
  }

  const badge = verdictBadge(answer, food);
  const shape = answer.kind !== "redline" ? shapeGuidanceFor(food) : null;
  const blocked = answer.verdict.blocked;

  return (
    <Panel role="region" aria-label={food.name + ": the answer"} aria-live="polite" padded={false} className="overflow-hidden">
      <div className="flex items-start gap-4 p-4 md:p-5">
        <Dish foodId={food.id} size={88} tone="neutral" title={food.name} />
        <div className="min-w-0 flex-1 pt-1">
          <h3 className="t-headline text-fg">{food.name}</h3>
          <Badge tone={badge.tone} className="mt-1.5">
            {badge.label}
          </Badge>
        </div>
        {closeBtn}
      </div>

      <div className="flex flex-col gap-3 px-4 pb-4 md:px-5 md:pb-5">
        {blocked ? (
          <Callout tone={answer.kind === "not_yet" ? "info" : "danger"}>
            <span className="font-semibold text-fg">{leadMessage(answer)}</span>
          </Callout>
        ) : null}

        {shape ? (
          <Callout tone="warn" title="Safe shape">
            {shape}
          </Callout>
        ) : null}

        {answer.verdict.warnings.map((warning) => (
          <Callout key={warning} tone="warn">
            <span className="font-semibold text-fg">{warning}</span>
          </Callout>
        ))}

        {/* Notes are prep tips; on a blocked food they'd only restate the verdict. */}
        {food.notes && !blocked ? <p className="t-callout text-fg-muted">{food.notes}</p> : null}
        <CheckedAgainst
          sources={[
            ...(blocked ? answer.verdict.codes.flatMap((c) => sourcesForCode(c)) : []),
            ...(shape ? (["AAP"] as SourceKey[]) : []),
            ...answer.verdict.warnings.flatMap((w) => sourcesForWarning(w)),
            ...(blocked || shape || answer.verdict.warnings.length > 0 ? [] : (["AAP"] as SourceKey[])),
          ]}
        />
      </div>

      <Link
        href={"/foods/" + food.id}
        className="t-callout flex min-h-12 items-center justify-between gap-3 border-t border-hairline px-4 py-3 font-semibold text-brand-fg transition-colors hover:bg-fg/[0.03] md:px-5"
      >
        Read the full {food.name.toLowerCase()} guide
        <ArrowRightIcon size={18} aria-hidden />
      </Link>
    </Panel>
  );
}

/** Age-only codes: the most generic reason, used only when nothing more specific applies. */
const AGE_ONLY = new Set(["food_under_min_age", "recipe_age_out_of_range"]);

/**
 * One verdict sentence, the most specific the engine gave (a redline or the
 * avoid list before the generic "starts at N months"), verbatim.
 */
function leadMessage(answer: LookupAnswer): string {
  const all = verdictMessages(answer.verdict);
  const pick =
    all.find((m) => !AGE_ONLY.has(m.code)) ?? all.find((m) => m.code === "food_under_min_age") ?? all[0];
  return pick?.message ?? answer.headline;
}
