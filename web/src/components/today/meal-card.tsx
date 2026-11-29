/**
 * MealCard: one slot on today's table (spec v5 §5 "Today").
 *
 *  - `hero` (default): the Up next panel. A big Dish, the recipe name, the
 *    rule-based reason, prep time, the one primary action ("How to make it"),
 *    Swap, and the one-tap log row (Loved it / Ate some / Not today).
 *  - `row`: one row of the "rest of the day" List. The whole row is the
 *    target and brings that meal into the hero.
 *
 * Safety notes from the pick render verbatim and in full, in both shapes,
 * never reworded or truncated.
 */

"use client";

import {
  ArrowRightIcon,
  CaretRightIcon,
  ClockIcon,
  CookingPotIcon,
  NotePencilIcon,
  ShuffleIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Badge, Button, ButtonLink, Callout, Dish, cn } from "@/components/ds";
import type { SlotState } from "@/lib/domain/tracking";
import type { LogAmount, MealLog, MealSlot, PlanPick, Recipe } from "@/lib/domain/types";
import { slotLabel, slotWindowLabel } from "@/lib/format";
import { LOG_ICONS, LOG_LABELS, LogChoices } from "./log-choices";
import { isIronRichRecipe, shortAllergen, totalMinutes } from "./meal-facts";

export interface MealCardProps {
  slot: MealSlot;
  date: string;
  pick: PlanPick | null;
  recipe: Recipe | null;
  state: SlotState;
  units: "us" | "metric";
  swapping?: boolean;
  onSwap?(): void;
  onLog(amount: LogAmount): void;
  currentLog?: MealLog | null;
  /** Open the LogSheet for a note or a reaction. */
  onAddNote?(): void;
  emptyReason?: string | null;
  /** The parent marked this slot "not this" today: offer a swap. */
  rejected?: boolean;
  /** `hero` = the Up next panel; `row` = one row of the day list. */
  variant?: "hero" | "row";
  /** Hero: the short line above the dish ("Up next"). Defaults from `state`. */
  label?: string;
  /** Row: bring this meal into the hero. */
  onSelect?(): void;
  /** Hero, once logged: the next meal to move on to. */
  nextSlot?: MealSlot | null;
  onNext?(): void;
  /** Hero: extra context under the facts (e.g. the daycare pack note). */
  extra?: ReactNode;
}

export function cookHref(recipeId: string, slot: MealSlot, date: string): string {
  return "/cook/" + encodeURIComponent(recipeId) + "?slot=" + slot + "&date=" + date;
}

function defaultLabel(state: SlotState): string {
  if (state === "next") return "Up next";
  if (state === "logged") return "Logged";
  if (state === "missed") return "Not logged yet";
  return "Later today";
}

/** Safety notes, verbatim and full length. */
function SafetyNotes({ notes, className }: { notes: string[]; className?: string }) {
  if (notes.length === 0) return null;
  return (
    <ul className={cn("space-y-2", className)} aria-label="Safety notes">
      {notes.map((note) => (
        <li key={note}>
          <Callout tone="warn">{note}</Callout>
        </li>
      ))}
    </ul>
  );
}

function Facts({ pick, recipe, className }: { pick: PlanPick; recipe: Recipe; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <Badge icon={<ClockIcon size={14} weight="bold" aria-hidden />}>
        <span className="tabular">{totalMinutes(recipe)}</span> min
      </Badge>
      {isIronRichRecipe(recipe) ? <Badge tone="brand">Iron-rich</Badge> : null}
      {pick.introducesAllergen ? <Badge tone="info">First {shortAllergen(pick.introducesAllergen)} taste</Badge> : null}
    </div>
  );
}

export function MealCard(props: MealCardProps) {
  return props.variant === "row" ? <MealRow {...props} /> : <MealHero {...props} />;
}

/* ------------------------------------------------------------------ */
/* hero                                                                */
/* ------------------------------------------------------------------ */

function MealHero({
  slot,
  date,
  pick,
  recipe,
  state,
  swapping = false,
  onSwap,
  onLog,
  currentLog = null,
  onAddNote,
  emptyReason = null,
  rejected = false,
  label,
  nextSlot = null,
  onNext,
  extra,
}: MealCardProps) {
  const titleId = useId();
  const askId = useId();
  const overline = (
    <div className="flex items-baseline justify-between gap-3">
      <p className="t-footnote font-semibold text-brand">
        {label ?? defaultLabel(state)}
        <span className="text-fg-subtle"> · {slotLabel(slot)}</span>
      </p>
      <p className="t-footnote tabular text-fg-subtle">{slotWindowLabel(slot)}</p>
    </div>
  );

  // ---- empty slot: the binding filter, verbatim, and a way out ----
  if (pick == null || recipe == null) {
    return (
      <article className="rounded-panel bg-surface p-5 shadow-raised" aria-busy={swapping || undefined} aria-labelledby={titleId}>
        {overline}
        <div className="mt-4 flex items-center gap-4">
          <Dish size={88} tone={slot} />
          <div className="min-w-0 flex-1">
            <h3 id={titleId} className="t-body-strong text-fg">
              Nothing planned for {slotLabel(slot).toLowerCase()}
            </h3>
            <p className="t-callout mt-1 text-fg-muted">
              {emptyReason ?? "Nothing fits your current food rules here yet. Loosen a filter or browse recipes."}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <ButtonLink href="/me" variant="secondary">
            Loosen filters
          </ButtonLink>
          {onSwap ? (
            <Button variant="plain" onClick={onSwap} loading={swapping}>
              Try again
            </Button>
          ) : null}
        </div>
      </article>
    );
  }

  const href = cookHref(pick.recipeId, slot, date);
  const logged = currentLog != null;
  const reactionAsk = logged && !currentLog.reaction && pick.introducesAllergen != null;

  return (
    <article
      className={cn("rounded-panel bg-surface p-5 shadow-raised md:p-6", swapping && "motion-safe:animate-pulse")}
      aria-busy={swapping || undefined}
      aria-labelledby={titleId}
    >
      {overline}

      <div className="mt-4 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
        {/* The dish is a second door to the recipe for thumbs; the button below is the accessible one. */}
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className="shrink-0 rounded-full transition-transform duration-200 ease-[var(--ease-snappy)] hover:scale-[1.02] active:scale-[0.98]"
        >
          <Dish recipeId={recipe.id} size={152} tone={slot} />
        </Link>
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="t-title text-balance text-fg">
            {recipe.name}
          </h3>
          {pick.reason ? <p className="t-callout mt-1.5 text-fg-muted">{pick.reason}</p> : null}
          <Facts pick={pick} recipe={recipe} className="mt-3 justify-center sm:justify-start" />
          {extra ? <div className="text-left">{extra}</div> : null}
        </div>
      </div>

      <SafetyNotes notes={pick.safetyNotes} className="mt-4" />

      {rejected ? (
        <Callout
          tone="info"
          className="mt-4"
          title="Marked not for today"
          action={
            <Button variant="secondary" onClick={onSwap} loading={swapping}>
              Shuffle
            </Button>
          }
        >
          Shuffle picks another recipe that fits your rules.
        </Callout>
      ) : null}

      <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
        <ButtonLink href={href} size="lg" icon={<CookingPotIcon size={20} weight="bold" aria-hidden />}>
          How to make it
        </ButtonLink>
        {onSwap ? (
          <Button
            variant="secondary"
            size="lg"
            onClick={onSwap}
            loading={swapping}
            icon={<ShuffleIcon size={18} weight="bold" aria-hidden />}
            aria-label={"Shuffle " + slotLabel(slot).toLowerCase() + ": pick another safe recipe"}
            title="Pick another safe recipe"
          >
            <span className="max-[379px]:sr-only">Shuffle</span>
          </Button>
        ) : null}
      </div>

      <div className="mt-5 border-t border-hairline pt-4">
        <p id={askId} className="t-footnote mb-2 font-semibold text-fg-muted">
          {logged ? (
            <>
              Logged: {LOG_LABELS[currentLog.amount].toLowerCase()}
              <span className="font-medium text-fg-subtle">. Tap to change.</span>
            </>
          ) : (
            "How did it go?"
          )}
        </p>
        <LogChoices value={currentLog?.amount ?? null} onPick={onLog} disabled={swapping} labelledBy={askId} />
        {logged ? (
          <div className="-mx-2 mt-2 flex flex-wrap items-center gap-x-1">
            {onAddNote ? (
              <Button variant="plain" onClick={onAddNote} icon={<NotePencilIcon size={16} weight="bold" aria-hidden />}>
                {currentLog.note ? "Edit note" : "Add a note"}
              </Button>
            ) : null}
            {reactionAsk && onAddNote ? (
              <Button variant="plain" onClick={onAddNote} icon={<WarningIcon size={16} weight="fill" aria-hidden className="text-danger" />}>
                Log a reaction
              </Button>
            ) : null}
            {nextSlot && onNext ? (
              <Button variant="plain" className="ml-auto" onClick={onNext} trailingIcon={<ArrowRightIcon size={16} weight="bold" aria-hidden />}>
                Next: {slotLabel(nextSlot).toLowerCase()}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* row                                                                 */
/* ------------------------------------------------------------------ */

function RowStatus({ state, log, rejected }: { state: SlotState; log: MealLog | null; rejected: boolean }) {
  if (log) {
    const IconCmp = LOG_ICONS[log.amount];
    return (
      <Badge tone="brand" icon={<IconCmp size={14} weight="fill" aria-hidden />}>
        {LOG_LABELS[log.amount]}
      </Badge>
    );
  }
  if (rejected) return <Badge tone="warn">Shuffle suggested</Badge>;
  if (state === "next") return <Badge tone="brand">Up next</Badge>;
  if (state === "missed") return <Badge>Not logged</Badge>;
  return null;
}

function MealRow({ slot, pick, recipe, state, swapping = false, currentLog = null, emptyReason = null, rejected = false, onSelect }: MealCardProps) {
  const empty = pick == null || recipe == null;
  const meta = [slotLabel(slot), slotWindowLabel(slot)];
  if (!empty) meta.push(totalMinutes(recipe) + " min");

  const body = (
    <>
      <Dish recipeId={empty ? null : recipe.id} size={52} tone={slot} />
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block text-fg">{empty ? "Nothing planned" : recipe.name}</span>
        <MetaLine items={meta} />
        {empty && emptyReason ? <span className="t-footnote mt-1 block text-fg-muted">{emptyReason}</span> : null}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <RowStatus state={state} log={currentLog} rejected={rejected} />
        {onSelect ? <CaretRightIcon size={16} weight="bold" aria-hidden className="text-fg-subtle" /> : null}
      </span>
    </>
  );

  const cls = cn("flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left", swapping && "motion-safe:animate-pulse");
  const row = onSelect ? (
    <button
      type="button"
      onClick={onSelect}
      aria-busy={swapping || undefined}
      className={cn(cls, "transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06]")}
    >
      {body}
    </button>
  ) : (
    <div className={cls} aria-busy={swapping || undefined}>
      {body}
    </div>
  );
  // Safety notes sit under the row at full width, verbatim, as Callouts
  // (a sibling of the row button, never squeezed inside it).
  return (
    <>
      {row}
      {!empty ? <SafetyNotes notes={pick.safetyNotes} className="px-4 pb-4" /> : null}
    </>
  );
}

/** "Snack · 3:30pm–5pm · 5 min": each item stays whole, separators never end a line. */
function MetaLine({ items }: { items: string[] }) {
  return (
    <span className="t-footnote tabular mt-0.5 block text-fg-subtle">
      {items.map((item, i) => (
        <span key={item} className="whitespace-nowrap">
          {i > 0 ? <span aria-hidden> · </span> : null}
          {item}
          {i < items.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}
