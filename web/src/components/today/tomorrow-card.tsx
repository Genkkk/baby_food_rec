"use client";

import { useEffect, useRef, useState } from "react";
import { Pip } from "@/components/pip/pip";
import { MealArt } from "@/components/food-art/meal-art";
import { FoodArt } from "@/components/food-art/food-art";
import { MealSlotIcon } from "@/components/food-art/icons";
import { Button, Card, Chip, IconButton } from "@/components/ui";
import { ShareButton } from "@/components/share/share-button";
import { useApp } from "@/lib/app-state";
import { usePlanner } from "@/lib/use-planner";
import { dayComplete } from "@/lib/domain/praise";
import { missingForPlan, nextDay, prepHints, sectionShopping, shoppingText } from "@/lib/domain/tomorrow";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, type MealSlot } from "@/lib/domain/types";
import { RECIPES } from "@/data/recipes";
import { formatDateLong } from "@/lib/format";

/**
 * TomorrowCard — the evening routine. Once today's meals are all logged,
 * Pip sets tomorrow's table, turns it into a supermarket-order shopping
 * list and a short "do tonight" list. The morning after, the plan is simply
 * there (promoted by app-state when the day arrives).
 */

/** From this hour on, a completed day triggers tomorrow's planning. */
export const EVENING_HOUR = 16;

export function TomorrowCard({ now = new Date() }: { now?: Date } = {}) {
  const app = useApp();
  const { state, hydrated, isPro, usageLeftFor } = app;
  const planner = usePlanner();
  const { profile, plan, logs, pantryFoodIds, tomorrowPlan: stored } = state;
  const today = localIsoDate(now);
  const tomorrow = nextDay(today);
  const hour = now.getHours();
  const complete = dayComplete(plan?.date === today ? plan : null, logs, today);
  const evening = hour >= EVENING_HOUR;
  const tomorrowPlan = stored?.date === tomorrow ? stored : null;
  const started = useRef(false);
  const [copied, setCopied] = useState(false);

  // Agentic: the plan for tomorrow appears by itself once today is done.
  useEffect(() => {
    if (!hydrated || !profile || !complete || !evening || tomorrowPlan || started.current) return;
    if (!isPro && usageLeftFor(tomorrow) <= 0) return;
    started.current = true;
    void planner.generate({ date: tomorrow });
  }, [hydrated, profile, complete, evening, tomorrowPlan, tomorrow, isPro, usageLeftFor, planner]);

  if (!hydrated || !profile || !evening || !complete) return null;

  const missing = missingForPlan(tomorrowPlan, pantryFoodIds);
  const sections = sectionShopping(missing);
  const checked = app.shoppingChecked;
  const hints = prepHints(tomorrowPlan);
  const dateLabel = formatDateLong(tomorrow);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shoppingText(missing, profile.name || "baby", dateLabel));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable — the list is still on screen */
    }
  };

  if (!tomorrowPlan) {
    if (planner.loading) {
      return (
        <Card tone="cream" className="flex items-center gap-3 p-4" aria-live="polite" aria-busy>
          <Pip mood="thinking" size={48} animated />
          <div>
            <p className="font-display text-[16px] font-bold text-cocoa">Setting tomorrow&apos;s table…</p>
            <p className="text-[13px] text-cocoa-soft">Four meals, screened for {profile.name || "your baby"}, plus your shopping list.</p>
          </div>
        </Card>
      );
    }
    if (!isPro && usageLeftFor(tomorrow) <= 0) {
      return (
        <Card tone="butter" className="flex items-center gap-3 p-4">
          <Pip mood="happy" size={44} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[16px] font-bold text-cocoa">Tomorrow&apos;s free plan is already used</p>
            <p className="text-[13px] text-cocoa-soft">Pro sets tomorrow every evening, unlimited.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => routerPush("/pricing")}>
            See Pro
          </Button>
        </Card>
      );
    }
    return null;
  }

  return (
    <Card tone="cream" className="animate-pop overflow-hidden p-4" aria-label="Tomorrow's table" data-testid="tomorrow-card">
      <div className="flex items-start gap-3">
        <Pip mood="cook" size={56} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-wide text-cocoa-faint">{dateLabel}</p>
          <h2 className="font-display text-[20px] font-extrabold leading-tight tracking-tight text-cocoa">Tomorrow&apos;s table</h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-cocoa-soft">
            Set tonight, so the morning just happens. Tap a meal to see how to make it.
          </p>
        </div>
        <ShareButton
          title={`Tomorrow's table for ${profile.name || "baby"}`}
          days={[tomorrowPlan]}
          babyName={profile.name || "baby"}
          date={tomorrow}
          profileUnits={profile.units}
          label="Share"
          className="shrink-0"
        />
        {isPro ? (
          <IconButton label="Re-plan tomorrow" tone="secondary" onClick={() => void planner.generate({ date: tomorrow })} disabled={planner.loading}>
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M16 8a6 6 0 0 0-10.5-2.5M4 12a6 6 0 0 0 10.5 2.5" />
              <path d="M16 3v5h-5M4 17v-5h5" />
            </svg>
          </IconButton>
        ) : null}
      </div>

      {/* meals */}
      <ul className="mt-3 space-y-1.5">
        {SLOT_ORDER.map((slot) => {
          const pick = tomorrowPlan.meals[slot];
          if (!pick) return null;
          const r = RECIPES.find((x) => x.id === pick.recipeId);
          return (
            <li key={slot} className="flex items-center gap-2.5 rounded-2xl bg-paper px-2.5 py-2">
              <MealSlotIcon slot={slot} size={18} />
              <MealArt recipeId={pick.recipeId} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold leading-tight text-cocoa">{r?.name ?? pick.recipeId}</p>
                <p className="nums text-[12px] text-cocoa-soft">
                  {slot === "breakfast" ? "Breakfast" : slot === "lunch" ? "Lunch" : slot === "snack" ? "Snack" : "Dinner"}
                  {r ? " · " + (r.prepMin + r.cookMin) + " min" : ""}
                </p>
              </div>
              <a
                href={"/cook/" + encodeURIComponent(pick.recipeId) + "?slot=" + slot + "&date=" + tomorrow}
                className="rounded-full px-2 py-1 font-display text-[12px] font-bold text-peach-deep hover:bg-peach-soft"
              >
                How to
              </a>
              <IconButton
                label={"Swap tomorrow's " + slot}
                tone="ghost"
                size={44}
                disabled={planner.swappingSlot === slot}
                onClick={() => void planner.swap(slot, true, tomorrow)}
              >
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 7h10l-2.5-2.5M16 13H6l2.5 2.5" />
                </svg>
              </IconButton>
            </li>
          );
        })}
      </ul>

      {/* shopping list */}
      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-[16px] font-bold text-cocoa">
            Shopping list <span className="nums text-cocoa-soft">· {missing.length === 0 ? "all set" : missing.length + (missing.length === 1 ? " thing" : " things")}</span>
          </h3>
          {missing.length > 0 ? (
            <button type="button" onClick={copy} className="min-h-11 rounded-full px-2 font-display text-[12px] font-bold text-peach-deep hover:bg-peach-soft">
              {copied ? "Copied!" : "Copy list"}
            </button>
          ) : null}
        </div>
        {missing.length === 0 ? (
          <p className="mt-1 text-[13px] text-cocoa-soft">You have everything for tomorrow. Nothing to shop.</p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {sections.map((sec) => (
              <li key={sec.name}>
                <p className="text-[11px] font-bold uppercase tracking-wide text-cocoa-faint">{sec.name}</p>
                <ul className="mt-1 space-y-1">
                  {sec.items.map((it) => {
                    const done = checked.includes(it.foodId);
                    return (
                      <li key={it.foodId}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          onClick={() => {
                            navigator.vibrate?.(6);
                            app.toggleShoppingCheck(it.foodId);
                          }}
                          className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 text-left transition-colors hover:bg-paper"
                        >
                          <span
                            aria-hidden
                            className={
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors " +
                              (done ? "border-mint-deep bg-mint" : "border-line-strong bg-paper")
                            }
                          >
                            {done ? (
                              <svg viewBox="0 0 16 16" className="draw-check h-4 w-4" fill="none" stroke="#1E7F5C" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                              </svg>
                            ) : null}
                          </span>
                          <FoodArt id={it.foodId} size={28} />
                          <span className={"min-w-0 flex-1 truncate text-[14px] font-bold " + (done ? "text-cocoa-faint line-through" : "text-cocoa")}>{it.name}</span>
                          <span className="text-[11px] font-bold text-cocoa-faint">for {it.slots.join(", ")}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
        {missing.length > 0 ? (
          <Button
            variant="mint"
            size="sm"
            className="mt-2"
            onClick={() => app.shoppingAddToPantry(missing.map((m) => m.foodId))}
          >
            I&apos;ve got them all
          </Button>
        ) : null}
      </div>

      {/* tonight */}
      {hints.length > 0 ? (
        <div className="mt-4 rounded-2xl bg-butter-soft p-3">
          <h3 className="font-display text-[15px] font-bold text-cocoa">Tonight</h3>
          <ul className="mt-1 space-y-1.5">
            {hints.map((h) => (
              <li key={h.recipeId} className="flex items-start gap-2 text-[13px] leading-relaxed text-cocoa-soft">
                <Chip tone="butter" className="shrink-0 uppercase">
                  {h.slot}
                </Chip>
                <span>{h.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

function routerPush(href: string) {
  window.location.assign(href);
}
