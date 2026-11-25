"use client";

/**
 * FoodLookup — "Can baby eat…?" (brief §4.5).
 *
 * A parent types a food, taps a suggestion, and gets THE engine's answer for
 * THIS baby: age, avoid list and hard redlines all speak verbatim, with the
 * guidance-source badges next to each line. No birthday yet → a friendly
 * nudge to add one instead of a generic answer.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { FOODS } from "@/data/foods";
import { FoodArt } from "@/components/food-art/food-art";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { Card, Chip, Row, TextInput } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import type { Food } from "@/lib/domain/types";
import {
  answerFor,
  searchFoods,
  sourcesForCode,
  sourcesForWarning,
  verdictMessages,
  type LookupAnswer,
} from "./lookup-engine";

export function FoodLookup({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const suggestions = useMemo(() => searchFoods(query), [query]);
  const selected = selectedId !== null ? FOODS.find((f) => f.id === selectedId) ?? null : null;

  return (
    <Card tone="paper" className="p-4">
      <TextInput
        label="Can baby eat…?"
        placeholder="strawberries, salmon, honey…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelectedId(null);
        }}
        hint={selected ? undefined : "Type a food and tap it for the answer"}
      />
      {suggestions.length > 0 && !selected ? (
        <Row className="mt-3" gap="gap-2">
          {suggestions.map((food) => (
            <SuggestionButton key={food.id} food={food} onPick={() => setSelectedId(food.id)} />
          ))}
        </Row>
      ) : null}
      {query.trim() !== "" && suggestions.length === 0 && !selected ? (
        <p className="mt-3 text-[13px] text-cocoa-soft">
          No food by that name yet — try &ldquo;banana&rdquo;, &ldquo;salmon&rdquo; or &ldquo;yogurt&rdquo;.
        </p>
      ) : null}
      {selected ? <AnswerCard food={selected} /> : null}
    </Card>
  );
}

function SuggestionButton({ food, onPick }: { food: Food; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={"Ask about " + food.name}
      className="flex w-[76px] shrink-0 flex-col items-center gap-0.5 rounded-card border-2 border-line bg-cream px-1 py-1.5 transition-colors hover:border-peach focus-visible:border-peach focus-visible:outline-none"
    >
      <FoodArt id={food.id} size={40} />
      <span className="line-clamp-2 text-center text-[11px] font-bold leading-tight text-cocoa">{food.name}</span>
    </button>
  );
}

function AnswerCard({ food }: { food: Food }) {
  const { state } = useApp();
  const profile = state.profile;
  const answer = useMemo<LookupAnswer | null>(() => {
    if (!profile) return null;
    return answerFor(food, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    });
  }, [food, profile, state.exposures]);

  if (!profile) {
    return (
      <div className="mt-4 rounded-card bg-cream p-4" data-testid="lookup-no-profile">
        <Row gap="gap-3">
          <FoodArt id={food.id} size={64} className="shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-[20px] font-bold leading-tight text-cocoa">{food.name}</p>
            <Chip tone="paper" className="mt-1">
              Usually from {food.minAgeMonths} months
            </Chip>
          </div>
        </Row>
        <p className="mt-3 text-[13px] leading-relaxed text-cocoa-soft">
          Add your baby&rsquo;s birthday and I&rsquo;ll give you a personal answer — ages change fast in the first year.
        </p>
        <Link
          href="/onboarding"
          className="mt-3 inline-flex h-11 items-center justify-center rounded-full bg-peach px-4 font-display text-[15px] font-bold text-white shadow-pop transition-all hover:bg-peach-deep"
        >
          Add birthday
        </Link>
      </div>
    );
  }

  if (!answer) return null;
  const blocked = answer.verdict.blocked;
  const shapeGuidance =
    food.chokingHazard === "age_shape_rule" && food.shapeRule
      ? food.shapeRule
      : food.chokingHazard === "needs_processing"
        ? food.name + " must be fully puréed, mashed or spread thin — never served whole or as a glop."
        : null;

  return (
    <div className="mt-4 rounded-card bg-cream p-4" aria-live="polite">
      <Row gap="gap-3">
        <FoodArt id={food.id} size={64} className="shrink-0" title={food.name} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[20px] font-bold leading-tight text-cocoa">{food.name}</p>
          <HeadlineChip answer={answer} />
        </div>
      </Row>

      {blocked ? (
        <ul className="mt-3 space-y-2">
          {verdictMessages(answer.verdict).map(({ code, message }) => (
            <li key={code + message} className="text-[13px] font-bold leading-relaxed text-berry-deep">
              {message}
              <SourceList sources={sourcesForCode(code)} />
            </li>
          ))}
        </ul>
      ) : null}

      {shapeGuidance && answer.kind !== "redline" ? (
        <div className="mt-3 rounded-card border-2 border-sky-soft bg-sky-soft/60 p-3">
          <p className="text-[12px] font-extrabold uppercase tracking-wide text-sky-deep">Safe shape</p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-cocoa">{shapeGuidance}</p>
          <SourceList sources={["AAP"]} />
        </div>
      ) : null}

      {answer.verdict.warnings.map((warning) => (
        <div key={warning} className="mt-3 rounded-card border-2 border-butter-soft bg-butter-soft/60 p-3">
          <p className="text-[13px] font-bold leading-relaxed text-butter-deep">{warning}</p>
          <SourceList sources={sourcesForWarning(warning)} />
        </div>
      ))}

      {food.notes ? (
        <p className="mt-3 text-[13px] leading-relaxed text-cocoa-soft">{food.notes}</p>
      ) : null}
    </div>
  );
}

function HeadlineChip({ answer }: { answer: LookupAnswer }) {
  const tone =
    answer.kind === "yes" ? "mint" : answer.kind === "not_yet" ? "butter" : "berry";
  return (
    <Chip tone={tone} className="mt-1.5">
      {answer.headline}
    </Chip>
  );
}

function SourceList({ sources }: { sources: SourceKey[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="ml-1.5 inline-flex gap-1 align-middle">
      {sources.map((s) => (
        <SourceBadge key={s} source={s} />
      ))}
    </span>
  );
}
