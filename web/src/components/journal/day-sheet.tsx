"use client";

import { useMemo } from "react";
import Link from "next/link";
import { PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useApp } from "@/lib/app-state";
import { FOODS } from "@/data/foods";
import { localIsoDate, logsOn } from "@/lib/domain/tracking";
import { SLOT_ORDER, type LogSlot, type MealLog, type MealSlot } from "@/lib/domain/types";
import { LOG_FACE_LABELS, formatDateLong, recipeName, slotLabel, slotWindowLabel } from "@/lib/format";
import { Badge, Button, Dish, EmptyState, IconButton, Sheet, useToast } from "@/components/ds";
import { LogFace } from "@/components/food-art/log-face";

const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name]));

/** First slot of the day with nothing logged yet (today only); "extra" otherwise. */
export function defaultSlotFor(logs: MealLog[], date: string, today: string): LogSlot {
  if (date !== today) return "extra";
  const taken = new Set(logs.filter((l) => l.date === date).map((l) => l.mealSlot));
  return SLOT_ORDER.find((s) => !taken.has(s)) ?? "extra";
}

/**
 * One day: every entry with how it went, its note and any reaction, the
 * planned-but-not-logged meals of today, and an "Add a meal" way out (never
 * a blank page). Removing an entry is immediate with Undo in the toast.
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
  const { state, removeLog, logMeal } = useApp();
  const toast = useToast();
  const today = localIsoDate();
  const logs = useMemo(() => (date ? logsOn(state.logs, date) : []), [state.logs, date]);
  const plan = date && state.plan?.date === date ? state.plan : null;
  const future = date !== null && date > today;
  const emptyDay = logs.length === 0 && !(plan && date === today);
  const planned = plan && date === today ? SLOT_ORDER.filter((s) => plan.meals[s] && !logs.some((l) => l.mealSlot === s)) : [];

  const remove = (log: MealLog) => {
    const { id: _id, createdAt: _c, ...restore } = log;
    removeLog(log.id);
    toast.show({ message: `${slotLabel(log.mealSlot)} entry removed`, action: { label: "Undo", onClick: () => logMeal(restore) } });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={date ? formatDateLong(date) : "Day"}
      description={
        date && !future && !emptyDay
          ? `${logs.length} ${logs.length === 1 ? "meal" : "meals"} logged${planned.length ? `, ${planned.length} still planned` : ""}`
          : undefined
      }
      footer={
        date && !future && !emptyDay ? (
          <Button size="lg" block icon={<PlusIcon size={18} weight="bold" />} onClick={() => onAdd(defaultSlotFor(state.logs, date, today))}>
            Add a meal
          </Button>
        ) : undefined
      }
    >
      {date && future ? (
        <EmptyState className="py-8" art={<Dish size={72} />} title="Not yet" body="This day hasn't happened. Come back after breakfast." />
      ) : emptyDay ? (
        <EmptyState
          className="py-8"
          art={<Dish size={72} />}
          title="Nothing logged"
          body="Add what was eaten. Even one meal helps plans fit what works."
          action={
            <Button icon={<PlusIcon size={18} weight="bold" />} onClick={() => onAdd("extra")}>
              Add a meal
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {logs.length > 0 ? (
            <ul aria-label="Logged meals" className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface ring-1 ring-inset ring-hairline">
              {logs.map((log) => (
                <LogRow key={log.id} log={log} onEdit={() => onEdit(log)} onRemove={() => remove(log)} />
              ))}
            </ul>
          ) : null}

          {planned.length > 0 ? (
            <div>
              <p className="t-footnote mb-2 font-semibold text-fg-muted">Planned, not logged yet</p>
              <ul className="divide-y divide-hairline overflow-hidden rounded-panel bg-sunken/60">
                {planned.map((s) => (
                  <li key={s} className="flex items-center gap-3 px-3 py-2.5" data-testid="planned-row">
                    <Dish recipeId={plan!.meals[s]!.recipeId} size={44} tone={s} className="opacity-70" />
                    <div className="min-w-0 flex-1">
                      <p className="t-footnote text-fg-muted">
                        {slotLabel(s)}, {slotWindowLabel(s as MealSlot)}
                      </p>
                      <p className="t-body-strong line-clamp-2 text-fg">{recipeName(plan!.meals[s]!.recipeId)}</p>
                    </div>
                    <IconButton label={`Log ${slotLabel(s)}`} variant="tonal" onClick={() => onAdd(s)}>
                      <PlusIcon size={18} weight="bold" />
                    </IconButton>
                  </li>
                ))}
              </ul>
              <p className="t-footnote mt-2 text-center text-fg-muted">
                Planned meals come from{" "}
                <Link href="/today" className="font-semibold text-brand underline-offset-2 hover:underline">
                  Today
                </Link>
                .
              </p>
            </div>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}

function LogRow({ log, onEdit, onRemove }: { log: MealLog; onEdit: () => void; onRemove: () => void }) {
  const title = log.recipeId
    ? recipeName(log.recipeId) || "Planned meal"
    : log.foodIds.map((id) => FOOD_NAMES.get(id) ?? id).join(", ") || "Something";
  const slot = log.mealSlot;
  return (
    <li className="flex items-start gap-3 p-3" data-testid="log-row">
      <Dish recipeId={log.recipeId} foodId={log.recipeId ? null : log.foodIds[0]} size={52} tone={slot === "extra" ? "neutral" : slot} />
      <div className="min-w-0 flex-1">
        <p className="t-footnote text-fg-muted">
          {slotLabel(slot)}
          {slot !== "extra" ? `, ${slotWindowLabel(slot)}` : ""}
        </p>
        <p className="t-body-strong mt-0.5 text-fg">{title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="t-footnote flex items-center gap-1.5 font-semibold text-fg-muted">
            <LogFace amount={log.amount} size={22} />
            {LOG_FACE_LABELS[log.amount]}
          </span>
          {log.reaction ? <Badge tone="danger">Reaction</Badge> : null}
        </div>
        {log.note ? <p className="t-footnote mt-1.5 text-fg-muted">{log.note}</p> : null}
        {log.reactionNote ? <p className="t-footnote mt-1 font-medium text-danger">Reaction: {log.reactionNote}</p> : null}
      </div>
      <div className="-mr-1.5 -mt-1.5 flex shrink-0 flex-col">
        <IconButton label="Edit entry" onClick={onEdit}>
          <PencilSimpleIcon size={18} />
        </IconButton>
        <IconButton label="Remove entry" onClick={onRemove} className="text-danger">
          <TrashIcon size={18} />
        </IconButton>
      </div>
    </li>
  );
}
