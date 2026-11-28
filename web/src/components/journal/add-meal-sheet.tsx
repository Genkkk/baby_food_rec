"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { FOODS } from "@/data/foods";
import { ageInMonths } from "@/lib/domain/stages";
import { foodsInRecipe } from "@/lib/domain/tracking";
import {
  ALLERGEN_GROUPS,
  SLOT_ORDER,
  type AllergenGroup,
  type LogAmount,
  type LogSlot,
  type MealLog,
  type MealSlot,
} from "@/lib/domain/types";
import { LOG_FACE_LABELS, formatDateLong, recipeName, slotLabel } from "@/lib/format";
import { Button, Chip, Sheet, TextInput, Toggle } from "@/components/ui";
import { useAllergenActions } from "./use-allergen-actions";
import { ReactionNotice } from "./reaction-notice";
import { FoodArt, LogFace } from "./art";

const SLOTS: LogSlot[] = [...SLOT_ORDER, "extra"];
const AMOUNTS: LogAmount[] = ["loved", "some", "none"];
const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name]));

/** Allergen groups present in a list of foods, in Big-9 order. */
export function allergensInFoods(foodIds: string[]): AllergenGroup[] {
  const present = new Set(FOODS.filter((f) => foodIds.includes(f.id)).map((f) => f.allergenGroup));
  return ALLERGEN_GROUPS.filter((g) => present.has(g));
}

export interface AddMealSheetProps {
  open: boolean;
  onClose: () => void;
  date: string;
  /** Slot to preselect for a new entry (defaults to "extra"). */
  initialSlot?: LogSlot;
  /** When set, the sheet edits this entry instead of adding one. */
  editing?: MealLog | null;
}

/**
 * Add a meal (brief `4.3) — and edit one. Slot chips incl. Extra, a foods
 * picker with search, three faces for "how did it go", an optional note,
 * and a reaction toggle that shows the emergency copy and can mark the
 * allergen group as reacted in the same save.
 */
export function AddMealSheet({ open, onClose, date, initialSlot = "extra", editing = null }: AddMealSheetProps) {
  const { state, logMeal, updateLog, removeLog } = useApp();
  const { markReacted } = useAllergenActions();
  const [slot, setSlot] = useState<LogSlot>(initialSlot);
  const [foodIds, setFoodIds] = useState<string[]>([]);
  const [amount, setAmount] = useState<LogAmount | null>(null);
  const [reaction, setReaction] = useState(false);
  const [reactionGroup, setReactionGroup] = useState<AllergenGroup | "">("");
  const [reactionNote, setReactionNote] = useState("");
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");

  const plannedPick = (s: LogSlot) =>
    s !== "extra" && state.plan?.date === date ? (state.plan.meals[s as MealSlot] ?? null) : null;

  // Reset the form whenever the sheet opens for a (different) entry.
  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSlot(editing.mealSlot);
      setFoodIds(editing.foodIds);
      setAmount(editing.amount);
      setReaction(editing.reaction);
      setReactionNote(editing.reactionNote ?? "");
      setReactionGroup(allergensInFoods(editing.foodIds)[0] ?? "");
      setNote(editing.note ?? "");
    } else {
      setSlot(initialSlot);
      const pick = plannedPick(initialSlot);
      setFoodIds(pick ? foodsInRecipe(pick.recipeId, []) : []);
      setAmount(null);
      setReaction(false);
      setReactionNote("");
      setReactionGroup("");
      setNote("");
    }
    setQuery("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, initialSlot, date]);

  const chooseSlot = (s: LogSlot) => {
    setSlot(s);
    if (!editing && foodIds.length === 0) {
      const pick = plannedPick(s);
      if (pick) setFoodIds(foodsInRecipe(pick.recipeId, []));
    }
  };

  const ageMonths = state.profile ? ageInMonths(state.profile.birthDate) : null;
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FOODS.filter(
      (f) => (ageMonths === null || f.minAgeMonths <= ageMonths) && (q === "" || f.name.toLowerCase().includes(q)),
    );
  }, [ageMonths, query]);

  const pick = plannedPick(slot);
  const recipeId = editing?.recipeId ?? pick?.recipeId ?? null;
  const existing = state.logs.find((l) => l.date === date && l.mealSlot === slot && l.id !== editing?.id) ?? null;
  const suggested = allergensInFoods(foodIds);
  const canSave = amount !== null && foodIds.length > 0;

  const toggleFood = (id: string) => {
    navigator.vibrate?.(8);
    setFoodIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };

  const save = () => {
    if (!canSave) return;
    const input = {
      date,
      mealSlot: slot,
      recipeId,
      foodIds,
      amount,
      reaction,
      reactionNote: reaction && reactionNote.trim() ? reactionNote.trim() : undefined,
      note: note.trim() || undefined,
    };
    if (editing) updateLog(editing.id, input);
    else logMeal(input);
    if (reaction && reactionGroup) markReacted(reactionGroup, reactionNote.trim() || undefined);
    navigator.vibrate?.(8);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span>
          {editing ? "Edit meal" : "Add a meal"}
          <span className="block text-[13px] font-normal text-cocoa-soft">{formatDateLong(date)}</span>
        </span>
      }
      footer={
        <div className="flex flex-col gap-2">
          {editing ? (
            <div className="flex gap-2">
              <Button variant="ghost" className="text-berry-deep" onClick={() => { removeLog(editing.id); onClose(); }}>
                Remove entry
              </Button>
              <Button variant="primary" full onClick={save} disabled={!canSave}>
                Save changes
              </Button>
            </div>
          ) : (
            <Button variant="primary" full icon={<Plus />} onClick={save} disabled={!canSave}>
              Add meal
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="kicker mb-2 text-cocoa-faint">Which meal?</p>
          <div role="radiogroup" aria-label="Which meal" className="flex flex-wrap gap-1.5 rounded-full bg-cream-deep p-1">
            {SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={slot === s}
                onClick={() => chooseSlot(s)}
                className={
                  "min-h-11 flex-1 rounded-full px-3 font-display text-[14px] font-bold transition-[background-color,color,box-shadow] duration-150 ease-out " +
                  (slot === s ? "bg-ink text-cream shadow-card" : "text-cocoa-soft hover:bg-paper/70 hover:text-cocoa")
                }
              >
                {slotLabel(s)}
              </button>
            ))}
          </div>
          {existing ? (
            <p className="mt-1.5 text-[12px] text-cocoa-soft">
              Saving replaces the earlier {slotLabel(slot)} entry for this day — one entry per meal.
            </p>
          ) : null}
          {recipeId && recipeName(recipeId) ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-cocoa-soft">
              {editing ? "From the plan:" : "From today's plan:"}
              <Chip tone="peach">{recipeName(recipeId)}</Chip>
            </p>
          ) : null}
        </div>

        <div>
          <p className="kicker mb-2 text-cocoa-faint">
            What was on the table? <span className="ml-1 normal-case tracking-normal text-cocoa-soft">{foodIds.length ? `${foodIds.length} picked` : "tap to pick"}</span>
          </p>
          <TextInput
            type="search"
            placeholder="Search foods"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search foods"
            className="mb-2 h-10"
          />
          <div role="group" aria-label="Foods" className="grid max-h-60 grid-cols-4 gap-1.5 overflow-y-auto rounded-[20px] bg-cream-deep/70 p-2">
            {options.length === 0 ? (
              <p className="col-span-4 p-3 text-center text-[13px] text-cocoa-faint">No foods match — try another word.</p>
            ) : (
              options.map((f) => {
                const selected = foodIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleFood(f.id)}
                    className={
                      "flex min-h-11 flex-col items-center gap-0.5 rounded-2xl p-1.5 transition-[background-color,box-shadow] duration-150 " +
                      (selected ? "bg-mint-soft ring-2 ring-inset ring-mint-deep" : "bg-paper hover:shadow-card")
                    }
                  >
                    <FoodArt id={f.id} size={36} />
                    <span className="line-clamp-2 text-center text-[11px] font-bold leading-tight text-cocoa">{f.name}</span>
                  </button>
                );
              })
            )}
          </div>
          {foodIds.length > 0 ? (
            <p className="mt-1.5 text-[12px] leading-relaxed text-cocoa-soft">
              Picked: {foodIds.map((id) => FOOD_NAMES.get(id) ?? id).join(", ")}
            </p>
          ) : null}
        </div>

        <div>
          <p className="kicker mb-2 text-cocoa-faint">How did it go?</p>
          <div role="radiogroup" aria-label="How did it go" className="grid grid-cols-3 gap-2">
            {AMOUNTS.map((a) => {
              const active = amount === a;
              return (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={LOG_FACE_LABELS[a]}
                  onClick={() => {
                    navigator.vibrate?.(8);
                    setAmount(a);
                  }}
                  className={
                    "flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-[20px] transition-[background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] " +
                    (active ? "bg-butter-soft ring-2 ring-inset ring-ink shadow-card" : "bg-paper shadow-card hover:bg-white")
                  }
                >
                  <LogFace amount={a} size={40} />
                  <span className="text-[12px] font-extrabold text-cocoa">{LOG_FACE_LABELS[a]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <TextInput
          label="Anything worth remembering?"
          placeholder="optional — texture, mood, how much"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
        />

        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <Toggle
            checked={reaction}
            onChange={setReaction}
            label="We saw a reaction"
            hint="Rash, hives, vomiting, swelling — anything unusual after eating"
          />
          {reaction ? (
            <ReactionNotice
              group={reactionGroup}
              suggested={suggested}
              onGroup={setReactionGroup}
              note={reactionNote}
              onNote={setReactionNote}
            />
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}
