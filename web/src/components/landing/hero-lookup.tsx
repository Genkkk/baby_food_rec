"use client";

/**
 * HeroLookup (TT-18): "Can my baby eat…?" as the landing's interactive proof.
 * Pick an age, type or tap a food, and get the safety rules' own answer
 * (explore/lookup-engine → checkRecipe), with the rule messages verbatim
 * and their sources linked. No profile is needed to ask. It opens on an
 * answer (honey at 9 months), never on a blank box.
 */

import { ArrowRightIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, ButtonLink, Callout, Dish, SearchField, Segmented, cn, type BadgeTone } from "@/components/ds";
import {
  answerFor,
  searchFoods,
  sourcesForCode,
  sourcesForWarning,
  verdictMessages,
  type LookupAnswer,
} from "@/components/explore/lookup-engine";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { FOODS } from "@/data/foods";
import type { Food } from "@/lib/domain/types";
import { track } from "@/lib/track";

/** The questions parents ask most: one tap each. */
const POPULAR = ["honey", "egg", "peanut-butter", "strawberry", "grape", "salmon"];

const AGES = [
  { value: "6", label: "6 mo", ariaLabel: "6 months" },
  { value: "9", label: "9 mo", ariaLabel: "9 months" },
  { value: "12", label: "12 mo", ariaLabel: "12 months" },
  { value: "18", label: "18 mo", ariaLabel: "18 months" },
] as const;

type Age = (typeof AGES)[number]["value"];

function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

/** The verdict as a short label (the engine's headline, punctuated for v5). */
function verdictLabel(answer: LookupAnswer, food: Food): { text: string; tone: BadgeTone } {
  if (answer.kind === "yes") return { text: "Yes, from " + food.minAgeMonths + " months", tone: "brand" };
  if (answer.kind === "not_yet") return { text: "Not yet, starts at " + food.minAgeMonths + " months", tone: "warn" };
  if (answer.kind === "avoided") return { text: "On your avoid list", tone: "danger" };
  return { text: answer.headline, tone: "danger" };
}

export function HeroLookup() {
  const [query, setQuery] = useState("");
  const [age, setAge] = useState<Age>("9");
  const [selectedId, setSelectedId] = useState<string>("honey");
  const suggestions = useMemo(() => searchFoods(query), [query]);
  const popular = useMemo(
    () => POPULAR.map((id) => FOODS.find((f) => f.id === id)).filter((f): f is Food => Boolean(f)),
    [],
  );
  const food = FOODS.find((f) => f.id === selectedId) ?? null;
  const answer = useMemo(
    () => (food ? answerFor(food, { ageMonths: Number(age), profile: { allergenAvoid: [] }, exposures: [] }) : null),
    [food, age],
  );

  const pick = (id: string) => {
    setSelectedId(id);
    setQuery("");
    const f = FOODS.find((x) => x.id === id);
    if (f) {
      const a = answerFor(f, { ageMonths: Number(age), profile: { allergenAvoid: [] }, exposures: [] });
      track("food_lookup", { verdict: a.kind, surface: "landing" });
    }
  };

  const typing = query.trim() !== "";
  const chips = typing ? suggestions : popular;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-10">
      <div className="min-w-0">
        <p className="t-footnote mb-2 font-semibold text-fg">Baby&apos;s age</p>
        <Segmented label="Baby's age" value={age} onChange={setAge} options={AGES.map((a) => ({ ...a }))} />

        <div className="mt-5">
          <SearchField
            label="Can my baby eat"
            icon={<MagnifyingGlassIcon size={20} aria-hidden />}
            placeholder="Strawberries, honey, eggs"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <p className="t-footnote mt-4 text-fg-subtle">{typing ? "Matches" : "Most asked"}</p>
        {chips.length > 0 ? (
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {chips.map((f) => {
              const on = f.id === selectedId && !typing;
              return (
                <li key={f.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={"Ask about " + f.name}
                    onClick={() => pick(f.id)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-left text-[14px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97]",
                      on ? "bg-brand text-fg-inverse" : "bg-surface text-fg ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
                    )}
                  >
                    <Dish foodId={f.id} size={34} halo={false} />
                    <span className="line-clamp-2 min-w-0 break-words leading-tight">{shortName(f.name)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="t-callout mt-2 text-fg-muted">
            No food by that name yet. Try &ldquo;banana&rdquo;, &ldquo;salmon&rdquo; or &ldquo;yogurt&rdquo;.
          </p>
        )}
      </div>

      <div aria-live="polite" className="min-w-0">
        {food && answer ? <Answer food={food} answer={answer} age={Number(age)} /> : null}
      </div>
    </div>
  );
}

/**
 * The one engine message that explains a block, verbatim: the redline or
 * avoid-list rule if there is one, else the food's own age rule. (The
 * lookup's synthetic recipe also trips "recipe_age_out_of_range", which only
 * restates the same age, so it is never the one shown.)
 */
const PRIORITY = ["allergen_match", "honey_under_12m", "added_salt_under_12m", "added_sugar_under_24m", "caffeine", "juice_under_12m", "always_forbidden", "food_under_min_age"];

function primaryMessage(answer: LookupAnswer): { code: string; message: string } | null {
  const msgs = verdictMessages(answer.verdict);
  for (const code of PRIORITY) {
    const hit = msgs.find((m) => m.code === code);
    if (hit) return hit;
  }
  return msgs.find((m) => m.code !== "recipe_age_out_of_range") ?? msgs[0] ?? null;
}

/** Food-row notes minus maintainer asides written for the data, not parents. */
function cleanNotes(notes?: string): string | null {
  if (!notes) return null;
  const out = notes.replace(/\s*\(The engine[^)]*\)/g, "").trim();
  return out || null;
}

function Sources({ sources }: { sources: SourceKey[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {sources.map((s) => (
        <SourceBadge key={s} source={s} />
      ))}
    </span>
  );
}

function Answer({ food, answer, age }: { food: Food; answer: LookupAnswer; age: number }) {
  const label = verdictLabel(answer, food);
  const primary = answer.verdict.blocked ? primaryMessage(answer) : null;
  const notes = cleanNotes(food.notes);
  const shapeGuidance =
    food.chokingHazard === "age_shape_rule" && food.shapeRule
      ? food.shapeRule
      : food.chokingHazard === "needs_processing"
        ? food.name + " must be fully puréed, mashed or spread thin, never served whole or by the spoonful."
        : null;

  return (
    <div className="overflow-hidden rounded-panel bg-surface shadow-raised">
      <div className="flex items-center gap-4 p-4 md:p-5">
        <Dish foodId={food.id} size={80} tone={answer.kind === "yes" ? "brand" : "neutral"} />
        <div className="min-w-0">
          <p className="t-footnote text-fg-subtle">At {age} months</p>
          <h3 className="t-headline text-fg">{food.name}</h3>
          <Badge tone={label.tone} className="mt-1.5">
            {label.text}
          </Badge>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 px-4 pb-4 md:px-5 md:pb-5">
        {primary ? (
          <Callout tone="danger">
            {primary.message}
            <Sources sources={sourcesForCode(primary.code)} />
          </Callout>
        ) : null}
        {shapeGuidance && answer.kind !== "redline" ? (
          <Callout tone="info" title="Safe shape">
            {shapeGuidance}
            <Sources sources={["AAP"]} />
          </Callout>
        ) : null}
        {answer.verdict.warnings.map((w) => (
          <Callout key={w} tone="warn">
            {w}
            <Sources sources={sourcesForWarning(w)} />
          </Callout>
        ))}
        {notes && !primary ? <p className="t-footnote text-fg-muted">{notes}</p> : null}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <ButtonLink href={"/foods/" + food.id} variant="secondary" size="md" trailingIcon={<ArrowRightIcon size={16} weight="bold" aria-hidden />}>
            Full {shortName(food.name).toLowerCase()} guide
          </ButtonLink>
          <Link
            href={"/explore?q=" + encodeURIComponent(food.name)}
            className="t-footnote inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-brand hover:underline"
          >
            Ask about another food in the app
          </Link>
        </div>
      </div>
    </div>
  );
}
