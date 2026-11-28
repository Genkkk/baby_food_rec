"use client";

/**
 * WeekScreen — "Plan the week" (TT-09), the Sunday batch session (TT-23)
 * and the travel-mode entry point (TT-24). Seven days plan themselves
 * lazily, one date at a time, through /api/plan; the cache lives in
 * localStorage so revisits are instant. Free users see Monday as a preview.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MealArt } from "@/components/food-art/meal-art";
import { FoodArt } from "@/components/food-art/food-art";
import { SLOT_DOT, SLOT_TONE } from "@/components/today/meal-facts";
import { PipBubble } from "@/components/pip/pip-bubble";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { Pip } from "@/components/pip/pip";
import { Button, Card, CardTitle, Chip, EmptyState, Group, Plate, ProgressBar, SectionTitle, Sheet } from "@/components/ui";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import {
  batchQueue,
  consolidatedSections,
  consolidatedShopping,
  freezerList,
  mergeWeek,
  reheatHints,
  staplesRow,
  weekRange,
  weekShoppingText,
  weekdayLongOf,
  type WeekDay,
} from "@/lib/domain/week";
import { SLOT_ORDER, type DayPlan, type MealSlot, type PlanHistoryEntry } from "@/lib/domain/types";
import { formatDateShort, slotLabel } from "@/lib/format";
import { track } from "@/lib/track";
import { BatchSession } from "./batch-session";
import { useWeekPlanner } from "./week-planner";
import {
  clearWeekPlans,
  loadFreezer,
  loadWeekPlans,
  loadWeekShopping,
  saveFreezer,
  saveWeekPlans,
  saveWeekShopping,
  type Freezer,
} from "./week-store";

function shortName(name: string): string {
  return name.split(/[,(]/)[0].trim();
}

function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  lock: "M5 9V7a5 5 0 0 1 10 0v2M4 9h12v8H4z",
  copy: "M7 7h9v10H7zM4 13V3h9",
  refresh: "M4 10a6 6 0 0 1 11-3.5M16 10a6 6 0 0 1-11 3.5M15 3v4h-4M5 17v-4h4",
  plane: "M3 14l14-5-7 7-2-2-5 0zM10 2v5",
  swap: "M4 7h10l-2.5-2.5M16 13H6l2.5 2.5",
};

// ---------------- the week grid: seven day columns of plates ----------------

/** Fixed row heights so the slot rail and every day column line up. */
const HEAD_H = "h-[68px]";
const CELL_H = "h-[154px]";

/** The sticky left rail: one slot label per row of plates. */
function SlotRail() {
  return (
    <div aria-hidden className="sticky left-0 z-10 flex w-9 shrink-0 flex-col bg-cream">
      <div className={HEAD_H} />
      {SLOT_ORDER.map((slot) => (
        <div key={slot} className={CELL_H + " flex flex-col items-center justify-center gap-1.5"}>
          <span className={"h-2 w-2 rounded-full " + SLOT_DOT[slot]} />
          <span className="kicker text-cocoa-faint [writing-mode:vertical-rl] rotate-180">{slotLabel(slot)}</span>
        </div>
      ))}
    </div>
  );
}

function DayColumn({
  day,
  locked,
  planning,
  onSwap,
  swappingSlot,
}: {
  day: WeekDay;
  locked: boolean;
  planning: boolean;
  onSwap: (slot: MealSlot) => void;
  swappingSlot: MealSlot | null;
}) {
  const recipes = useMemo(() => new Map(RECIPES.map((r) => [r.id, r] as const)), []);
  const ink = day.isToday;
  return (
    <li
      aria-label={day.weekday + " " + day.date + (locked ? " (Pro)" : "")}
      className={
        "flex w-[112px] shrink-0 snap-start flex-col rounded-[22px] " +
        (ink ? "bg-ink text-cream shadow-float " : "bg-paper text-cocoa shadow-card ") +
        (day.isPast && !ink ? "opacity-70 " : "")
      }
    >
      <div className={HEAD_H + " flex flex-col items-center justify-center"}>
        <span className={"kicker " + (ink ? "text-butter" : "text-cocoa-faint")}>{day.isToday ? "Today" : day.weekday}</span>
        <span className="nums font-display text-[26px] font-extrabold leading-none">{Number(day.date.slice(8))}</span>
      </div>
      <ul className="flex flex-col">
        {SLOT_ORDER.map((slot) => {
          const pick = locked ? null : (day.plan?.meals[slot] ?? null);
          const recipe = pick ? (recipes.get(pick.recipeId) ?? null) : null;
          const waiting = !locked && (planning || (!day.plan && !day.isPast));
          const swappingThis = swappingSlot === slot;
          return (
            <li
              key={slot}
              aria-label={slotLabel(slot)}
              className={CELL_H + " flex flex-col items-center border-t px-1.5 pt-2.5 " + (ink ? "border-white/10" : "border-line")}
            >
              {recipe && !locked ? (
                <>
                  <Link
                    href={"/cook/" + recipe.id + "?slot=" + slot + "&date=" + day.date}
                    className="group flex w-full flex-col items-center gap-1.5 rounded-2xl text-center"
                  >
                    <span className={"rounded-full transition-transform duration-150 ease-out group-active:scale-95 " + (swappingThis ? "animate-pulse" : "")}>
                      <Plate size={54} tone={ink ? "paper" : SLOT_TONE[slot]}>
                        <MealArt recipeId={recipe.id} size={42} onPlate />
                      </Plate>
                    </span>
                    <span className={"line-clamp-2 min-h-[28px] text-[11.5px] font-bold leading-[1.2] " + (ink ? "text-cream group-hover:text-butter" : "text-cocoa group-hover:text-peach-deep")}>
                      {shortName(recipe.name)}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onSwap(slot)}
                    disabled={swappingThis}
                    aria-label={"Swap " + slotLabel(slot).toLowerCase() + " on " + weekdayLongOf(day.date)}
                    className={
                      "mt-auto mb-1 inline-flex h-11 w-full items-center justify-center gap-1 rounded-full text-[12px] font-bold transition-colors disabled:opacity-50 " +
                      (ink ? "text-cream/80 hover:bg-white/10 hover:text-cream" : "text-cocoa-faint hover:bg-cocoa/[0.06] hover:text-cocoa")
                    }
                  >
                    <Icon d={ICONS.swap} className="h-3.5 w-3.5" />
                    {swappingThis ? "Swapping…" : "Swap"}
                  </button>
                </>
              ) : (
                <div className="flex w-full flex-col items-center gap-1.5 text-center">
                  {locked ? (
                    <span className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-cream-deep text-cocoa-faint">
                      <Icon d={ICONS.lock} />
                    </span>
                  ) : waiting ? (
                    <span className={"h-[54px] w-[54px] animate-pulse rounded-full " + (ink ? "bg-white/10" : "bg-cream-deep")} aria-hidden />
                  ) : (
                    <Plate size={54} empty />
                  )}
                  <span className={"min-h-[28px] text-[11.5px] leading-[1.2] " + (ink ? "text-cream/80" : "text-cocoa-faint")}>
                    {locked ? "Pro" : waiting ? "Planning…" : day.isPast ? "Past" : "Nothing planned"}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

// ---------------- the screen ----------------

export function WeekScreen({ now = new Date() }: { now?: Date }) {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const router = useRouter();
  const planner = useWeekPlanner();
  const today = localIsoDate(now);
  const dates = useMemo(() => weekRange(now), [today]); // eslint-disable-line react-hooks/exhaustive-deps
  const weekStart = dates[0];
  const weekEnd = dates[dates.length - 1];
  const profile = state.profile;
  const ageMonths = profile ? ageInMonths(profile.birthDate, now) : 0;

  const [plans, setPlans] = useState<Record<string, DayPlan> | null>(null);
  const [checked, setChecked] = useState<string[] | null>(null);
  const [freezer, setFreezer] = useState<Freezer>({});
  const [planning, setPlanning] = useState<string | null>(null);
  const [paywall, setPaywall] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [copyText, setCopyText] = useState<string | null>(null);
  const [swapNote, setSwapNote] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<{ date: string; slot: MealSlot } | null>(null);
  const busyRef = useRef(false);
  const trackedWeek = useRef<string | null>(null);

  useEffect(() => setPlans(loadWeekPlans(weekStart)), [weekStart]);
  useEffect(() => setChecked(loadWeekShopping(weekStart)), [weekStart]);
  useEffect(() => setFreezer(loadFreezer()), []);

  // Today's plan belongs on the strip when the week contains today.
  const allPlans = useMemo(() => {
    const list: DayPlan[] = Object.values(plans ?? {});
    if (state.plan?.date && dates.includes(state.plan.date)) list.push(state.plan);
    return list;
  }, [plans, state.plan, dates]);

  const wanted = isPro ? dates : [weekStart];
  const missing = useMemo(
    () => (plans === null ? [] : wanted.filter((d) => !(d in plans) && state.plan?.date !== d)),
    [plans, wanted, state.plan],
  );

  // Lazy planning: one date at a time, never blocking, never two at once.
  const { generate, quotaHit, error: planError } = planner;
  useEffect(() => {
    if (!hydrated || !profile || plans === null || ageMonths < 4) return;
    if (planning !== null || busyRef.current || quotaHit || planError) return;
    if (missing.length === 0) return;
    const date = missing[0];
    busyRef.current = true;
    setPlanning(date);
    // Treat the days already set this week (plus today's table) as served so
    // the planner varies the whole week rather than repeating one breakfast.
    const weekHistory: PlanHistoryEntry[] = Object.entries(plans ?? {})
      .flatMap(([d, p]) => (SLOT_ORDER as readonly MealSlot[])
        .filter((s) => p.meals[s])
        .map((s) => ({ date: d, mealSlot: s, recipeId: p.meals[s]!.recipeId, action: "served" as const })));
    if (state.plan && wanted.includes(state.plan.date)) {
      for (const s of SLOT_ORDER) {
        const pick = state.plan.meals[s];
        if (pick) weekHistory.push({ date: state.plan.date, mealSlot: s, recipeId: pick.recipeId, action: "served" });
      }
    }
    void generate(date, weekHistory).then((plan) => {
      busyRef.current = false;
      setPlanning(null);
      if (!plan) return;
      setPlans((prev) => {
        const next = { ...(prev ?? {}), [date]: plan };
        saveWeekPlans(weekStart, next);
        return next;
      });
    });
  }, [hydrated, profile, plans, ageMonths, planning, quotaHit, planError, missing, generate, weekStart]);

  // Count the week once, when every wanted day is set.
  useEffect(() => {
    if (plans === null || missing.length > 0 || planning !== null) return;
    const days = wanted.filter((d) => d in plans || state.plan?.date === d).length;
    if (days === 0 || trackedWeek.current === weekStart) return;
    trackedWeek.current = weekStart;
    track("week_planned", { days, pro: isPro });
  }, [plans, missing, planning, wanted, state.plan, weekStart, isPro]);

  const days = useMemo(() => mergeWeek(allPlans, today, dates), [allPlans, today, dates]);
  const shopping = useMemo(() => consolidatedShopping(allPlans, state.pantryFoodIds), [allPlans, state.pantryFoodIds]);
  const sections = useMemo(() => consolidatedSections(shopping), [shopping]);
  const staples = useMemo(() => staplesRow(allPlans, state.pantryFoodIds), [allPlans, state.pantryFoodIds]);
  const queue = useMemo(() => batchQueue(allPlans), [allPlans]);
  const hints = useMemo(() => reheatHints(freezer, allPlans), [freezer, allPlans]);
  const frozen = useMemo(() => freezerList(freezer), [freezer]);

  const toggleChecked = useCallback(
    (foodId: string) =>
      setChecked((prev) => {
        const cur = prev ?? [];
        const next = cur.includes(foodId) ? cur.filter((x) => x !== foodId) : [...cur, foodId];
        saveWeekShopping(weekStart, next);
        return next;
      }),
    [weekStart],
  );

  const copyList = async () => {
    const text = weekShoppingText(shopping, profile?.name ?? "Baby", "the week of " + formatDateShort(weekStart));
    track("week_shopping_copied", { items: shopping.length });
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no_clipboard");
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyText(text); // manual copy still gets the list — no dead end
    }
  };

  const addAllToPantry = () => {
    const ids = shopping.map((i) => i.foodId).filter((id) => !state.pantryFoodIds.includes(id));
    if (ids.length === 0) return;
    app.setPantry([...state.pantryFoodIds, ...ids]);
    track("week_pantry_add_all", { items: ids.length });
  };

  const handleSwap = async (day: WeekDay, slot: MealSlot) => {
    const current = day.plan?.meals[slot]?.recipeId ?? null;
    setSwapNote(null);
    setSwapping({ date: day.date, slot });
    const pick = await planner.swap(day.date, slot, current);
    setSwapping(null);
    if (!pick || pick.recipeId === current) {
      setSwapNote(
        "No safe swap for " + slotLabel(slot).toLowerCase() + " on " + weekdayLongOf(day.date) + " under your rules — keeping the original.",
      );
      return;
    }
    if (day.date === today && state.plan?.date === today) app.swapMealInPlan(slot, pick);
    setPlans((prev) => {
      const prevPlan = prev?.[day.date];
      if (!prevPlan) return prev;
      const next = { ...prev, [day.date]: { ...prevPlan, meals: { ...prevPlan.meals, [slot]: pick } } };
      saveWeekPlans(weekStart, next);
      return next;
    });
    track("week_swap", { slot });
  };

  const replan = () => {
    clearWeekPlans();
    setPlans({});
    setSwapNote(null);
    planner.clearErrors();
    trackedWeek.current = null;
    track("week_replanned");
  };

  const setTravel = (on: boolean) => {
    app.setMode(on ? "travel" : null);
    track(on ? "travel_mode_on" : "travel_mode_off");
  };

  const freeze = useCallback((recipeId: string, portions: number) => {
    setFreezer((prev) => {
      const next = { ...prev, [recipeId]: (prev[recipeId] ?? 0) + portions };
      saveFreezer(next);
      return next;
    });
  }, []);

  const openPaywall = (reason: string) => {
    setPaywallReason(reason);
    setPaywall(true);
    track("paywall_view", { from: "week" });
  };

  // ---- waking up ----
  if (!hydrated) {
    return (
      <div className="flex flex-col items-center gap-3 pt-24">
        <PipBubble mood="thinking" size={48}>
          Waking Pip up…
        </PipBubble>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="pt-6">
        <EmptyState
          art={<PipBubble mood="wave" size={48} />}
          title="Set your baby’s table first"
          body="Tell Pip about your baby and the week plans itself — seven days, one shopping list."
          action={<Button size="lg" onClick={() => router.push("/onboarding")}>Meet Pip</Button>}
        />
      </div>
    );
  }
  if (ageMonths < 4) {
    return (
      <div className="pt-6">
        <EmptyState
          art={<PipBubble mood="sleepy" size={48} />}
          title="Milk only for now"
          body={profile.name + " is under 4 months — the weekly table starts with first foods around 6 months."}
          action={<Button variant="secondary" onClick={() => router.push("/explore")}>Browse the library</Button>}
        />
      </div>
    );
  }

  const travel = app.mode === "travel";
  const setDays = wanted.filter((d) => d in (plans ?? {}) || state.plan?.date === d).length;
  const totalMeals = days.reduce((n, d) => n + SLOT_ORDER.filter((s) => d.plan?.meals[s]).length, 0);
  const done = wanted.length - missing.length;
  const headerLine = planning
    ? "Planning " + weekdayLongOf(planning) + "…"
    : quotaHit
      ? "Today’s free plan is already on the table — the week stays as it is."
      : isPro
        ? setDays === 0
          ? "Setting seven days — I’ll do it one day at a time."
          : setDays + (setDays === 1 ? " day" : " days") + " set, " + totalMeals + " meals. " +
            (queue.length > 0 ? "Sunday batch: " + queue[0].name + " makes " + queue[0].servingsPerBatch + " portions." : "Swap anything; the shopping list follows.")
        : "Monday is set as a preview. Pro plans all seven days with one shopping list and a Sunday batch.";
  const checkedList = checked ?? [];

  return (
    <div className="pb-4">
      <header className="mb-4 mt-1 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="kicker nums text-cocoa-faint">
            {formatDateShort(weekStart)} – {formatDateShort(weekEnd)} · {profile.name}
          </p>
          <h1 className="mt-1 font-display text-[40px] font-extrabold leading-[0.98] text-cocoa">The week</h1>
        </div>
      </header>

      <div className="flex items-center gap-3" aria-live="polite">
        <Pip mood={travel ? "sleepy" : planning ? "thinking" : quotaHit ? "worried" : "happy"} size={40} animated={planning !== null} className="shrink-0" />
        <p className="min-w-0 text-[15px] font-semibold leading-snug text-cocoa">{headerLine}</p>
      </div>
      {planning ? (
        <div className="mt-3">
          <ProgressBar value={done / wanted.length} tone="peach" label="Planning the week" />
        </div>
      ) : null}
      {planner.offline ? (
        <p className="mt-3 rounded-2xl bg-sky-soft px-4 py-3 text-[14px] font-semibold text-sky-deep">
          Offline week — Pip planned these on your phone with the same safety rules. They re-sync when you’re back online.
        </p>
      ) : null}
      {planError ? (
        <div role="alert" className="mt-3 flex items-start gap-2">
          <PipBubble mood="worried" tone="berry" className="min-w-0 flex-1">
            {planError}
          </PipBubble>
          <Button variant="secondary" onClick={planner.clearErrors}>
            Try again
          </Button>
        </div>
      ) : null}


      <section className="mt-6" aria-label="This week’s meals">
        <SectionTitle
          kicker={isPro ? "Swipe the week" : undefined}
          action={
            isPro ? (
              <Button variant="secondary" icon={<Icon d={ICONS.refresh} />} onClick={replan} disabled={planning !== null}>
                Re-plan week
              </Button>
            ) : null
          }
        >
          {isPro ? "Seven days" : "Monday preview"}
        </SectionTitle>
        <div data-scroll-x className="-mx-4 flex snap-x snap-mandatory scroll-pl-12 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]">
          <SlotRail />
          <ol className="stagger flex gap-2 pl-1">
            {days.map((day) => {
              const locked = !isPro && day.date !== weekStart;
              return (
                <DayColumn
                  key={day.date}
                  day={day}
                  locked={locked}
                  planning={planning === day.date}
                  onSwap={(slot) => void handleSwap(day, slot)}
                  swappingSlot={swapping?.date === day.date ? swapping.slot : null}
                />
              );
            })}
          </ol>
        </div>
        {swapNote ? (
          <div className="mt-3 flex items-start gap-2">
            <PipBubble mood="thinking" tone="butter" className="min-w-0 flex-1">
              {swapNote}
            </PipBubble>
            <Button variant="ghost" className="h-11" onClick={() => setSwapNote(null)}>
              Got it
            </Button>
          </div>
        ) : null}
        {!isPro ? (
          <Card tone="plum" className="mt-3 p-5">
            <CardTitle sub="TinyTable Pro">See the whole week</CardTitle>
            <p className="mt-1.5 text-[14px] leading-relaxed text-cream/85">
              Seven days planned in one go, one consolidated shopping list, swaps on any day and a Sunday batch session.
            </p>
            <div className="mt-3">
              <Button onClick={() => openPaywall("Monday is a preview — Pro plans all seven days with one shopping list.")}>Unlock with Pro</Button>
            </div>
          </Card>
        ) : null}
        {quotaHit ? (
          <Card tone="peach" className="mt-3 p-5">
            <CardTitle sub="Your plans stay">That’s the free plan used for today</CardTitle>
            <p className="mt-1.5 text-[13px] leading-relaxed text-cocoa-soft">
              Pro plans the whole week without a daily limit.
            </p>
            <div className="mt-3">
              <Button onClick={() => openPaywall("The free plan for today is used — Pro has no daily limit.")}>See Pro</Button>
            </div>
          </Card>
        ) : null}
      </section>

      <Card tone={travel ? "sky" : "paper"} className="mt-8 p-5">
        <CardTitle sub="Travel mode">Away this week?</CardTitle>
        {travel ? (
          <>
            <p className="mt-2 text-[14px] leading-relaxed text-cocoa-soft">
              Travel mode is on — Pip keeps meals no-cook and pouch-friendly until you’re back. Logging still works offline.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setTravel(false)}>
                Turn off
              </Button>
              <Button variant="ghost" onClick={() => router.push("/today")}>
                Back to today
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-[14px] leading-relaxed text-cocoa-soft">
              Going somewhere? Pip swaps the week for no-cook, pouch-friendly meals and picks it back up when you’re home.
            </p>
            <div className="mt-3">
              <Button variant="secondary" icon={<Icon d={ICONS.plane} />} onClick={() => setTravel(true)}>
                We’re away
              </Button>
            </div>
          </>
        )}
      </Card>

      <BatchSession queue={queue} frozen={frozen} hints={hints} onFreeze={freeze} />

      <section className="mt-9" aria-label="This week’s shopping">
        <SectionTitle
          action={
            <Button variant="secondary" icon={<Icon d={ICONS.copy} />} onClick={() => void copyList()} disabled={shopping.length === 0}>
              {copied ? "Copied" : "Copy list"}
            </Button>
          }
        >
          This week’s shopping
        </SectionTitle>
        {shopping.length === 0 ? (
          <PipBubble className="mt-3" mood="happy" tone="mint">
            {setDays === 0 ? "The list fills in as the week is planned." : "You have everything for the week — nice."}
          </PipBubble>
        ) : (
          <>
          {sections.map((s) => (
            <div key={s.name} className="mt-4">
              <h3 className="kicker mb-1.5 px-1 text-cocoa-faint">{s.name}</h3>
              <Group>
              <ul className="divide-y divide-line">
                {s.items.map((it) => {
                  const doneItem = checkedList.includes(it.foodId);
                  return (
                    <li key={it.foodId}>
                      <label className="relative flex min-h-[52px] cursor-pointer items-center gap-3 px-4 py-1.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-peach">
                        <input
                          type="checkbox"
                          checked={doneItem}
                          onChange={() => toggleChecked(it.foodId)}
                          aria-label={it.name}
                          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                        />
                        <span
                          aria-hidden
                          className={
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors " +
                            (doneItem ? "bg-mint-deep" : "bg-paper ring-[1.5px] ring-inset ring-line-strong")
                          }
                        >
                          {doneItem ? (
                            <svg viewBox="0 0 16 16" className="draw-check h-4 w-4" fill="none" stroke="#FFFBF5" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                            </svg>
                          ) : null}
                        </span>
                        <FoodArt id={it.foodId} size={28} />
                        <span className={"flex-1 text-[14px] font-bold " + (doneItem ? "text-cocoa-faint line-through" : "text-cocoa")}>
                          {shortName(it.name)}
                        </span>
                        <Chip tone={it.days.length > 1 ? "peach" : "paper"}>{it.days.join(" ")}</Chip>
                      </label>
                    </li>
                  );
                })}
              </ul>
              </Group>
            </div>
          ))}
          <Button variant="mint" className="mt-3" onClick={addAllToPantry}>
            Add all to pantry
          </Button>
          </>
        )}
      </section>

      {staples.length > 0 ? (
        <section className="mt-9" aria-label="Staples">
          <SectionTitle>Staples</SectionTitle>
          <p className="-mt-1 text-[14px] text-cocoa-soft">What the week keeps coming back to — tap one to add it to the pantry.</p>
          <ul className="stagger mt-2 flex flex-wrap gap-2">
            {staples.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => {
                    app.togglePantryFood(id);
                    track("week_staple_added");
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-paper pl-1.5 pr-3.5 text-[13px] font-bold text-cocoa shadow-card transition-transform duration-150 ease-out active:scale-[0.97]"
                >
                  <FoodArt id={id} size={28} />
                  + pantry
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Sheet open={copyText !== null} onClose={() => setCopyText(null)} title="Your list" tone="cream">
        <p className="text-[13px] text-cocoa-soft">Select all and copy:</p>
        <textarea readOnly value={copyText ?? ""} aria-label="Shopping list" className="mt-2 h-48 w-full rounded-input bg-paper p-3 text-[13px] text-cocoa ring-1 ring-line-strong" />
      </Sheet>
      <PaywallSheet open={paywall} onClose={() => setPaywall(false)} reason={paywallReason} />
    </div>
  );
}
