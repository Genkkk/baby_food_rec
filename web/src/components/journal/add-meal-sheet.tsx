"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckIcon, MagnifyingGlassIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { useApp } from "@/lib/app-state";
import { FOODS } from "@/data/foods";
import { ageInMonths } from "@/lib/domain/stages";
import { foodsInRecipe } from "@/lib/domain/tracking";
import { ALLERGEN_GROUPS, SLOT_ORDER, type AllergenGroup, type LogAmount, type LogSlot, type MealLog, type MealSlot } from "@/lib/domain/types";
import { LOG_FACE_LABELS, formatDateLong, recipeName, slotLabel } from "@/lib/format";
import { Button, Dish, SearchField, Sheet, Switch, TextField, cn, useToast } from "@/components/ds";
import { LogFace } from "@/components/food-art/log-face";
import { useAllergenActions } from "./use-allergen-actions";
import { ReactionNotice } from "./reaction-notice";

const SLOTS: LogSlot[] = [...SLOT_ORDER, "extra"];
const AMOUNTS: LogAmount[] = ["loved", "some", "none"];
const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name]));
const short = (id: string) => (FOOD_NAMES.get(id) ?? id).replace(/\s*\([^)]*\)/g, "");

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
 * Add a meal, or edit one. Which meal, what was on the table (searchable
 * food picker), how it went, an optional note, and a reaction switch that
 * shows the emergency copy and can mark the allergen group as reacted in
 * the same save. Adding and removing are undoable from the toast.
 */
export function AddMealSheet({ open, onClose, date, initialSlot = "extra", editing = null }: AddMealSheetProps) {
  const { state, logMeal, updateLog, removeLog } = useApp();
  const { markReacted } = useAllergenActions();
  const toast = useToast();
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
    return FOODS.filter((f) => (ageMonths === null || f.minAgeMonths <= ageMonths) && (q === "" || f.name.toLowerCase().includes(q)));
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
    if (!canSave || amount === null) return;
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
    if (editing) {
      updateLog(editing.id, input);
      toast.show({ message: "Changes saved" });
    } else {
      const log = logMeal(input);
      toast.show({ message: `${slotLabel(slot)} logged`, action: { label: "Undo", onClick: () => removeLog(log.id) } });
    }
    if (reaction && reactionGroup) markReacted(reactionGroup, reactionNote.trim() || undefined);
    navigator.vibrate?.(8);
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    const { id: _id, createdAt: _c, ...restore } = editing;
    removeLog(editing.id);
    toast.show({ message: "Entry removed", action: { label: "Undo", onClick: () => logMeal(restore) } });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="tall"
      title={editing ? "Edit meal" : "Add a meal"}
      description={formatDateLong(date)}
      footer={
        editing ? (
          <div className="flex gap-2">
            <Button variant="plain" className="text-danger" onClick={remove}>
              Remove entry
            </Button>
            <Button size="lg" block onClick={save} disabled={!canSave}>
              Save changes
            </Button>
          </div>
        ) : (
          <Button size="lg" block icon={<PlusIcon size={18} weight="bold" />} onClick={save} disabled={!canSave}>
            Add meal
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-6">
        <fieldset>
          <legend className="t-footnote mb-2 font-semibold text-fg">Which meal?</legend>
          <div role="radiogroup" aria-label="Which meal" className="flex flex-wrap gap-2">
            {SLOTS.map((s) => {
              const active = slot === s;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => chooseSlot(s)}
                  className={cn(
                    "relative inline-flex h-10 items-center rounded-full px-4 text-[15px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
                    "before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']",
                    active ? "bg-brand text-fg-inverse" : "bg-surface text-fg ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
                  )}
                >
                  {slotLabel(s)}
                </button>
              );
            })}
          </div>
          {existing ? (
            <p className="t-footnote mt-2 text-fg-muted">Saving replaces the earlier {slotLabel(slot).toLowerCase()} entry for this day. One entry per meal.</p>
          ) : null}
          {recipeId && recipeName(recipeId) ? (
            <p className="t-footnote mt-2 flex items-center gap-2 text-fg-muted">
              <Dish recipeId={recipeId} size={32} tone={slot === "extra" ? "neutral" : (slot as MealSlot)} />
              <span className="min-w-0">
                {editing ? "From the plan: " : "From today's plan: "}
                <span className="font-semibold text-fg">{recipeName(recipeId)}</span>
              </span>
            </p>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="t-footnote mb-2 flex w-full items-baseline justify-between font-semibold text-fg">
            What was on the table?
            <span className="font-medium text-fg-muted">{foodIds.length ? `${foodIds.length} picked` : "Tap to pick"}</span>
          </legend>
          {foodIds.length > 0 ? (
            <ul aria-label="Picked foods" className="mb-3 flex flex-wrap gap-1.5">
              {foodIds.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => toggleFood(id)}
                    aria-label={`Remove ${short(id)}`}
                    className="relative inline-flex h-8 items-center gap-1 rounded-full bg-brand-soft pl-3 pr-2 text-[14px] font-semibold text-brand-fg before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] hover:bg-brand-soft/70"
                  >
                    {short(id)}
                    <XIcon size={12} weight="bold" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <SearchField
            label="Search foods"
            icon={<MagnifyingGlassIcon size={18} />}
            placeholder="Search foods"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div role="group" aria-label="Foods" className="mt-2 grid max-h-64 grid-cols-4 gap-1.5 overflow-y-auto overscroll-contain rounded-panel bg-sunken/60 p-2 sm:grid-cols-5">
            {options.length === 0 ? (
              <p className="t-callout col-span-full p-4 text-center text-fg-muted">No foods match. Try another word.</p>
            ) : (
              options.map((f) => {
                const selected = foodIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleFood(f.id)}
                    className={cn(
                      "relative flex min-h-11 flex-col items-center gap-1 rounded-control p-1.5 transition-[background-color,box-shadow] duration-150",
                      selected ? "bg-brand-soft ring-2 ring-inset ring-brand" : "bg-surface hover:shadow-raised",
                    )}
                  >
                    <Dish foodId={f.id} size={40} halo={false} />
                    <span className="line-clamp-3 break-words text-center text-[12px] font-medium leading-tight text-fg">{f.name}</span>
                    {selected ? (
                      <span aria-hidden className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-fg-inverse">
                        <CheckIcon size={12} weight="bold" />
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className="t-footnote mb-2 font-semibold text-fg">How did it go?</legend>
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
                  className={cn(
                    "flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-control transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.97]",
                    active ? "bg-brand-soft ring-2 ring-inset ring-brand" : "bg-surface ring-1 ring-inset ring-hairline-strong hover:bg-sunken/60",
                  )}
                >
                  <LogFace amount={a} size={36} />
                  <span className={cn("text-[14px] font-semibold", active ? "text-brand-fg" : "text-fg")}>{LOG_FACE_LABELS[a]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <TextField
          label="Anything worth remembering?"
          optional
          placeholder="Texture, mood, how much"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
        />

        <div className="flex flex-col gap-4 border-t border-hairline pt-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="t-body-strong text-fg">We saw a reaction</p>
              <p className="t-footnote mt-0.5 text-fg-muted">Rash, hives, vomiting, swelling, anything unusual after eating</p>
            </div>
            <Switch checked={reaction} onChange={setReaction} label="We saw a reaction" />
          </div>
          {reaction ? (
            <ReactionNotice group={reactionGroup} suggested={suggested} onGroup={setReactionGroup} note={reactionNote} onNote={setReactionNote} />
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}
