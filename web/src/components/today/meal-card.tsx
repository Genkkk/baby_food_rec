/**
 * MealCard: one slot on today's table (spec v5 §5, v6 simplification).
 *
 *  - `hero` (default): the Up next panel. A big Dish, the recipe name, the
 *    rule-based reason, ONE safety callout (the most urgent note; any others
 *    stay as plain lines), "How to make it", Shuffle, a More menu, and the
 *    one-tap log row (Loved it / Ate some / Not today).
 *  - `row`: one row of the "rest of the day" List. The whole row is the
 *    target and brings that meal into the hero.
 *
 * Safety notes render verbatim and in full in both shapes, never reworded,
 * truncated or dropped.
 */

"use client";

import { ArrowRightIcon, CaretRightIcon, CookingPotIcon, DotsThreeIcon, NotePencilIcon, ShuffleIcon, WarningIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Badge, Button, ButtonLink, Callout, Dish, IconButton, cn } from "@/components/ds";
import type { SlotState } from "@/lib/domain/tracking";
import type { LogAmount, MealLog, MealSlot, PlanPick, Recipe } from "@/lib/domain/types";
import { slotLabel } from "@/lib/format";
import { LOG_ICONS, LOG_LABELS, LogChoices } from "./log-choices";
import { isIronRichRecipe, prioritizeSafety, shortAllergen, totalMinutes } from "./meal-facts";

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
  /** The parent marked this slot "not this" today: offer a shuffle. */
  rejected?: boolean;
  /** `hero` = the Up next panel; `row` = one row of the day list. */
  variant?: "hero" | "row";
  /** Hero: the short word above the dish ("Up next"). Defaults from `state`. */
  label?: string;
  /** Row: bring this meal into the hero. */
  onSelect?(): void;
  /** Hero, once logged: the next meal to move on to. */
  nextSlot?: MealSlot | null;
  onNext?(): void;
  /** Hero: extra context under the reason (e.g. the daycare pack note). */
  extra?: ReactNode;
  /** Hero: open the More menu (share, print). */
  onMore?(): void;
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

/** "Lunch · 10 min": slot and duration, never a clock window. */
function slotMeta(slot: MealSlot, recipe: Recipe | null): string[] {
  const min = recipe ? totalMinutes(recipe) : 0;
  return min > 0 ? [slotLabel(slot), min + " min"] : [slotLabel(slot)];
}

/** One callout (the most urgent note), the rest as plain verbatim lines. */
function Safety({ notes, className, compact = false }: { notes: string[]; className?: string; compact?: boolean }) {
  const { lead, rest } = prioritizeSafety(notes);
  if (!lead) return null;
  return (
    <div className={cn("space-y-2", className)} role="group" aria-label="Safety notes">
      <Callout tone="warn" className={compact ? "py-3" : undefined}>
        {lead}
      </Callout>
      {rest.map((note) => (
        <p key={note} className="t-footnote flex items-start gap-1.5 px-1 text-fg-muted">
          <WarningIcon size={14} weight="fill" aria-hidden className="mt-[3px] shrink-0 text-warn" />
          <span className="min-w-0">{note}</span>
        </p>
      ))}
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
  onMore,
}: MealCardProps) {
  const titleId = useId();
  const askId = useId();
  const overline = (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <p className="t-footnote font-semibold text-brand">
        {label ?? defaultLabel(state)}
        <span className="tabular font-medium text-fg-subtle"> · {slotMeta(slot, pick && recipe ? recipe : null).join(" · ")}</span>
      </p>
      {onMore ? (
        <IconButton label="More for today" className="-mr-2" onClick={onMore}>
          <DotsThreeIcon size={22} weight="bold" aria-hidden />
        </IconButton>
      ) : null}
    </div>
  );

  // ---- empty slot: the binding filter, verbatim, and a way out ----
  if (pick == null || recipe == null) {
    return (
      <article className="rounded-panel bg-surface p-5 shadow-raised" aria-busy={swapping || undefined} aria-labelledby={titleId}>
        {overline}
        <div className="mt-3 flex items-center gap-4">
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
  const { lead } = prioritizeSafety(pick.safetyNotes);
  // The first-taste badge only when the safety callout doesn't already say it.
  const tasteBadge =
    pick.introducesAllergen && !(lead && /first .*taste/i.test(lead)) ? `First ${shortAllergen(pick.introducesAllergen)} taste` : null;
  const iron = isIronRichRecipe(recipe);

  return (
    <article
      className={cn("rounded-panel bg-surface px-5 pb-5 pt-3 shadow-raised md:px-6 md:pb-6", swapping && "motion-safe:animate-pulse")}
      aria-busy={swapping || undefined}
      aria-labelledby={titleId}
    >
      {overline}

      <div className="mt-1 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
        {/* The dish is a second door to the recipe for thumbs; the button below is the accessible one. */}
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className="shrink-0 rounded-full transition-transform duration-200 ease-[var(--ease-snappy)] hover:scale-[1.02] active:scale-[0.98]"
        >
          <Dish recipeId={recipe.id} size={208} tone={slot} />
        </Link>
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="t-title text-balance text-fg">
            {recipe.name}
          </h3>
          {pick.reason ? <p className="t-callout mt-1.5 text-fg-muted">{pick.reason}</p> : null}
          {iron || tasteBadge ? (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
              {iron ? <Badge>Iron-rich</Badge> : null}
              {tasteBadge ? <Badge tone="info">{tasteBadge}</Badge> : null}
            </div>
          ) : null}
          {extra ? <div className="text-left">{extra}</div> : null}
        </div>
      </div>

      <Safety notes={pick.safetyNotes} className="mt-4" />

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
          {logged ? "Tap to change" : "How did it go?"}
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
              <Button variant="plain" onClick={onAddNote} icon={<WarningIcon size={16} weight="fill" aria-hidden className="text-warn" />}>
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
      <Badge tone="ok" icon={<IconCmp size={14} weight="fill" aria-hidden />}>
        {LOG_LABELS[log.amount]}
      </Badge>
    );
  }
  if (rejected) return <Badge tone="warn">Shuffle suggested</Badge>;
  if (state === "next") return <Badge tone="brand">Up next</Badge>;
  return null;
}

function MealRow({ slot, pick, recipe, state, swapping = false, currentLog = null, emptyReason = null, rejected = false, onSelect }: MealCardProps) {
  const empty = pick == null || recipe == null;
  const meta = slotMeta(slot, empty ? null : recipe);

  const body = (
    <>
      <Dish recipeId={empty ? null : recipe.id} size={56} tone={slot} />
      <span className="min-w-0 flex-1">
        <span className="t-body-strong line-clamp-2 block text-fg">{empty ? "Nothing planned" : recipe.name}</span>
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
  // One safety callout under the row at full width (a sibling of the row
  // button, never squeezed inside it); further notes as plain lines.
  return (
    <>
      {row}
      {!empty ? <Safety notes={pick.safetyNotes} compact className="px-4 pb-4" /> : null}
    </>
  );
}

/** "Snack · 5 min": each item stays whole, separators never end a line. */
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
