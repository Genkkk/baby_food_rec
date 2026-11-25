/**
 * MealCard — one slot on today’s table (brief §4.1). Shows the slot chip,
 * the meal art, the recipe, Pip’s one-line reason, badges (first taste /
 * iron-rich / time / safety notes) and the log row: three faces once the
 * slot’s window has arrived, or "How to make" + "Swap" before it.
 *
 * Safety notes from the pick render verbatim in butter chips — never reworded.
 */

import Link from "next/link";
import { LogFace, MealSlotIcon } from "@/components/food-art/icons";
import { MealArt } from "@/components/food-art/meal-art";
import { Pip } from "@/components/pip/pip";
import { Button, Card, Chip, Sticker } from "@/components/ui";
import { localIsoDate, slotWindowStatus, type SlotState } from "@/lib/domain/tracking";
import type { LogAmount, MealLog, MealSlot, PlanPick, Recipe } from "@/lib/domain/types";
import { LOG_FACE_LABELS, slotLabel, slotWindowLabel } from "@/lib/format";
import { AMOUNT_TONE, SLOT_TONE, isIronRichRecipe, shortAllergen } from "./meal-facts";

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
}

export function MealCard({
  slot,
  date,
  pick,
  recipe,
  state,
  units,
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
  void units; // reserved for amount display; the faces carry no amounts today
  const tone = SLOT_TONE[slot];
  const arrived = windowArrived(slot, date);

  // ---- empty slot: Pip explains the binding filter, no dead end (§1.7, §8) ----
  if (pick == null || recipe == null) {
    return (
      <Card style={{ borderStyle: "dashed" }} aria-busy={swapping || undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={tone}>
            <MealSlotIcon slot={slot} size={16} />
            <span>{slotLabel(slot)}</span>
            <span aria-hidden>·</span>
            <span className="nums">{slotWindowLabel(slot)}</span>
          </Chip>
        </div>
        <div className="mt-3 flex items-start gap-2">
          <Pip mood="thinking" size={34} className="mt-0.5 shrink-0" />
          <p className="text-[13px] leading-snug text-cocoa-soft">
            {emptyReason ?? "Nothing planned here yet — loosen a filter or ask Pip for ideas."}
          </p>
        </div>
        <Link
          href="/me"
          className="mt-1 inline-flex min-h-11 items-center rounded-full px-1 font-display text-[14px] font-bold text-peach-deep underline underline-offset-4 hover:text-peach"
        >
          Loosen filters
        </Link>
      </Card>
    );
  }

  const totalMin = recipe.prepMin + recipe.cookMin;
  const ironRich = isIronRichRecipe(recipe);
  const showTime = totalMin <= 15;
  const next = state === "next";
  const logged = state === "logged";
  const cookHref =
    "/cook/" + encodeURIComponent(pick.recipeId) + "?slot=" + slot + "&date=" + date;

  const cardClass =
    (next ? " -translate-y-0.5" : "") +
    (logged ? " opacity-90" : "") +
    (swapping ? " animate-pulse opacity-60" : "");

  return (
    <Card
      tone={rejected ? "berry" : "paper"}
      style={next ? { borderColor: "var(--color-peach)" } : undefined}
      className={cardClass}
      aria-busy={swapping || undefined}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Chip tone={tone}>
              <MealSlotIcon slot={slot} size={16} />
              <span>{slotLabel(slot)}</span>
              <span aria-hidden>·</span>
              <span className="nums">{slotWindowLabel(slot)}</span>
            </Chip>
            <h3 className="mt-2 font-display text-[20px] font-bold leading-tight tracking-tight text-cocoa">
              <Link
                href={cookHref}
                className="rounded-lg transition-colors hover:text-peach-deep focus-visible:text-peach-deep"
              >
                {recipe.name}
              </Link>
            </h3>
          </div>
          <Link
            href={cookHref}
            aria-label={"How to make " + recipe.name}
            className="shrink-0 rounded-full transition-transform duration-150 ease-spring hover:scale-105 active:scale-95"
          >
            <MealArt recipeId={recipe.id} size={72} />
          </Link>
        </div>

        {pick.reason ? (
          <div className="mt-1.5 flex items-start gap-1.5">
            <Pip size={22} className="mt-0.5 shrink-0" />
            <p className="text-[13px] leading-snug text-cocoa-soft">{pick.reason}</p>
          </div>
        ) : null}

        {pick.introducesAllergen || ironRich || showTime || pick.safetyNotes.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {pick.introducesAllergen ? (
              <Sticker tone="lilac">First {shortAllergen(pick.introducesAllergen)} taste</Sticker>
            ) : null}
            {ironRich ? <Chip tone="peach">Iron-rich</Chip> : null}
            {showTime ? (
              <Chip tone="sky">
                <span className="nums">{totalMin}</span> min
              </Chip>
            ) : null}
            {pick.safetyNotes.map((note) => (
              <Chip key={note} tone="butter" title={note} className="max-w-full text-[11px] leading-snug">
                {note}
              </Chip>
            ))}
          </div>
        ) : null}

        {rejected ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-berry-soft/70 px-3 py-2">
            <p className="text-[13px] font-bold text-berry-deep">Noted — this one’s off the table today.</p>
            <Button variant="berry" size="sm" onClick={onSwap} disabled={swapping}>
              Swap it
            </Button>
          </div>
        ) : null}

        <div className="mt-3 border-t-2 border-line pt-3">
          {arrived ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-[12px] font-bold text-cocoa-faint">
                  {currentLog ? (justLogged ? "Logged" : "Logged — tap a face to change it") : "How did it go? · one tap"}
                </p>
                {justLogged && (onUndo || onAddNote) ? (
                  <span className="flex items-center gap-2">
                    {onAddNote ? (
                      <button type="button" onClick={onAddNote} className="min-h-11 px-1 font-display text-[13px] font-bold text-cocoa-soft underline underline-offset-4">
                        Add note
                      </button>
                    ) : null}
                    {onUndo ? (
                      <button type="button" onClick={onUndo} className="min-h-11 px-1 font-display text-[13px] font-bold text-peach-deep underline underline-offset-4">
                        Undo
                      </button>
                    ) : null}
                  </span>
                ) : null}
                {currentLog && !currentLog.reaction && pick.introducesAllergen ? (
                  <button
                    type="button"
                    onClick={() => {
                      buzz();
                      // Opens the sheet (reaction toggle lives there); falls
                      // back to the legacy open-via-onLog when no handler is given.
                      if (onAddNote) onAddNote();
                      else onLog(currentLog.amount);
                    }}
                    className="min-h-11 px-1 font-display text-[13px] font-bold text-berry-deep underline underline-offset-4"
                  >
                    Reaction?
                  </button>
                ) : null}
              </div>
              <div className="flex items-stretch gap-2">
                {AMOUNTS.map((amount) => {
                  const active = currentLog?.amount === amount;
                  const t = AMOUNT_TONE[amount];
                  const softBg =
                    amount === "loved" ? "bg-berry-soft" : amount === "some" ? "bg-butter-soft" : "bg-sky-soft";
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
                      className={
                        "flex min-h-11 flex-1 flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 transition-colors " +
                        (active ? t.border + " " + softBg : "border-line bg-cream hover:border-line-strong")
                      }
                    >
                      <span
                        className={
                          "rounded-full " + (active ? "animate-stamp ring-4 ring-offset-2 ring-offset-paper " + t.ring : "")
                        }
                      >
                        <LogFace amount={amount} size={30} />
                      </span>
                      <span className="text-[11px] font-bold leading-none text-cocoa-soft">
                        {LOG_FACE_LABELS[amount]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={cookHref}
                className="inline-flex h-9 items-center justify-center rounded-full bg-peach px-3.5 font-display text-[13px] font-bold tracking-tight text-white shadow-pop transition-all hover:bg-peach-deep active:translate-y-[3px] active:shadow-none"
              >
                How to make
              </Link>
              <Button variant="ghost" size="sm" onClick={onSwap} disabled={swapping}>
                Swap
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
