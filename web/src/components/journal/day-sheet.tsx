"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { FOODS } from "@/data/foods";
import { localIsoDate, logsOn } from "@/lib/domain/tracking";
import { SLOT_ORDER, type LogSlot, type MealLog, type MealSlot } from "@/lib/domain/types";
import { LOG_FACE_LABELS, formatDateLong, recipeName, slotLabel, slotWindowLabel } from "@/lib/format";
import { Button, Card, Chip, EmptyState, IconButton, Sheet } from "@/components/ui";
import { FoodArt, LogFace, MealArt, MealSlotIcon } from "./art";

const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name]));

/** First slot of the day with nothing logged yet (today only); "extra" otherwise. */
export function defaultSlotFor(logs: MealLog[], date: string, today: string): LogSlot {
  if (date !== today) return "extra";
  const taken = new Set(logs.filter((l) => l.date === date).map((l) => l.mealSlot));
  return SLOT_ORDER.find((s) => !taken.has(s)) ?? "extra";
}

/**
 * One day of the journal: every entry with its face, note and reaction,
 * the planned-but-not-logged meals of today, and an "Add a meal" way out
 * when nothing is logged (brief `4.3: never a blank page).
 */
export function DaySheet({
  open,
  onClose,
  date,
  onEdit,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  date: string | null;
  onEdit: (log: MealLog) => void;
  onAdd: (slot: LogSlot) => void;
}) {
  const { state, removeLog } = useApp();
  const today = localIsoDate();
  const logs = useMemo(() => (date ? logsOn(state.logs, date) : []), [state.logs, date]);
  const plan = date && state.plan?.date === date ? state.plan : null;
  const future = date !== null && date > today;
  const emptyDay = logs.length === 0 && !(plan && date === today);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={date ? formatDateLong(date) : ""}
      footer={
        date && !future && !emptyDay ? (
          <Button variant="primary" full icon={<Plus />} onClick={() => onAdd(defaultSlotFor(state.logs, date, today))}>
            Add a meal
          </Button>
        ) : undefined
      }
    >
      {date && future ? (
        <EmptyState title="Not yet" body="This day hasn't happened — come back after breakfast." />
      ) : emptyDay ? (
        <EmptyState
          title="Nothing logged"
          body="Add what was eaten — even one meal helps Pip learn what works."
          action={
            <Button variant="primary" icon={<Plus />} onClick={() => onAdd("extra")}>
              Add a meal
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-2">
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onEdit={() => onEdit(log)} onRemove={() => removeLog(log.id)} />
          ))}
          {plan && date === today
            ? SLOT_ORDER.filter((s) => plan.meals[s] && !logs.some((l) => l.mealSlot === s)).map((s) => (
                <div
                  key={s}
                  className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-line-strong bg-cream p-2.5"
                  data-testid="planned-row"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper">
                    <MealSlotIcon slot={s as MealSlot} size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-bold uppercase tracking-wide text-cocoa-soft">
                      {slotLabel(s)} · {slotWindowLabel(s as MealSlot)}
                    </p>
                    <p className="truncate font-display text-[16px] font-bold text-cocoa">{recipeName(plan.meals[s]!.recipeId)}</p>
                    <p className="text-[12px] text-cocoa-faint">Planned, not logged yet</p>
                  </div>
                  <IconButton label={`Log ${slotLabel(s)}`} tone="mint" size={40} onClick={() => onAdd(s)}>
                    <Plus className="h-4 w-4" />
                  </IconButton>
                </div>
              ))
            : null}
          {date === today && plan ? (
            <p className="text-center text-[12px] text-cocoa-faint">
              Planned meals come from <Link href="/today" className="underline">Today</Link>.
            </p>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}

function LogRow({ log, onEdit, onRemove }: { log: MealLog; onEdit: () => void; onRemove: () => void }) {
  const foods = log.recipeId ? [] : log.foodIds;
  const title = log.recipeId
    ? recipeName(log.recipeId) || "Planned meal"
    : log.foodIds.map((id) => FOOD_NAMES.get(id) ?? id).join(", ") || "Something";
  const slot = log.mealSlot;
  return (
    <Card tone={log.reaction ? "berry" : "paper"} className="flex items-start gap-3 p-2.5" data-testid="log-row">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cream-deep">
        {log.recipeId ? <MealArt recipeId={log.recipeId} size={44} /> : foods[0] ? <FoodArt id={foods[0]} size={40} /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {slot !== "extra" ? <MealSlotIcon slot={slot} size={18} /> : null}
          <span className="text-[12px] font-bold uppercase tracking-wide text-cocoa-soft">
            {slotLabel(slot)}
            {slot !== "extra" ? ` · ${slotWindowLabel(slot)}` : ""}
          </span>
        </div>
        <p className="mt-0.5 font-display text-[16px] font-bold leading-tight text-cocoa">{title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <LogFace amount={log.amount} size={28} />
          <span className="text-[13px] font-bold text-cocoa">{LOG_FACE_LABELS[log.amount]}</span>
          {log.reaction ? <Chip tone="berry">Reaction</Chip> : null}
        </div>
        {log.note ? <p className="mt-1 text-[13px] leading-relaxed text-cocoa-soft">{log.note}</p> : null}
        {log.reactionNote ? (
          <p className="mt-1 text-[13px] leading-relaxed text-berry-deep">Reaction: {log.reactionNote}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <IconButton label="Edit entry" size={36} onClick={onEdit}>
          <Pencil className="h-4 w-4" />
        </IconButton>
        <IconButton label="Remove entry" tone="berry" size={36} onClick={onRemove}>
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
    </Card>
  );
}
