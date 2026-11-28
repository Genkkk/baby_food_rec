/**
 * MealCard — one slot on today’s table (spec v4 §6).
 *
 * Two shapes of the same contract:
 *  - `hero` (default): the "Up next" placemat. A full colour field in the
 *    slot colour, a big Plate flanked by a baby spoon and fork, the recipe at
 *    display size, Pip’s one-line reason, and either "How to make" + Swap
 *    (before the window) or three big log faces (once the window arrives).
 *  - `row`: a compact plate row for the rest of the day (Plate 64 + name +
 *    window + status / faces).
 *
 * Safety notes from the pick render verbatim and in full, never reworded or
 * truncated, on a plain paper inset (not cute-ified).
 */

import Link from "next/link";
import { LogFace } from "@/components/food-art/icons";
import { MealArt } from "@/components/food-art/meal-art";
import { Pip } from "@/components/pip/pip";
import { Button, Chip, Plate, Sticker } from "@/components/ui";
import { localIsoDate, slotWindowStatus, type SlotState } from "@/lib/domain/tracking";
import type { LogAmount, MealLog, MealSlot, PlanPick, Recipe } from "@/lib/domain/types";
import { LOG_FACE_LABELS, slotLabel, slotWindowLabel } from "@/lib/format";
import { SLOT_PLACEMAT, SLOT_TONE, isIronRichRecipe, shortAllergen } from "./meal-facts";

const AMOUNTS: readonly LogAmount[] = ["loved", "some", "none"];

/** Haptic on log taps (brief §7.1) — safe-guarded, never throws. */
function buzz(): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(8);
    }
  } catch {
    // vibration is a bonus, never a requirement
  }
}

/** Has this slot’s window arrived (or passed) for `date`? Faces show then; before that, "How to make". */
function windowArrived(slot: MealSlot, date: string): boolean {
  const now = new Date();
  const today = localIsoDate(now);
  if (date < today) return true;
  if (date > today) return false;
  return slotWindowStatus(slot, now) !== "before";
}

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
  /** TT-17: the face was just tapped and logged in one tap — offer Undo / Add note. */
  justLogged?: boolean;
  onUndo?(): void;
  onAddNote?(): void;
  emptyReason?: string | null;
  /** The parent marked this slot "not this" today — offer a swap in a berry tint. */
  rejected?: boolean;
  /** `hero` = the Up next placemat; `row` = a compact plate row. */
  variant?: "hero" | "row";
}

/* ------------------------------------------------------------------ */
/* small pieces                                                        */
/* ------------------------------------------------------------------ */

/** A baby spoon and a fork laid either side of the plate. Decorative. */
function Cutlery({ side, className = "" }: { side: "spoon" | "fork"; className?: string }) {
  return (
    <svg viewBox="0 0 24 120" width={20} height={104} aria-hidden className={className} fill="currentColor">
      {side === "spoon" ? (
        <>
          <ellipse cx="12" cy="20" rx="9" ry="17" />
          <rect x="9.5" y="34" width="5" height="80" rx="2.5" />
        </>
      ) : (
        <>
          <rect x="3" y="4" width="3" height="26" rx="1.5" />
          <rect x="10.5" y="4" width="3" height="26" rx="1.5" />
          <rect x="18" y="4" width="3" height="26" rx="1.5" />
          <path d="M3 26h18v6a9 9 0 0 1-9 9a9 9 0 0 1-9-9z" />
          <rect x="9.5" y="38" width="5" height="76" rx="2.5" />
        </>
      )}
    </svg>
  );
}

/** Safety notes, verbatim, full length, on a plain paper inset. */
function SafetyNotes({ notes, className = "" }: { notes: string[]; className?: string }) {
  if (notes.length === 0) return null;
  return (
    <ul className={"space-y-1.5 " + className} aria-label="Safety notes">
      {notes.map((note) => (
        <li
          key={note}
          title={note}
          className="flex items-start gap-2 rounded-2xl bg-paper px-3 py-2 text-[13px] font-semibold leading-snug text-cocoa"
        >
          <svg viewBox="0 0 16 16" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-butter-deep" aria-hidden fill="currentColor">
            <path d="M8 1.5 15 14H1z" />
            <rect x="7.25" y="5.5" width="1.5" height="4.5" rx=".75" fill="#fffbf5" />
            <circle cx="8" cy="11.8" r=".9" fill="#fffbf5" />
          </svg>
          <span className="min-w-0">{note}</span>
        </li>
      ))}
    </ul>
  );
}

function Badges({
  pick,
  recipe,
  onField,
}: {
  pick: PlanPick;
  recipe: Recipe;
  /** On a placemat: chips become paper pills so they read on any colour. */
  onField: boolean;
}) {
  const totalMin = recipe.prepMin + recipe.cookMin;
  const ironRich = isIronRichRecipe(recipe);
  const showTime = totalMin <= 15;
  if (!pick.introducesAllergen && !ironRich && !showTime) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {pick.introducesAllergen ? (
        <Sticker tone="lilac">First {shortAllergen(pick.introducesAllergen)} taste</Sticker>
      ) : null}
      {ironRich ? <Chip tone={onField ? "paper" : "peach"}>Iron-rich</Chip> : null}
      {showTime ? (
        <Chip tone={onField ? "paper" : "sky"}>
          <span className="nums">{totalMin}</span> min
        </Chip>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function MealCard(props: MealCardProps) {
  return props.variant === "row" ? <MealRow {...props} /> : <MealHero {...props} />;
}

/* ------------------------------------------------------------------ */
/* hero: the Up next placemat                                          */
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
  justLogged = false,
  onUndo,
  onAddNote,
  emptyReason = null,
  rejected = false,
}: MealCardProps) {
  const pm = SLOT_PLACEMAT[slot];
  const arrived = windowArrived(slot, date);
  const kickerLead = state === "next" ? "Up next" : state === "logged" ? "On the table" : state === "missed" ? "Earlier" : "Later";

  const kicker = (
    <div className={"flex items-center justify-between gap-3 " + pm.ink}>
      <p className="kicker flex items-center gap-1.5">
        <span aria-hidden className={"h-2 w-2 rounded-full " + (pm.dark ? "bg-current" : "bg-cocoa")} />
        <span>{kickerLead}</span>
        <span aria-hidden>·</span>
        <span>{slotLabel(slot)}</span>
      </p>
      <p className="nums text-[13px] font-bold">{slotWindowLabel(slot)}</p>
    </div>
  );

  // ---- empty slot: Pip explains the binding filter, no dead end (§1.7, §8) ----
  if (pick == null || recipe == null) {
    return (
      <article
        className={"relative overflow-hidden rounded-[28px] p-5 " + pm.bg}
        aria-busy={swapping || undefined}
      >
        {kicker}
        <div className="mt-5 flex items-center gap-4">
          <Plate size={96} tone="paper" empty className={pm.dark ? "opacity-60" : ""} />
          <div className="min-w-0 flex-1">
            <p className={"text-[15px] leading-snug " + pm.ink}>
              {emptyReason ?? "Nothing planned here yet — loosen a filter or ask Pip for ideas."}
            </p>
            <Link
              href="/me"
              className={"mt-1 inline-flex min-h-11 items-center font-display text-[15px] font-bold underline underline-offset-4 " + pm.ink}
            >
              Loosen filters
            </Link>
          </div>
        </div>
      </article>
    );
  }

  const cookHref = "/cook/" + encodeURIComponent(pick.recipeId) + "?slot=" + slot + "&date=" + date;
  const cutleryTone = pm.dark ? "text-white/25" : "text-cocoa/15";

  return (
    <article
      className={
        "relative overflow-hidden rounded-[28px] px-5 pb-5 pt-5 " +
        pm.bg +
        (swapping ? " animate-pulse" : "")
      }
      aria-busy={swapping || undefined}
    >
      {/* the placemat weave: two soft concentric rings behind the plate */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[52px] h-[260px] w-[260px] -translate-x-1/2 rounded-full border border-current opacity-[0.08]" />

      {kicker}

      {/* table setting: spoon · plate · fork */}
      <div className="relative mt-3 flex items-center justify-center gap-5">
        <Cutlery side="spoon" className={cutleryTone} />
        <Link
          href={cookHref}
          aria-label={"How to make " + recipe.name}
          className="rounded-full transition-transform duration-200 ease-out hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plate size={188} tone="paper">
            <MealArt recipeId={recipe.id} size={146} onPlate />
          </Plate>
        </Link>
        <Cutlery side="fork" className={cutleryTone} />
      </div>

      <h3 className={"mt-4 text-balance font-display text-[28px] font-extrabold leading-[1.05] " + pm.ink}>
        <Link href={cookHref} className="rounded-lg hover:underline hover:underline-offset-4">
          {recipe.name}
        </Link>
      </h3>

      {pick.reason ? (
        <div className="mt-2 flex items-start gap-2">
          <Pip size={22} className="mt-px shrink-0" />
          <p className={"text-[15px] leading-snug " + pm.soft}>{pick.reason}</p>
        </div>
      ) : null}

      <div className="mt-3">
        <Badges pick={pick} recipe={recipe} onField />
      </div>
      <SafetyNotes notes={pick.safetyNotes} className="mt-3" />

      {rejected ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-berry-soft px-3 py-2">
          <p className="text-[13px] font-bold text-berry-deep">Noted — this one’s off the table today.</p>
          <Button variant="berry" size="sm" onClick={onSwap} disabled={swapping}>
            Swap it
          </Button>
        </div>
      ) : null}

      {arrived ? (
        <div className="mt-5">
          <div className={"mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 " + pm.ink}>
            <p className="text-[14px] font-bold">
              {currentLog ? (justLogged ? "Logged" : "Logged — tap a face to change it") : "How did it go? · one tap"}
            </p>
            <span className="flex items-center gap-3">
              {justLogged && onAddNote ? (
                <button type="button" onClick={onAddNote} className="min-h-11 font-display text-[14px] font-bold underline underline-offset-4">
                  Add note
                </button>
              ) : null}
              {justLogged && onUndo ? (
                <button type="button" onClick={onUndo} className="min-h-11 font-display text-[14px] font-bold underline underline-offset-4">
                  Undo
                </button>
              ) : null}
              {currentLog && !currentLog.reaction && pick.introducesAllergen ? (
                <button
                  type="button"
                  onClick={() => {
                    buzz();
                    if (onAddNote) onAddNote();
                    else onLog(currentLog.amount);
                  }}
                  className="min-h-11 rounded-full bg-paper px-3 font-display text-[13px] font-bold text-berry-deep"
                >
                  Reaction?
                </button>
              ) : null}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {AMOUNTS.map((amount) => {
              const active = currentLog?.amount === amount;
              const dim = currentLog != null && !active;
              return (
                <button
                  key={amount}
                  type="button"
                  aria-pressed={active}
                  aria-label={LOG_FACE_LABELS[amount]}
                  disabled={swapping}
                  onClick={() => {
                    buzz();
                    onLog(amount);
                  }}
                  className={"group flex flex-col items-center gap-1.5 rounded-3xl py-2 " + pm.ink}
                >
                  <span
                    className={
                      "flex h-[76px] w-[76px] items-center justify-center rounded-full bg-paper shadow-plate transition-[transform,opacity] duration-200 ease-out group-hover:-translate-y-0.5 group-active:scale-95 " +
                      (active ? "animate-stamp ring-[3px] " + (pm.dark ? "ring-white" : "ring-cocoa") : "") +
                      (dim ? " opacity-60" : "")
                    }
                  >
                    <LogFace amount={amount} size={48} />
                  </span>
                  <span className="text-[13px] font-bold leading-none">{LOG_FACE_LABELS[amount]}</span>
                </button>
              );
            })}
          </div>
          <div className={"mt-3 flex items-center gap-4 " + pm.ink}>
            <Link href={cookHref} className="inline-flex min-h-11 items-center font-display text-[14px] font-bold underline underline-offset-4">
              Recipe
            </Link>
            {onSwap ? (
              <button type="button" onClick={onSwap} disabled={swapping} className="inline-flex min-h-11 items-center font-display text-[14px] font-bold underline underline-offset-4 disabled:opacity-50">
                Swap it
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-2">
          <Link
            href={cookHref}
            className={
              "inline-flex h-14 flex-1 items-center justify-center rounded-full font-display text-[17px] font-bold transition-[transform,background-color] duration-150 ease-out active:scale-[0.97] " +
              (pm.dark ? "bg-paper text-cocoa hover:bg-white" : "bg-ink text-cream hover:bg-ink-2")
            }
          >
            How to make
          </Link>
          <button
            type="button"
            onClick={onSwap}
            disabled={swapping}
            className={
              "inline-flex h-14 items-center justify-center rounded-full px-6 font-display text-[17px] font-bold transition-[transform,background-color] duration-150 ease-out active:scale-[0.97] disabled:opacity-50 " +
              pm.well +
              " " +
              pm.ink
            }
          >
            Swap
          </button>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* row: the rest of the day                                            */
/* ------------------------------------------------------------------ */

function MealRow({
  slot,
  date,
  pick,
  recipe,
  state,
  swapping = false,
  onSwap,
  onLog,
  currentLog = null,
  justLogged = false,
  onUndo,
  onAddNote,
  emptyReason = null,
  rejected = false,
}: MealCardProps) {
  const tone = SLOT_TONE[slot];
  const arrived = windowArrived(slot, date);
  const meta = (
    <p className="kicker flex items-center gap-1.5 text-cocoa-faint">
      <span aria-hidden className={"h-2 w-2 rounded-full " + SLOT_PLACEMAT[slot].bg} />
      <span>{slotLabel(slot)}</span>
      <span aria-hidden>·</span>
      <span className="nums normal-case tracking-normal">{slotWindowLabel(slot)}</span>
    </p>
  );

  if (pick == null || recipe == null) {
    return (
      <article className="flex items-start gap-4 px-4 py-4" aria-busy={swapping || undefined}>
        <Plate size={64} tone="paper" empty />
        <div className="min-w-0 flex-1">
          {meta}
          <p className="mt-1 text-[14px] leading-snug text-cocoa-soft">
            {emptyReason ?? "Nothing planned here yet — loosen a filter or ask Pip for ideas."}
          </p>
          <Link href="/me" className="inline-flex min-h-11 items-center font-display text-[14px] font-bold text-peach-deep underline underline-offset-4">
            Loosen filters
          </Link>
        </div>
      </article>
    );
  }

  const cookHref = "/cook/" + encodeURIComponent(pick.recipeId) + "?slot=" + slot + "&date=" + date;
  const logged = state === "logged" && currentLog != null;

  return (
    <article
      className={"px-4 py-4 " + (rejected ? "bg-berry-soft/60 " : "") + (swapping ? "animate-pulse" : "")}
      aria-busy={swapping || undefined}
    >
      <div className="flex items-start gap-4">
        <Link
          href={cookHref}
          aria-label={"How to make " + recipe.name}
          className="relative shrink-0 rounded-full transition-transform duration-150 ease-out active:scale-95"
        >
          <Plate size={64} tone={tone}>
            <MealArt recipeId={recipe.id} size={50} onPlate />
          </Plate>
          {logged ? (
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-paper shadow-sticker">
              <LogFace amount={currentLog.amount} size={22} />
            </span>
          ) : null}
        </Link>
        <div className="min-w-0 flex-1">
          {meta}
          <h3 className="mt-1 font-display text-[18px] font-bold leading-tight text-cocoa">
            <Link href={cookHref} className="rounded-lg hover:text-peach-deep">
              {recipe.name}
            </Link>
          </h3>
          {pick.reason ? <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-cocoa-soft">{pick.reason}</p> : null}
          <div className="mt-2 empty:hidden">
            <Badges pick={pick} recipe={recipe} onField={false} />
          </div>
        </div>
        {!arrived ? (
          <button
            type="button"
            onClick={onSwap}
            disabled={swapping}
            className="-mr-1 inline-flex min-h-11 shrink-0 items-center rounded-full px-3 font-display text-[14px] font-bold text-cocoa-soft hover:bg-cocoa/[0.06] disabled:opacity-50"
          >
            Swap
          </button>
        ) : null}
      </div>

      {pick.safetyNotes.length > 0 ? (
        <div className="mt-3 pl-20">
          <SafetyNotes notes={pick.safetyNotes} className="[&>li]:bg-butter-soft" />
        </div>
      ) : null}

      {rejected ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-20">
          <p className="text-[13px] font-bold text-berry-deep">Noted — this one’s off the table today.</p>
          <Button variant="berry" size="sm" onClick={onSwap} disabled={swapping}>
            Swap it
          </Button>
        </div>
      ) : null}

      {arrived ? (
        <div className="mt-3 pl-20">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-[12px] font-bold text-cocoa-faint">
              {currentLog ? (justLogged ? "Logged" : "Logged — tap a face to change it") : "How did it go? · one tap"}
            </p>
            <span className="flex items-center gap-3">
              {justLogged && onAddNote ? (
                <button type="button" onClick={onAddNote} className="min-h-11 font-display text-[13px] font-bold text-cocoa-soft underline underline-offset-4">
                  Add note
                </button>
              ) : null}
              {justLogged && onUndo ? (
                <button type="button" onClick={onUndo} className="min-h-11 font-display text-[13px] font-bold text-peach-deep underline underline-offset-4">
                  Undo
                </button>
              ) : null}
              {currentLog && !currentLog.reaction && pick.introducesAllergen ? (
                <button
                  type="button"
                  onClick={() => {
                    buzz();
                    if (onAddNote) onAddNote();
                    else onLog(currentLog.amount);
                  }}
                  className="min-h-11 font-display text-[13px] font-bold text-berry-deep underline underline-offset-4"
                >
                  Reaction?
                </button>
              ) : null}
            </span>
          </div>
          <div className="mt-1 flex gap-2">
            {AMOUNTS.map((amount) => {
              const active = currentLog?.amount === amount;
              return (
                <button
                  key={amount}
                  type="button"
                  aria-pressed={active}
                  aria-label={LOG_FACE_LABELS[amount]}
                  title={LOG_FACE_LABELS[amount]}
                  disabled={swapping}
                  onClick={() => {
                    buzz();
                    onLog(amount);
                  }}
                  className={
                    "flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full transition-[transform,background-color] duration-150 ease-out active:scale-95 " +
                    (active ? "bg-ink text-cream" : "bg-cream-deep/70 text-cocoa-soft hover:bg-cream-deep")
                  }
                >
                  <LogFace amount={amount} size={26} />
                  <span className="text-[12px] font-bold leading-none max-[360px]:sr-only">{LOG_FACE_LABELS[amount]}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </article>
  );
}
