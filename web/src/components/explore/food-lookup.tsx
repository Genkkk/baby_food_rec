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
import { useId, useMemo, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { FOODS } from "@/data/foods";
import { FoodArt } from "@/components/food-art/food-art";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { ButtonLink, Chip, Plate } from "@/components/ui";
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

/** The questions parents ask most: one tap from the empty lookup. */
const POPULAR = ["honey", "egg", "peanut-butter", "strawberry", "grape", "salmon", "avocado"];

export function FoodLookup({ initialQuery = "" }: { initialQuery?: string }) {
  const inputId = useId();
  const hintId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const suggestions = useMemo(() => searchFoods(query), [query]);
  const selected = selectedId !== null ? FOODS.find((f) => f.id === selectedId) ?? null : null;
  const popular = useMemo(
    () => POPULAR.map((id) => FOODS.find((f) => f.id === id)).filter((f): f is Food => Boolean(f)),
    [],
  );
  const empty = query.trim() === "";

  return (
    <section
      aria-label="Food lookup"
      className="relative overflow-hidden rounded-[28px] bg-ink px-5 pb-5 pt-6 text-cream sm:px-6"
      style={{ backgroundImage: "radial-gradient(circle at 100% 0%, rgba(204,75,30,0.42), transparent 55%)" }}
    >
      <div className="relative">
        <p className="kicker text-butter">Ask before you serve</p>
        <label
          htmlFor={inputId}
          className="mt-1 block font-display text-[30px] font-extrabold leading-[1.05] text-cream"
        >
          Can baby eat…?
        </label>
        <div className="relative mt-4">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-cocoa-faint"
          />
          <input
            id={inputId}
            type="search"
            autoComplete="off"
            aria-describedby={selected ? undefined : hintId}
            placeholder="strawberries, salmon, honey…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedId(null);
            }}
            className="h-14 w-full rounded-full bg-paper pl-12 pr-5 text-[17px] font-medium text-cocoa placeholder:text-cocoa-faint focus:outline-none focus:ring-4 focus:ring-peach/60"
          />
        </div>
        {selected ? null : (
          <p id={hintId} className="mt-2 pl-1 text-[13px] text-cream/75">
            Type a food and tap it for the answer
          </p>
        )}
      </div>

      {(empty ? popular : suggestions).length > 0 && !selected ? (
        <div className="relative mt-4">
          {empty ? <p className="kicker mb-2 text-cream/70">Most asked</p> : null}
          <div
            data-scroll-x
            className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
          >
            {(empty ? popular : suggestions).map((food) => (
              <SuggestionButton key={food.id} food={food} onPick={() => setSelectedId(food.id)} />
            ))}
          </div>
        </div>
      ) : null}
      {!empty && suggestions.length === 0 && !selected ? (
        <p className="relative mt-3 text-[14px] text-cream/80">
          No food by that name yet. Try &ldquo;banana&rdquo;, &ldquo;salmon&rdquo; or &ldquo;yogurt&rdquo;.
        </p>
      ) : null}
      {selected ? (
        <div className="relative mt-4">
          <AnswerCard food={selected} onClose={() => setSelectedId(null)} />
        </div>
      ) : null}
    </section>
  );
}

function SuggestionButton({ food, onPick }: { food: Food; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={"Ask about " + food.name}
      className="group flex w-[84px] shrink-0 snap-start flex-col items-center gap-2 rounded-2xl py-1 transition-transform duration-150 ease-out active:scale-95"
    >
      <Plate size={68} tone="paper" className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5">
        <FoodArt id={food.id} size={46} />
      </Plate>
      <span className="line-clamp-2 text-center text-[12px] font-bold leading-tight text-cream">{food.name}</span>
    </button>
  );
}

function AnswerCard({ food, onClose }: { food: Food; onClose: () => void }) {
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
      <div className="rounded-[24px] bg-paper p-5 text-cocoa" data-testid="lookup-no-profile">
        <div className="flex items-center gap-4">
          <Plate size={84} tone="paper">
            <FoodArt id={food.id} size={60} />
          </Plate>
          <div className="min-w-0">
            <p className="font-display text-[24px] font-bold leading-tight text-cocoa">{food.name}</p>
            <Chip tone="paper" className="mt-1.5">
              Usually from {food.minAgeMonths} months
            </Chip>
          </div>
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-cocoa-soft">
          Add your baby&rsquo;s birthday and I&rsquo;ll give you a personal answer. Ages change fast in the first year.
        </p>
        <ButtonLink href="/onboarding" className="mt-4">
          Add birthday
        </ButtonLink>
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
  const field =
    answer.kind === "yes" ? "bg-mint-soft" : answer.kind === "not_yet" ? "bg-butter-soft" : "bg-berry-soft";

  return (
    <div className="overflow-hidden rounded-[24px] bg-paper text-cocoa" aria-live="polite">
      <div className={"relative flex items-center gap-4 p-5 " + field}>
        <Plate size={88} tone="paper">
          <FoodArt id={food.id} size={64} title={food.name} />
        </Plate>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[26px] font-extrabold leading-[1.05] text-cocoa">{food.name}</p>
          <HeadlineChip answer={answer} />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Look up another food"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-cocoa-soft transition-colors hover:bg-cocoa/[0.06] hover:text-cocoa"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="divide-y divide-line">
        {blocked ? (
          <ul className="space-y-3 px-5 py-4">
            {verdictMessages(answer.verdict).map(({ code, message }) => (
              <li key={code + message} className="text-[15px] font-bold leading-relaxed text-berry-deep">
                {message}
                <SourceList sources={sourcesForCode(code)} />
              </li>
            ))}
          </ul>
        ) : null}

        {shapeGuidance && answer.kind !== "redline" ? (
          <div className="px-5 py-4">
            <p className="kicker text-sky-deep">Safe shape</p>
            <p className="mt-1 text-[15px] leading-relaxed text-cocoa">{shapeGuidance}</p>
            <SourceList sources={["AAP"]} block />
          </div>
        ) : null}

        {answer.verdict.warnings.map((warning) => (
          <div key={warning} className="px-5 py-4">
            <p className="kicker text-butter-deep">Heads-up</p>
            <p className="mt-1 text-[15px] font-semibold leading-relaxed text-cocoa">{warning}</p>
            <SourceList sources={sourcesForWarning(warning)} block />
          </div>
        ))}

        {food.notes ? (
          <p className="px-5 py-4 text-[14px] leading-relaxed text-cocoa-soft">{food.notes}</p>
        ) : null}

        <Link
          href={"/foods/" + food.id}
          className="flex min-h-12 items-center justify-between px-5 py-3 text-[14px] font-bold text-peach-deep hover:bg-cream/60"
        >
          Read the full {food.name.toLowerCase()} guide
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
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

function SourceList({ sources, block = false }: { sources: SourceKey[]; block?: boolean }) {
  if (sources.length === 0) return null;
  return (
    <span className={block ? "mt-1 flex flex-wrap gap-1" : "ml-1.5 inline-flex gap-1 align-middle"}>
      {sources.map((s) => (
        <SourceBadge key={s} source={s} />
      ))}
    </span>
  );
}
