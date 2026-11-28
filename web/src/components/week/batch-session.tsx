"use client";

/**
 * BatchSession (TT-23) — the Sunday batch: up to three batch-cook recipes
 * from the week, one consolidated ingredient checklist, cook mode per
 * recipe, and "froze N portions" into the freezer inventory, which the week
 * page turns into "reheat tonight" hints.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { MealArt } from "@/components/food-art/meal-art";
import { FoodArt } from "@/components/food-art/food-art";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Button, Card, CardTitle, Chip, IconButton, SectionTitle, Sheet, Plate } from "@/components/ui";
import type { BatchItem, FreezerPortion, ReheatHint } from "@/lib/domain/week";
import { batchChecklist } from "@/lib/domain/week";
import { track } from "@/lib/track";

export interface BatchSessionProps {
  /** From batchQueue(plans); only the first three are offered. */
  queue: BatchItem[];
  /** From freezerList(freezer). */
  frozen: FreezerPortion[];
  /** From reheatHints(freezer, plans). */
  hints: ReheatHint[];
  onFreeze: (recipeId: string, portions: number) => void;
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <path d="M5 10h10" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <path d="M10 5v10M5 10h10" />
    </svg>
  );
}

export function BatchSession({ queue, frozen, hints, onFreeze }: BatchSessionProps) {
  const top = useMemo(() => queue.slice(0, 3), [queue]);
  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [portions, setPortions] = useState<Record<string, number>>({});
  const checklist = useMemo(() => batchChecklist(top.map((t) => t.recipeId)), [top]);

  if (top.length === 0 && frozen.length === 0 && hints.length === 0) return null;

  const start = () => {
    setTicked([]);
    setPortions({});
    setOpen(true);
    track("batch_started", { recipes: top.length });
  };

  return (
    <>
      {top.length > 0 ? (
        <Card tone="butter" className="mt-8 overflow-hidden p-5">
          <CardTitle sub="Sunday batch session">Cook once, eat three times</CardTitle>
          <p className="mt-1.5 text-[14px] leading-relaxed text-cocoa-soft">
            {top.length} recipes from this week batch-cook well. One shop, one afternoon, and the freezer covers the busy nights.
          </p>
          <ul className="stagger mt-4 space-y-3">
            {top.map((b) => (
              <li key={b.recipeId} className="flex items-center gap-3">
                <Plate size={52}>
                  <MealArt recipeId={b.recipeId} size={40} onPlate />
                </Plate>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-cocoa">{b.name}</p>
                  <p className="text-[12px] text-cocoa-soft">
                    Makes {b.servingsPerBatch} portions · {b.totalMin} min
                  </p>
                </div>
                <Chip tone="paper">{b.days.join(" ")}</Chip>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Button variant="ink" onClick={start}>Start batch session</Button>
          </div>
        </Card>
      ) : null}

      {frozen.length > 0 || hints.length > 0 ? (
        <section className="mt-9" aria-label="Freezer">
          <SectionTitle>Freezer</SectionTitle>
          <ul className="mt-2 flex flex-wrap gap-2">
            {frozen.map((f) => (
              <li key={f.recipeId} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-sky-soft pl-1 pr-3.5 text-[13px] font-bold text-cocoa">
                <Plate size={36} tone="sky"><MealArt recipeId={f.recipeId} size={28} onPlate /></Plate>
                <span className="max-w-[9rem] truncate">{f.name}</span>
                <span className="text-[12px] text-cocoa-faint">×{f.portions}</span>
              </li>
            ))}
          </ul>
          {hints.map((h) => (
            <Link key={h.recipeId} href={"/cook/" + h.recipeId} className="mt-2 block">
              <PipBubble mood="cook" tone="mint">
                {h.name} is in the freezer ({h.portions} portions) and it’s on {h.day} — reheat tonight instead of cooking.
              </PipBubble>
            </Link>
          ))}
        </section>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title="Batch session" tone="butter">
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="font-display text-[17px] font-bold text-cocoa">You’ll need</h3>
            <p className="text-[12px] text-cocoa-soft">All three recipes, combined. Tap to check off.</p>
            <ul className="mt-2 divide-y divide-line">
              {checklist.map((ing) => {
                const on = ticked.includes(ing.foodId);
                return (
                  <li key={ing.foodId}>
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-1.5">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setTicked((t) => (on ? t.filter((x) => x !== ing.foodId) : [...t, ing.foodId]))}
                        aria-label={ing.name}
                        className="draw-check h-5 w-5 shrink-0 accent-peach"
                      />
                      <FoodArt id={ing.foodId} size={28} />
                      <span className={"min-w-0 flex-1 " + (on ? "text-cocoa-faint line-through" : "")}>
                        <span className="block text-[14px] font-bold text-cocoa">{ing.name}</span>
                        <span className="block truncate text-[12px] text-cocoa-soft">{ing.recipes.join(" · ")}</span>
                      </span>
                      <span className="shrink-0 text-[13px] font-bold tabular-nums text-cocoa">{ing.display}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-[17px] font-bold text-cocoa">Cook & freeze</h3>
            <ul className="mt-2 space-y-3">
              {top.map((b) => {
                const n = portions[b.recipeId] ?? b.servingsPerBatch;
                const frozenNow = frozen.find((f) => f.recipeId === b.recipeId)?.portions ?? 0;
                return (
                  <li key={b.recipeId} className="rounded-card bg-paper p-4 shadow-card">
                    <div className="flex items-center gap-3">
                      <Plate size={48}><MealArt recipeId={b.recipeId} size={38} onPlate /></Plate>
                      <div className="min-w-0 flex-1">
                        <Link href={"/cook/" + b.recipeId} className="block truncate text-[14px] font-bold text-cocoa hover:text-peach-deep">
                          Cook {b.name} →
                        </Link>
                        <p className="text-[12px] text-cocoa-soft">{b.totalMin} min · makes {b.servingsPerBatch}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <IconButton label="Fewer portions" tone="secondary" size={44} onClick={() => setPortions((p) => ({ ...p, [b.recipeId]: Math.max(1, n - 1) }))}>
                        <MinusIcon />
                      </IconButton>
                      <span className="w-6 text-center text-[15px] font-bold tabular-nums text-cocoa" aria-live="polite">
                        {n}
                      </span>
                      <IconButton label="More portions" tone="secondary" size={44} onClick={() => setPortions((p) => ({ ...p, [b.recipeId]: n + 1 }))}>
                        <PlusIcon />
                      </IconButton>
                      <Button
                        variant="mint"
                        className="ml-auto"
                        onClick={() => {
                          onFreeze(b.recipeId, n);
                          track("batch_froze", { portions: n });
                        }}
                      >
                        Froze {n} portions
                      </Button>
                    </div>
                    {frozenNow > 0 ? (
                      <p className="mt-1.5 text-[12px] font-bold text-mint-deep">In the freezer: {frozenNow} portions</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Sheet>
    </>
  );
}
