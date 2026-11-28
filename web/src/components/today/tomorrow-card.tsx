"use client";

/**
 * TomorrowCard: the evening routine, the last step of Today's loop. Once
 * today's meals are all logged in the evening, Pip sets tomorrow's table by
 * itself, turns it into a shopping list in supermarket order and a short
 * "tonight" prep list. The morning after, the plan is simply there
 * (app-state promotes it when the day arrives).
 */

import { ArrowClockwiseIcon, ArrowsClockwiseIcon, CheckIcon, CopyIcon, MoonStarsIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button, ButtonLink, Dish, IconButton, Panel, Skeleton, cn, useToast } from "@/components/ds";
import { FoodArt } from "@/components/food-art/food-art";
import { ShareButton } from "@/components/share/share-button";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { dayComplete } from "@/lib/domain/praise";
import { missingForPlan, nextDay, prepHints, sectionShopping, shoppingText } from "@/lib/domain/tomorrow";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER } from "@/lib/domain/types";
import { formatDateLong, slotLabel } from "@/lib/format";
import { usePlanner } from "@/lib/use-planner";
import { buzz } from "./log-choices";
import { totalMinutes } from "./meal-facts";

/** From this hour on, a completed day triggers tomorrow's planning. */
export const EVENING_HOUR = 16;

export function TomorrowCard({ now = new Date() }: { now?: Date } = {}) {
  const app = useApp();
  const { state, hydrated, isPro, usageLeftFor } = app;
  const planner = usePlanner();
  const toast = useToast();
  const { profile, plan, logs, pantryFoodIds, tomorrowPlan: stored } = state;
  const today = localIsoDate(now);
  const tomorrow = nextDay(today);
  const complete = dayComplete(plan?.date === today ? plan : null, logs, today);
  const evening = now.getHours() >= EVENING_HOUR;
  const tomorrowPlan = stored?.date === tomorrow ? stored : null;
  const started = useRef(false);

  // Agentic: the plan for tomorrow appears by itself once today is done.
  useEffect(() => {
    if (!hydrated || !profile || !complete || !evening || tomorrowPlan || started.current) return;
    if (!isPro && usageLeftFor(tomorrow) <= 0) return;
    started.current = true;
    void planner.generate({ date: tomorrow });
  }, [hydrated, profile, complete, evening, tomorrowPlan, tomorrow, isPro, usageLeftFor, planner]);

  if (!hydrated || !profile || !evening || !complete) return null;

  const babyName = profile.name || "baby";
  const dateLabel = formatDateLong(tomorrow);

  if (!tomorrowPlan) {
    if (planner.loading) {
      return (
        <Panel aria-live="polite" aria-busy="true">
          <p className="t-body-strong text-fg">Setting tomorrow&apos;s table</p>
          <p className="t-footnote mt-0.5 text-fg-subtle">Four meals, screened for {profile.name || "your baby"}, plus your shopping list.</p>
          <div className="mt-4 space-y-3" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </Panel>
      );
    }
    if (!isPro && usageLeftFor(tomorrow) <= 0) {
      return (
        <Panel>
          <div className="flex items-start gap-3">
            <MoonStarsIcon size={24} weight="duotone" aria-hidden className="mt-0.5 shrink-0 text-brand" />
            <div className="min-w-0 flex-1">
              <p className="t-body-strong text-fg">Tomorrow&apos;s free plan is already used</p>
              <p className="t-footnote mt-0.5 text-fg-subtle">Pro sets tomorrow every evening, unlimited.</p>
            </div>
          </div>
          <ButtonLink href="/pricing" variant="secondary" className="mt-3">
            See Pro
          </ButtonLink>
        </Panel>
      );
    }
    return null;
  }

  const missing = missingForPlan(tomorrowPlan, pantryFoodIds);
  const sections = sectionShopping(missing);
  const checked = app.shoppingChecked;
  const hints = prepHints(tomorrowPlan);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shoppingText(missing, babyName, dateLabel));
      toast.show({ message: "Shopping list copied" });
    } catch {
      toast.show({ message: "Couldn't copy here. The list is still on screen." });
    }
  };

  return (
    <Panel as="section" padded={false} aria-label="Tomorrow's table" data-testid="tomorrow-card" className="overflow-hidden">
      <header className="flex items-start gap-3 px-4 pb-2 pt-4 md:px-5 md:pt-5">
        <MoonStarsIcon size={24} weight="duotone" aria-hidden className="mt-0.5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <h2 className="t-headline text-fg">Tomorrow&apos;s table</h2>
          <p className="t-footnote mt-0.5 text-fg-subtle">{dateLabel}. Set tonight, so the morning just happens.</p>
        </div>
        {isPro ? (
          <IconButton label="Re-plan tomorrow" onClick={() => void planner.generate({ date: tomorrow })} disabled={planner.loading}>
            <ArrowClockwiseIcon size={20} aria-hidden />
          </IconButton>
        ) : null}
      </header>

      {/* meals */}
      <ul className="divide-y divide-hairline" aria-label="Tomorrow's meals">
        {SLOT_ORDER.map((slot) => {
          const pick = tomorrowPlan.meals[slot];
          if (!pick) return null;
          const r = RECIPES.find((x) => x.id === pick.recipeId);
          const href = "/cook/" + encodeURIComponent(pick.recipeId) + "?slot=" + slot + "&date=" + tomorrow;
          return (
            <li key={slot} className="flex items-center gap-1 pr-2">
              <Link href={href} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 transition-colors hover:bg-fg/[0.03] md:pl-5">
                <Dish recipeId={pick.recipeId} size={44} tone={slot} />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate text-fg">{r?.name ?? pick.recipeId}</span>
                  <span className="t-footnote tabular block text-fg-subtle">
                    {slotLabel(slot)}
                    {r ? " · " + totalMinutes(r) + " min" : ""}
                  </span>
                </span>
              </Link>
              <IconButton
                label={"Swap tomorrow's " + slot}
                disabled={planner.swappingSlot === slot}
                aria-busy={planner.swappingSlot === slot || undefined}
                onClick={() => void planner.swap(slot, true, tomorrow)}
              >
                <ArrowsClockwiseIcon size={20} aria-hidden className={planner.swappingSlot === slot ? "motion-safe:animate-spin" : ""} />
              </IconButton>
            </li>
          );
        })}
      </ul>

      {/* tonight */}
      {hints.length > 0 ? (
        <div className="border-t border-hairline px-4 py-4 md:px-5">
          <h3 className="t-body-strong text-fg">Tonight</h3>
          <ul className="mt-1.5 space-y-1.5">
            {hints.map((h) => (
              <li key={h.recipeId} className="t-callout text-fg-muted">
                <span className="font-semibold text-fg">{slotLabel(h.slot)}:</span> {h.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* shopping list */}
      <div className="border-t border-hairline px-4 py-4 md:px-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="t-body-strong text-fg">
            Shopping list{" "}
            <span className="t-footnote tabular font-medium text-fg-subtle">
              {missing.length === 0 ? "all set" : missing.length + (missing.length === 1 ? " item" : " items")}
            </span>
          </h3>
          {missing.length > 0 ? (
            <Button variant="plain" onClick={copy} icon={<CopyIcon size={16} weight="bold" aria-hidden />} className="-mr-2">
              Copy list
            </Button>
          ) : null}
        </div>
        {missing.length === 0 ? (
          <p className="t-footnote mt-1 text-fg-subtle">You have everything for tomorrow. Nothing to shop.</p>
        ) : (
          <div className="mt-2 space-y-3">
            {sections.map((sec) => (
              <div key={sec.name}>
                <p className="t-caption text-fg-subtle">{sec.name}</p>
                <ul className="mt-1">
                  {sec.items.map((it) => {
                    const done = checked.includes(it.foodId);
                    return (
                      <li key={it.foodId}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          onClick={() => {
                            buzz(6);
                            app.toggleShoppingCheck(it.foodId);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-control text-left transition-colors hover:bg-fg/[0.03]"
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-150",
                              done ? "bg-brand text-fg-inverse" : "bg-surface ring-[1.5px] ring-inset ring-hairline-strong",
                            )}
                          >
                            {done ? <CheckIcon size={14} weight="bold" /> : null}
                          </span>
                          <FoodArt id={it.foodId} size={28} />
                          <span className={cn("t-callout min-w-0 flex-1 truncate", done ? "text-fg-subtle line-through" : "text-fg")}>{it.name}</span>
                          <span className="t-caption shrink-0 font-medium text-fg-subtle">for {it.slots.join(", ")}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {missing.length > 0 ? (
            <Button variant="tonal" onClick={() => app.shoppingAddToPantry(missing.map((m) => m.foodId))}>
              I&apos;ve got them all
            </Button>
          ) : null}
          <ShareButton
            title={`Tomorrow's table for ${babyName}`}
            days={[tomorrowPlan]}
            babyName={babyName}
            date={tomorrow}
            profileUnits={profile.units}
            label="Share"
            size="md"
          />
        </div>
      </div>
    </Panel>
  );
}
