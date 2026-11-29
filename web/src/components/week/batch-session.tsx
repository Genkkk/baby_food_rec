"use client";

/**
 * BatchSession (TT-23): the Sunday batch. Up to three batch-cook recipes
 * from the week, one consolidated ingredient checklist, cook mode per
 * recipe, and "froze N portions" into the freezer inventory, which the week
 * page turns into "reheat tonight" hints.
 */

import { ArrowRightIcon, CookingPotIcon, MinusIcon, PlusIcon, SnowflakeIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Button, ButtonLink, Dish, IconButton, List, ListItem, Panel, Section, SectionHeader, Sheet, useToast } from "@/components/ds";
import type { BatchItem, FreezerPortion, ReheatHint } from "@/lib/domain/week";
import { batchChecklist } from "@/lib/domain/week";
import { track } from "@/lib/track";
import { CheckRow } from "./check-row";

export interface BatchSessionProps {
  /** From batchQueue(plans); only the first three are offered. */
  queue: BatchItem[];
  /** From freezerList(freezer). */
  frozen: FreezerPortion[];
  /** From reheatHints(freezer, plans). */
  hints: ReheatHint[];
  onFreeze: (recipeId: string, portions: number) => void;
  /** Render "Start batch session" as the view's primary action. */
  primary?: boolean;
}

const LONG_DAY: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

function portionsLabel(n: number): string {
  return n + (n === 1 ? " portion" : " portions");
}

export function BatchSession({ queue, frozen, hints, onFreeze, primary = false }: BatchSessionProps) {
  const top = useMemo(() => queue.slice(0, 3), [queue]);
  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [portions, setPortions] = useState<Record<string, number>>({});
  const checklist = useMemo(() => batchChecklist(top.map((t) => t.recipeId)), [top]);
  const toast = useToast();

  if (top.length === 0 && frozen.length === 0 && hints.length === 0) return null;

  const start = () => {
    setTicked([]);
    setPortions({});
    setOpen(true);
    track("batch_started", { recipes: top.length });
  };

  const count = top.length === 1 ? "One recipe" : top.length === 2 ? "Two recipes" : "Three recipes";

  return (
    <>
      {top.length > 0 ? (
        <Section aria-labelledby="week-batch">
          <SectionHeader id="week-batch" title="Batch cook" description="Cook once, eat all week." />
          <Panel padded={false} className="overflow-hidden">
            <ul className="divide-y divide-hairline">
              {top.map((b) => (
                <li key={b.recipeId} className="flex items-center gap-3 px-4 py-3">
                  <Dish recipeId={b.recipeId} size={48} tone="neutral" />
                  <div className="min-w-0 flex-1">
                    <p className="t-body-strong truncate text-fg">{b.name}</p>
                    <p className="t-footnote tabular text-fg-subtle">
                      Makes {b.servingsPerBatch}
                      {b.totalMin > 0 ? " · " + b.totalMin + " min" : ""}
                    </p>
                  </div>
                  <span className="t-footnote shrink-0 text-fg-muted">{b.days.join(", ")}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-sunken/50 px-4 py-3">
              <p className="t-footnote min-w-0 flex-1 text-fg-muted">
                {top.length === 1 ? "One of this week’s recipes freezes well." : count.split(" ")[0] + " of this week’s recipes freeze well."}
              </p>
              <Button
                variant={primary ? "primary" : "tonal"}
                icon={<CookingPotIcon size={18} weight="bold" aria-hidden />}
                onClick={start}
              >
                Start batch session
              </Button>
            </div>
          </Panel>
        </Section>
      ) : null}

      {frozen.length > 0 || hints.length > 0 ? (
        <Section aria-labelledby="week-freezer">
          <SectionHeader id="week-freezer" title="Freezer" />
          {hints.length > 0 ? (
            <ul className="mb-3 space-y-2">
              {hints.map((h) => (
                <li key={h.recipeId} className="flex items-start gap-3 rounded-panel bg-info-soft px-4 py-3.5 text-fg">
                  <SnowflakeIcon size={20} weight="bold" aria-hidden className="mt-px shrink-0 text-info" />
                  <div className="min-w-0 flex-1">
                    <p className="t-callout">
                      {h.name} is on {LONG_DAY[h.day] ?? h.day}’s menu and you have {portionsLabel(h.portions)} frozen. Reheat
                      tonight instead of cooking.
                    </p>
                    <Link
                      href={"/cook/" + h.recipeId}
                      className="t-footnote -mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-brand hover:underline"
                    >
                      Open the recipe
                      <ArrowRightIcon size={14} weight="bold" aria-hidden />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {frozen.length > 0 ? (
            <List label="In the freezer">
              {frozen.map((f) => (
                <ListItem
                  key={f.recipeId}
                  leading={<Dish recipeId={f.recipeId} size={40} tone="neutral" />}
                  title={f.name}
                  trailing={
                    <Badge tone="info" className="tabular">
                      ×{f.portions}
                    </Badge>
                  }
                />
              ))}
            </List>
          ) : null}
        </Section>
      ) : null}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Batch session"
        description={count + ", one shop, one afternoon."}
        size="tall"
      >
        <div className="flex flex-col gap-6">
          <div>
            <h3 className="t-body-strong text-fg">You’ll need</h3>
            <p className="t-footnote text-fg-subtle">Every recipe combined. Tick things off as you go.</p>
            <ul className="-mx-4 mt-2 divide-y divide-hairline">
              {checklist.map((ing) => {
                const on = ticked.includes(ing.foodId);
                return (
                  <CheckRow
                    key={ing.foodId}
                    checked={on}
                    onToggle={() => setTicked((t) => (on ? t.filter((x) => x !== ing.foodId) : [...t, ing.foodId]))}
                    label={ing.name}
                    leading={<Dish foodId={ing.foodId} size={36} tone="neutral" />}
                    title={ing.name}
                    subtitle={ing.recipes.join(" · ")}
                    trailing={<span className="t-footnote tabular font-semibold text-fg">{ing.display}</span>}
                  />
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="t-body-strong text-fg">Cook and freeze</h3>
            <ul className="mt-2 space-y-3">
              {top.map((b) => {
                const n = portions[b.recipeId] ?? b.servingsPerBatch;
                const frozenNow = frozen.find((f) => f.recipeId === b.recipeId)?.portions ?? 0;
                return (
                  <li key={b.recipeId} className="rounded-panel bg-sunken p-4">
                    <div className="flex items-center gap-3">
                      <Dish recipeId={b.recipeId} size={48} tone="neutral" halo={false} />
                      <div className="min-w-0 flex-1">
                        <p className="t-body-strong truncate text-fg">{b.name}</p>
                        <p className="t-footnote tabular text-fg-subtle">
                          {b.totalMin > 0 ? b.totalMin + " min · " : ""}makes {b.servingsPerBatch}
                        </p>
                      </div>
                      <ButtonLink
                        href={"/cook/" + b.recipeId}
                        variant="secondary"
                        size="sm"
                        aria-label={"Cook " + b.name}
                        trailingIcon={<ArrowRightIcon size={14} weight="bold" aria-hidden />}
                      >
                        Cook
                      </ButtonLink>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <div role="group" aria-label={"Portions of " + b.name} className="flex items-center gap-1 rounded-full bg-surface p-0.5 ring-1 ring-inset ring-hairline">
                        <IconButton
                          label="Fewer portions"
                          onClick={() => setPortions((p) => ({ ...p, [b.recipeId]: Math.max(1, n - 1) }))}
                          disabled={n <= 1}
                        >
                          <MinusIcon size={16} weight="bold" aria-hidden />
                        </IconButton>
                        <span className="t-body-strong tabular w-6 text-center text-fg" aria-live="polite">
                          {n}
                        </span>
                        <IconButton label="More portions" onClick={() => setPortions((p) => ({ ...p, [b.recipeId]: n + 1 }))}>
                          <PlusIcon size={16} weight="bold" aria-hidden />
                        </IconButton>
                      </div>
                      <Button
                        variant="tonal"
                        className="ml-auto"
                        icon={<SnowflakeIcon size={18} weight="bold" aria-hidden />}
                        onClick={() => {
                          onFreeze(b.recipeId, n);
                          track("batch_froze", { portions: n });
                          toast.show({ message: portionsLabel(n) + " of " + b.name + " in the freezer" });
                        }}
                      >
                        Froze {portionsLabel(n)}
                      </Button>
                    </div>
                    {frozenNow > 0 ? (
                      <p className="t-footnote tabular mt-2 font-semibold text-ok-fg">In the freezer: {portionsLabel(frozenNow)}</p>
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
