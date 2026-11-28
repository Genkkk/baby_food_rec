"use client";

/**
 * WeekScreen: "Plan the week" (TT-09), the weekend batch session (TT-23)
 * and the travel-mode switch (TT-24). Seven days plan themselves lazily, one
 * date at a time, through /api/plan; the cache lives in localStorage so
 * revisits are instant. Free users get Monday as a preview.
 *
 * Layout (v5 Daylight): a 7-day picker, the selected day's meals as an inset
 * list (swipe the list to change day), then batch cooking; on desktop the
 * shopping list sits in a right-hand column.
 */

import { AirplaneTiltIcon, ArrowsClockwiseIcon, CloudSlashIcon, HourglassMediumIcon, PlusIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  ButtonLink,
  Callout,
  Dish,
  EmptyState,
  IconButton,
  List,
  ListItem,
  PageHeader,
  Panel,
  Section,
  SectionHeader,
  Sheet,
  Skeleton,
  Switch,
  TextArea,
  useToast,
} from "@/components/ds";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { ShareButton } from "@/components/share/share-button";
import { foodIndex } from "@/data/foods";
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
import { SLOT_ORDER, type DayPlan, type MealSlot, type PlanHistoryEntry, type PlanPick } from "@/lib/domain/types";
import { formatDateLong, formatDateShort, slotLabel } from "@/lib/format";
import { track } from "@/lib/track";
import { BatchSession } from "./batch-session";
import { DayMeals } from "./day-meals";
import { DayPicker } from "./day-picker";
import { ProDayPreview, ProWeekPreview } from "./pro-preview";
import { ShoppingList } from "./shopping-list";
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

const PANEL_ID = "week-day-panel";

function monthDay(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function WeekSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the week">
      <Skeleton className="mt-3 h-4 w-40" />
      <Skeleton className="mt-2 h-8 w-48" />
      <Skeleton className="mt-6 h-[88px] w-full rounded-[28px]" />
      <div className="mt-8 space-y-px overflow-hidden rounded-panel">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[76px] w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}

export function WeekScreen({ now = new Date() }: { now?: Date }) {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const planner = useWeekPlanner();
  const toast = useToast();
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
  const [selected, setSelected] = useState<string>(() => (dates.includes(today) ? today : dates[0]));
  const [direction, setDirection] = useState(0);
  const busyRef = useRef(false);
  const trackedWeek = useRef<string | null>(null);

  useEffect(() => setPlans(loadWeekPlans(weekStart)), [weekStart]);
  useEffect(() => setChecked(loadWeekShopping(weekStart)), [weekStart]);
  useEffect(() => setFreezer(loadFreezer()), []);
  useEffect(() => {
    if (!dates.includes(selected)) setSelected(dates.includes(today) ? today : dates[0]);
  }, [dates, selected, today]);

  // Today's plan belongs in the week when the week contains today.
  const allPlans = useMemo(() => {
    const list: DayPlan[] = Object.values(plans ?? {});
    if (state.plan?.date && dates.includes(state.plan.date)) list.push(state.plan);
    return list;
  }, [plans, state.plan, dates]);

  const wanted = useMemo(() => (isPro ? dates : [weekStart]), [isPro, dates, weekStart]);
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
    const weekHistory: PlanHistoryEntry[] = Object.entries(plans ?? {}).flatMap(([d, p]) =>
      (SLOT_ORDER as readonly MealSlot[])
        .filter((s) => p.meals[s])
        .map((s) => ({ date: d, mealSlot: s, recipeId: p.meals[s]!.recipeId, action: "served" as const })),
    );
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
  }, [hydrated, profile, plans, ageMonths, planning, quotaHit, planError, missing, generate, weekStart]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const foods = useMemo(() => foodIndex(), []);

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
    const text = weekShoppingText(shopping, profile?.name ?? "Baby", formatDateShort(weekStart));
    track("week_shopping_copied", { items: shopping.length });
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no_clipboard");
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.show({ message: "Shopping list copied" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyText(text); // manual copy still gets the list: no dead end
    }
  };

  const addAllToPantry = () => {
    const before = state.pantryFoodIds;
    const ids = shopping.map((i) => i.foodId).filter((id) => !before.includes(id));
    if (ids.length === 0) return;
    app.setPantry([...before, ...ids]);
    track("week_pantry_add_all", { items: ids.length });
    toast.show({
      message: ids.length + (ids.length === 1 ? " item" : " items") + " added to your pantry",
      action: { label: "Undo", onClick: () => app.setPantry(before) },
    });
  };

  const addStaple = (id: string) => {
    app.togglePantryFood(id);
    track("week_staple_added");
    const name = (foods.get(id)?.name ?? id).split(/[,(]/)[0].trim();
    toast.show({ message: name + " added to your pantry", action: { label: "Undo", onClick: () => app.togglePantryFood(id) } });
  };

  const applyPick = (date: string, slot: MealSlot, pick: PlanPick) => {
    if (date === today && state.plan?.date === today) app.swapMealInPlan(slot, pick);
    setPlans((prev) => {
      const prevPlan = prev?.[date];
      if (!prevPlan) return prev;
      const next = { ...prev, [date]: { ...prevPlan, meals: { ...prevPlan.meals, [slot]: pick } } };
      saveWeekPlans(weekStart, next);
      return next;
    });
  };

  const handleSwap = async (day: WeekDay, slot: MealSlot) => {
    const previous = day.plan?.meals[slot] ?? null;
    const current = previous?.recipeId ?? null;
    setSwapNote(null);
    setSwapping({ date: day.date, slot });
    const pick = await planner.swap(day.date, slot, current);
    setSwapping(null);
    if (!pick || pick.recipeId === current) {
      setSwapNote(
        "No safe swap for " + slotLabel(slot).toLowerCase() + " on " + weekdayLongOf(day.date) + " under your rules. Keeping the original.",
      );
      return;
    }
    applyPick(day.date, slot, pick);
    track("week_swap", { slot });
    toast.show({
      message: weekdayLongOf(day.date) + " " + slotLabel(slot).toLowerCase() + " swapped",
      action: previous ? { label: "Undo", onClick: () => applyPick(day.date, slot, previous) } : undefined,
    });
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

  const select = (date: string) => {
    const from = dates.indexOf(selected);
    const to = dates.indexOf(date);
    setDirection(to > from ? 1 : to < from ? -1 : 0);
    setSelected(date);
  };

  const onSwipe = (_: unknown, info: PanInfo) => {
    const i = dates.indexOf(selected);
    if (info.offset.x < -60 && i < dates.length - 1) select(dates[i + 1]);
    else if (info.offset.x > 60 && i > 0) select(dates[i - 1]);
  };

  // ---- waking up ----
  if (!hydrated) return <WeekSkeleton />;
  if (!profile) {
    return (
      <EmptyState
        className="pt-16"
        title="Set up your baby’s table first"
        body="Tell us about your baby and the week plans itself: seven days, one shopping list."
        action={
          <ButtonLink href="/onboarding" size="lg">
            Get started
          </ButtonLink>
        }
      />
    );
  }
  if (ageMonths < 4) {
    return (
      <EmptyState
        className="pt-16"
        title="Milk only for now"
        body={profile.name + " is under 4 months. The weekly table starts with first foods around 6 months."}
        action={
          <ButtonLink href="/explore" variant="secondary">
            Browse foods
          </ButtonLink>
        }
      />
    );
  }

  const travel = app.mode === "travel";
  const setDays = wanted.filter((d) => d in (plans ?? {}) || state.plan?.date === d).length;
  const totalMeals = days.reduce((n, d) => n + SLOT_ORDER.filter((s) => d.plan?.meals[s]).length, 0);
  const done = wanted.length - missing.length;
  const statusLine = planning
    ? "Planning " + weekdayLongOf(planning) + "…"
    : quotaHit
      ? isPro
        ? "Today’s planning limit is reached. The rest of the week plans tomorrow."
        : null
      : isPro
        ? setDays === 0
          ? "Setting up seven days, one day at a time."
          : setDays + (setDays === 1 ? " day" : " days") + " set, " + totalMeals + " meals."
        : null;
  const checkedList = checked ?? [];
  const isLocked = (date: string) => !isPro && date !== weekStart;
  const day = days.find((d) => d.date === selected) ?? days[0];
  const dayLocked = isLocked(day.date);
  const dayWaiting = !dayLocked && !day.plan && !day.isPast && !quotaHit && !planError;
  const plannedDays = days.filter((d) => d.plan && !isLocked(d.date)).map((d) => d.plan as DayPlan);
  const dayMeals = day.plan ? SLOT_ORDER.filter((s) => day.plan?.meals[s]).length : 0;
  const plannedCount = days.filter((d) => d.plan).length;
  const ghostIds = SLOT_ORDER.map((s) => days[0]?.plan?.meals[s]?.recipeId).filter((id): id is string => !!id);
  const lockedDays = days.filter((d) => isLocked(d.date));
  const unlock = () => openPaywall("Monday is a preview. Pro plans all seven days with one shopping list.");
  const hasList = sections.length > 0;

  // Composed states for a day the planner can't reach right now (§7: degraded states are designed screens).
  const emptyState = planError ? (
    <Panel className="flex flex-col items-start gap-1 px-5 py-6">
      <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-warn-soft text-warn">
        <WarningCircleIcon size={20} weight="fill" aria-hidden />
      </span>
      <p className="t-headline text-fg">{weekdayLongOf(day.date)} didn’t plan yet</p>
      <p className="t-callout text-fg-muted">{planError}</p>
      <Button className="mt-3" icon={<ArrowsClockwiseIcon size={18} weight="bold" aria-hidden />} onClick={planner.clearErrors}>
        Try again
      </Button>
    </Panel>
  ) : quotaHit ? (
    <Panel className="flex flex-col items-start gap-1 px-5 py-6">
      <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
        <HourglassMediumIcon size={20} weight="fill" aria-hidden />
      </span>
      <p className="t-headline text-fg">{isPro ? "Today’s planning limit is reached" : "That’s today’s free plan"}</p>
      <p className="t-callout max-w-[46ch] text-fg-muted">
        {isPro
          ? weekdayLongOf(day.date) + " plans itself tomorrow. Everything already planned stays put."
          : weekdayLongOf(day.date) + " plans when your free plan resets tomorrow. Pro plans the whole week with no daily limit."}
      </p>
      {isPro ? null : (
        <Button className="mt-3" onClick={() => openPaywall("The free plan for today is used. Pro has no daily limit.")}>
          See Pro
        </Button>
      )}
    </Panel>
  ) : undefined;

  return (
    <div className="pb-2">
      <PageHeader
        overline={
          <span className="tabular">
            {monthDay(weekStart)} to {monthDay(weekEnd)} · {profile.name}
          </span>
        }
        title="This week"
        actions={
          <>
            {plannedDays.length > 0 ? (
              <ShareButton
                title={plannedDays.length > 1 ? "This week’s table" : weekdayLongOf(plannedDays[0].date) + "’s table"}
                days={plannedDays}
                babyName={profile.name}
                date={plannedDays[0].date}
                profileUnits={profile.units}
                size="sm"
                bubbleAlign="end"
              />
            ) : null}
            {isPro ? (
              <IconButton label="Re-plan week" onClick={replan} disabled={planning !== null}>
                <ArrowsClockwiseIcon size={20} weight="bold" aria-hidden />
              </IconButton>
            ) : null}
          </>
        }
      />

      <div aria-live="polite" className={statusLine ? "-mt-2 mb-4" : "sr-only"}>
        {statusLine ? <p className="t-callout text-fg-muted">{statusLine}</p> : null}
        {planning ? (
          <div
            role="progressbar"
            aria-label="Planning the week"
            aria-valuemin={0}
            aria-valuemax={wanted.length}
            aria-valuenow={done}
            className="mt-2 h-1 overflow-hidden rounded-full bg-sunken"
          >
            <motion.div
              className="h-full rounded-full bg-brand"
              initial={false}
              animate={{ width: Math.max(0.08, done / wanted.length) * 100 + "%" }}
              transition={{ type: "spring", stiffness: 160, damping: 26 }}
            />
          </div>
        ) : null}
      </div>

      <div className={hasList ? "lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10" : undefined}>
        <div className="min-w-0">
          <DayPicker days={days} selected={day.date} onSelect={select} isLocked={isLocked} planning={planning} panelId={PANEL_ID} />

          {planner.offline ? (
            <Callout tone="info" icon={<CloudSlashIcon size={20} weight="fill" aria-hidden />} className="mt-4">
              Offline week. These were planned on your phone with the same safety rules and re-sync when you’re back online.
            </Callout>
          ) : null}
          <section id={PANEL_ID} role="tabpanel" aria-labelledby={"week-tab-" + day.date} className="mt-6">
            <SectionHeader
              title={formatDateLong(day.date)}
              description={
                dayLocked
                  ? "Planned with Pro"
                  : day.isToday
                    ? "Today" + (dayMeals ? " · " + dayMeals + " meals" : "")
                    : dayMeals
                      ? dayMeals + " meals · tap one to cook, shuffle to swap"
                      : undefined
              }
            />
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={day.date}
                custom={direction}
                initial={{ opacity: 0, x: direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -24, transition: { duration: 0.12 } }}
                transition={{ type: "spring", stiffness: 520, damping: 42 }}
                drag="x"
                dragDirectionLock
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                dragSnapToOrigin
                onDragEnd={onSwipe}
              >
                {dayLocked ? (
                  <ProDayPreview day={day} ghostIds={ghostIds} onUnlock={unlock} />
                ) : (
                  <DayMeals
                    day={day}
                    waiting={dayWaiting}
                    emptyState={emptyState}
                    swappingSlot={swapping?.date === day.date ? swapping.slot : null}
                    onSwap={(slot) => void handleSwap(day, slot)}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {planError && day.plan ? (
              <Callout
                tone="warn"
                className="mt-3"
                title="A day didn’t plan"
                action={
                  <Button variant="secondary" size="sm" onClick={planner.clearErrors}>
                    Try again
                  </Button>
                }
              >
                {planError}
              </Callout>
            ) : null}

            {swapNote ? (
              <Callout
                tone="info"
                className="mt-3"
                action={
                  <Button variant="secondary" size="sm" onClick={() => setSwapNote(null)}>
                    Got it
                  </Button>
                }
              >
                {swapNote}
              </Callout>
            ) : null}

          </section>

          {!isPro && !quotaHit && !dayLocked && lockedDays.length > 0 ? (
            <ProWeekPreview days={lockedDays} ghostIds={ghostIds} onUnlock={unlock} />
          ) : null}

          <BatchSession queue={queue} frozen={frozen} hints={hints} onFreeze={freeze} primary={isPro} />
        </div>

        <div className={hasList ? "min-w-0 lg:sticky lg:top-6" : "min-w-0"}>
          {hasList ? (
          <ShoppingList
            sections={sections}
            checked={checkedList}
            onToggle={toggleChecked}
            onCopy={() => void copyList()}
            copied={copied}
            onAddAll={addAllToPantry}
            planned={setDays > 0}
            showDays={plannedCount > 1}
            className="lg:mt-0"
          />
          ) : null}

          {staples.length > 0 ? (
            <Section aria-labelledby="week-staples">
              <SectionHeader id="week-staples" title="Staples" description="What the week keeps coming back to. Tap to add to your pantry." />
              <ul className="flex flex-wrap gap-2">
                {staples.map((id) => {
                  const name = (foods.get(id)?.name ?? id).split(/[,(]/)[0].trim();
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => addStaple(id)}
                        aria-label={"Add " + name + " to pantry"}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface py-1 pl-1.5 pr-3.5 text-[14px] font-semibold text-fg ring-1 ring-inset ring-hairline-strong transition-[background-color,transform] duration-150 hover:bg-sunken/60 active:scale-[0.97]"
                      >
                        <Dish foodId={id} size={32} tone="neutral" halo={false} />
                        {name}
                        <PlusIcon size={14} weight="bold" aria-hidden className="text-fg-subtle" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Section>
          ) : null}

          <Section aria-label="Travel mode">
            <List>
              <ListItem
                leading={
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-info-soft text-info">
                    <AirplaneTiltIcon size={18} weight="bold" aria-hidden />
                  </span>
                }
                title="Travel mode"
                subtitle={
                  travel
                    ? "Travel mode is on. Meals stay no-cook and pouch-friendly until you’re back. Logging works offline."
                    : "Away this week? Switch to no-cook, pouch-friendly meals."
                }
                trailing={<Switch checked={travel} onChange={setTravel} label="Travel mode" />}
              />
            </List>
          </Section>
        </div>
      </div>

      <Sheet open={copyText !== null} onClose={() => setCopyText(null)} title="Your shopping list" description="Select all and copy.">
        <TextArea label="Shopping list" readOnly value={copyText ?? ""} rows={10} />
      </Sheet>
      <PaywallSheet open={paywall} onClose={() => setPaywall(false)} reason={paywallReason} />
    </div>
  );
}
