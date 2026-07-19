"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CircleAlert,
  Clock,
  Lightbulb,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import { useBabyCtx } from "@/lib/baby-context";
import { useMembership } from "@/lib/membership-context";
import { useToast } from "@/lib/toast";
import type { DailyMeals, MealPick, RecommendResponse } from "@/lib/types";
import { LoadingSpinner } from "@/components/nav/loading-spinner";
import { MEALS, MealCard, type MealKey } from "@/components/today/meal-card";
import {
  FeedbackSheet,
  type FeedbackResult,
} from "@/components/today/feedback-sheet";

/**
 * "今日推荐" — the app's core surface.
 *
 * Fetches the day's plan from `api.getToday()` on mount and renders the four
 * meal slots (早/午/晚/加餐) plus the plan-level AI rationale. Five states are
 * handled explicitly so the page never reads as blank or broken:
 *   - loading  → reused warm `LoadingSpinner`
 *   - error    → 「加载失败」 + a 重试 button that re-fetches
 *   - no-baby  (404) → 「还没给宝宝建档」 + 去建档 button → /profile
 *                     (double-safety: the layout gate already catches this, but
 *                     we handle it here too so a stale gate never strands the
 *                     user on a generic error state)
 *   - ready    → hero (date + AI rationale inset) + the 2×2 / 1-col meal grid,
 *               OR — when all four slots are null (e.g. a baby outside the
 *               6-24 月龄 recipe range) — an honest `<NoMealsToday>` block that
 *               branches on the baby's age and surfaces the LLM's explanation as
 *               the body (instead of discarding it behind misleading 「晚点再
 *               来看」 copy).
 *
 * A single null slot is handled inside `MealCard` (a gentle 「该餐暂无可搭配
 * 食谱」 placeholder) so one missing meal never blocks the rest of the day.
 *
 * `TodayContent` owns the interactive layer (P5b Task 5): in-place 换一个
 * (updates one meal + the page-level explanation), the feedback sheet, and the
 * 「已记录」 session-state set. State lives there (rather than in TodayPage) so
 * the load/error shell stays simple — TodayContent seeds from the initial fetch
 * and then mutates locally on each interaction.
 *
 * Responsive: within the app shell's `max-w-5xl`, meals flow as a single column
 * under `md` and a 2×2 grid (`sm:grid-cols-2`) from `sm` up. Tap targets stay
 * ≥44px and desktop cards get a soft hover lift.
 */

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "no-baby" }
  | { kind: "quota-exhausted"; message: string }
  | { kind: "ready"; data: RecommendResponse };

export default function TodayPage() {
  const [state, setState] = useState<State>({ kind: "loading" });
  // Only `setRemaining` is needed here (to sync the global indicator after each
  // metered call). Depending on the stable callback — not the whole context
  // object — keeps this `load` stable across re-renders so the mount effect
  // doesn't refetch on every quota state change.
  const { setRemaining } = useMembership();
  // Baby is guaranteed non-null here in production (the `(app)` layout's no-baby
  // gate redirects to /profile before this page can render). We read age_months
  // so `NoMealsToday` can branch its honest heading on age (spec §3.4). The
  // nullish fallback only matters if a stale gate ever lets us render baby-less.
  const { baby } = useBabyCtx();

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const data = await api.getToday();
      // Keep the global quota indicator in sync with the authoritative
      // post-call count from the backend (journey-UX Task 3).
      setRemaining(data.remaining_free_calls);
      setState({ kind: "ready", data });
    } catch (err) {
      // 404 means the user has no baby yet — the layout gate normally redirects
      // to /profile before this can render, but we double-safety it here so a
      // stale gate (or a race) never leaves the user on a generic error state.
      if (err instanceof ApiError && err.status === 404) {
        setState({ kind: "no-baby" });
      } else if (err instanceof ApiError && err.status === 402) {
        // 402 = today's free quota spent. Distinct from a transient error:
        // retrying won't help (resets at 0:00), so no retry button. Reflect
        // the exhausted count in the global indicator too.
        setRemaining(0);
        setState({ kind: "quota-exhausted", message: toUserMessage(err) });
      } else {
        setState({ kind: "error", message: toUserMessage(err) });
      }
    }
  }, [setRemaining]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === "loading") {
    return <LoadingSpinner label="正在搭配今日推荐…" />;
  }

  if (state.kind === "no-baby") {
    return <NoBabyState />;
  }

  if (state.kind === "quota-exhausted") {
    return <QuotaExhaustedState message={state.message} />;
  }

  if (state.kind === "error") {
    return <ErrorState message={state.message} onRetry={load} />;
  }

  const { meals, llm_explanation } = state.data;

  // No more all-null early return: a baby outside the 6-24 月龄 range (or any
  // case where every slot comes back null) flows into TodayContent, which shows
  // the hero (with the AI explanation inset) + an honest <NoMealsToday> block
  // instead of 4 empty cards. This keeps the LLM's per-baby explanation visible
  // (e.g. "2月龄宝宝尚未添加辅食…") instead of discarding it.
  return (
    <TodayContent
      initialMeals={meals}
      initialExplanation={llm_explanation}
      dateLabel={todayLabel()}
      ageMonths={baby?.age_months ?? null}
    />
  );
}

function TodayContent({
  initialMeals,
  initialExplanation,
  dateLabel,
  ageMonths,
}: {
  initialMeals: DailyMeals;
  initialExplanation: string | null;
  dateLabel: string;
  ageMonths: number | null;
}) {
  const { toast } = useToast();
  // Only `setRemaining` is needed (to sync the global indicator post-swap).
  const { setRemaining } = useMembership();

  // Meals + explanation seed from the initial fetch, then mutate locally on
  // each 换一个 (one slot's pick + the page-level explanation refresh).
  const [meals, setMeals] = useState<DailyMeals>(initialMeals);
  const [explanation, setExplanation] = useState<string | null>(
    initialExplanation,
  );

  // Whole day empty (e.g. baby outside 6-24 月龄 range). Distinct from a single
  // null slot — here we show one honest block instead of 4 empty cards.
  const allMealsNull = MEALS.every((m) => !meals[m.key]);

  // 「已记录」 session state — in-memory set of recipe_ids that received a
  // successful feedback POST this session. Resets on reload (spec §5.3). Keyed
  // by recipe_id (not meal) so a swapped-in recipe correctly reads as 未记录.
  const [recordedIds, setRecordedIds] = useState<Set<number>>(
    () => new Set(),
  );

  // 「重新搭配」 whole-day re-roll loading flag. Independent from per-meal
  // `swappingMeals` so a day-level regenerate and a card-level 换一个 can't
  // trample each other's spinners. Gates the button's disabled + spinner state.
  const [regenerating, setRegenerating] = useState(false);

  // Per-meal swap loading. A Set (rather than a single key) so two meals can't
  // trample each other's flag if a user fires a second 换一个 before the first
  // resolves — each meal tracks its own spinner independently.
  const [swappingMeals, setSwappingMeals] = useState<Set<MealKey>>(
    () => new Set(),
  );

  // Which meal's feedback sheet is open. Holds the pick snapshot so the sheet
  // stays accurate even if the underlying plan changed meanwhile.
  const [feedbackPick, setFeedbackPick] = useState<{
    meal: MealKey;
    pick: MealPick;
  } | null>(null);

  const handleSwap = useCallback(
    async (meal: MealKey) => {
      const current = meals[meal];
      // Guard against double-fire while a swap is already running on this meal.
      if (!current || swappingMeals.has(meal)) return;

      setSwappingMeals((prev) => {
        const next = new Set(prev);
        next.add(meal);
        return next;
      });
      try {
        const res = await api.swap(meal, current.recipe_id);
        // Replace just this slot's pick (falling back to the previous pick if
        // the backend omitted the slot) and refresh the plan-level explanation.
        setMeals((prev) => ({
          ...prev,
          [meal]: res.meals[meal] ?? prev[meal] ?? null,
        }));
        setExplanation(res.llm_explanation);
        // Keep the global indicator in sync with the post-call count.
        if (typeof res.remaining_free_calls === "number") {
          setRemaining(res.remaining_free_calls);
        }
      } catch (err) {
        // 402 = quota spent — distinct copy from a transient swap failure so
        // the mom knows retrying won't help (and the card stays unchanged).
        if (err instanceof ApiError && err.status === 402) {
          // Reflect the exhausted count in the global indicator.
          setRemaining(0);
          toast("今日额度已用完,明日再试", "error");
        } else {
          toast("换一个失败,重试", "error");
        }
        // Card unchanged — state is left as-is on error.
      } finally {
        setSwappingMeals((prev) => {
          const next = new Set(prev);
          next.delete(meal);
          return next;
        });
      }
    },
    [meals, swappingMeals, toast, setRemaining],
  );

  const handleOpenFeedback = useCallback(
    (meal: MealKey) => {
      const pick = meals[meal];
      if (pick) setFeedbackPick({ meal, pick });
    },
    [meals],
  );

  // On a successful feedback POST: mark the recipe 已记录 and toast the
  // `tried_new` summary (or a plain confirmation when nothing was new).
  const handleFeedbackSubmitted = useCallback(
    (recipeId: number, result: FeedbackResult) => {
      setRecordedIds((prev) => {
        if (prev.has(recipeId)) return prev;
        const next = new Set(prev);
        next.add(recipeId);
        return next;
      });
      if (result.tried_new.length > 0) {
        toast(`🍽 首次尝试: ${result.tried_new.join("、")}`, "success");
      } else {
        toast("已记录本次反馈", "success");
      }
    },
    [toast],
  );

  // 「重新搭配」 — forces a fresh day-plan via POST /today/regenerate (quota-
  // gated; 402 when exhausted). Replaces the whole day's meals + the plan-level
  // explanation in place, and syncs the global quota indicator. Distinct from
  // per-meal 换一个: this reshuffles all four slots at once (mom's "give me a
  // different day" intent). The out-of-range case is hidden at render time
  // (regenerate is a no-op there since the backend returns the same canned plan).
  const handleRegenerate = useCallback(async () => {
    if (regenerating) return;
    setRegenerating(true);
    try {
      const res = await api.regenerateToday();
      setMeals(res.meals);
      setExplanation(res.llm_explanation);
      if (typeof res.remaining_free_calls === "number") {
        setRemaining(res.remaining_free_calls);
      }
    } catch (err) {
      // 402 = today's free quota spent — distinct copy so the mom knows retrying
      // won't help (resets at 0:00). Reflect exhaustion in the global indicator.
      if (err instanceof ApiError && err.status === 402) {
        setRemaining(0);
        toast("今日额度已用完,明日再试", "error");
      } else {
        toast("重新搭配失败,重试", "error");
      }
      // Meals unchanged — state is left as-is on error.
    } finally {
      setRegenerating(false);
    }
  }, [regenerating, toast, setRemaining]);

  // 「重新搭配」 is hidden for out-of-range babies (ageMonths <6 or >24 with an
  // all-null plan): the backend returns the same canned plan on regenerate, so
  // the button would be a misleading no-op. Visible everywhere else the meals
  // section renders (in-range with meals, and the rare in-range all-null case).
  const regenerateHidden =
    allMealsNull &&
    ageMonths !== null &&
    (ageMonths < 6 || ageMonths > 24);

  return (
    <div className="flex flex-col gap-7 sm:gap-8">
      {/* Hero — compact greeting + date, with the AI rationale as a translucent
          inset card (per brief: header carries 👶 mark + 日期 + AI 搭配理由). */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/15 via-primary/5 to-background px-5 py-7 ring-1 ring-primary/5 sm:px-8 sm:py-9">
        {/* Warm blooms — echo the login hero vocabulary. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 size-44 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -left-8 size-40 rounded-full bg-secondary/15 blur-3xl"
        />

        <div className="relative flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <BowlMark className="size-12 shrink-0 drop-shadow-[0_6px_16px_rgba(249,115,22,0.22)] sm:size-14" />
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <CalendarDays
                    className="size-3.5"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                  {dateLabel}
                </span>
                {/* The「今日剩余 N 次」 indicator now lives globally in the
                    top-header (desktop) + bottom-nav strip (mobile) via
                    QuotaProvider, so it stays visible on every page/state —
                    not just this ready hero. */}
              </div>
              <h1 className="text-xl leading-tight font-bold tracking-tight text-foreground sm:text-2xl">
                今天给宝宝吃点什么？
              </h1>
            </div>
          </div>

          {/* AI rationale — omitted when null OR when the whole day is empty
              (the explanation then lives only in <NoMealsToday> below, so it
              isn't shown twice). */}
          {explanation && !allMealsNull && (
            <div
              className="animate-login-rise rounded-2xl bg-card p-4 ring-1 ring-primary/15"
              style={{ animationDelay: "100ms" }}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
                  <Lightbulb
                    className="size-4"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </span>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold tracking-wide text-primary">
                    AI 搭配理由
                  </span>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {explanation}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Meals grid — single column on mobile, 2×2 from sm up. When the whole
          day is empty (all four slots null), show one honest <NoMealsToday>
          block instead of 4 empty cards (spec §3.4). */}
      {allMealsNull ? (
        <NoMealsToday ageMonths={ageMonths} explanation={explanation} />
      ) : (
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-semibold tracking-wide text-foreground">
                今日餐次
              </h2>
              <span className="text-xs text-muted-foreground">三餐一点</span>
            </div>
            {/* 「重新搭配」 — secondary outline action (NOT a second primary).
                Gives mom agency to reshuffle the whole day without going through
                per-meal 换一个. Hidden for out-of-range babies (see
                `regenerateHidden` above). Loading state disables + spins so a
                double-tap can't fire a second regenerate. */}
            {!regenerateHidden && (
              <button
                type="button"
                onClick={() => void handleRegenerate()}
                disabled={regenerating}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold text-foreground/80 transition-colors hover:bg-muted hover:text-foreground active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 sm:px-4"
              >
                {regenerating ? (
                  <Loader2
                    className="size-4 animate-spin"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                ) : (
                  <RefreshCw
                    className="size-4"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                )}
                {regenerating ? "搭配中…" : "重新搭配"}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {MEALS.map((m, i) => {
              const meal = m.key;
              const pick = meals[meal] ?? null;
              return (
                <MealCard
                  key={m.key}
                  meal={meal}
                  pick={pick}
                  index={i}
                  isRecorded={pick ? recordedIds.has(pick.recipe_id) : false}
                  isSwapping={swappingMeals.has(meal)}
                  onSwap={() => void handleSwap(meal)}
                  onFeedback={() => handleOpenFeedback(meal)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Feedback sheet — rendered once at this level so only one is open at a
          time. Driven by `feedbackPick`; closes itself on success/cancel. */}
      {feedbackPick && (
        <FeedbackSheet
          pick={feedbackPick.pick}
          onClose={() => setFeedbackPick(null)}
          onSubmitted={(result) =>
            handleFeedbackSubmitted(feedbackPick.pick.recipe_id, result)
          }
        />
      )}
    </div>
  );
}

/**
 * Quota-exhausted state — `/today` returned 402. Distinct from a generic
 * 「加载失败」: warm amber tone (not destructive red) + a clock mark framing it
 * as "come back tomorrow" rather than "something broke", and crucially NO retry
 * button (retrying won't help — the quota resets at 0:00).
 */
function QuotaExhaustedState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-amber-500/10 blur-md"
        />
        <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-700">
          <Clock className="size-6" strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">
          今日免费额度已用完
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      </div>
      <Link
        href="/membership"
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
      >
        开通会员,解除限制
      </Link>
    </div>
  );
}

/** Centered error state — 「加载失败」 + the parsed message + a 重试 button. */
function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-destructive/10 blur-md"
        />
        <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <CircleAlert className="size-6" strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">加载失败</p>
        <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
      >
        <RefreshCw className="size-4" strokeWidth={2.4} aria-hidden="true" />
        重试
      </button>
    </div>
  );
}

/**
 * Honest "no meals today" block — shown when all four slots come back null
 * (e.g. a baby outside the 6-24 月龄 recipe range). Replaces the old generic
 * EmptyState whose 「晚点再来看看」 / 「还没准备好」 copy implied a temporary
 * outage. The heading branches on the baby's age so the real reason is upfront;
 * the LLM explanation (which carries the per-baby rationale, e.g. "2月龄宝宝尚
 * 未添加辅食…") is the body. Warm tones + the bowl mark reuse the app's empty
 * vocabulary.
 */
function NoMealsToday({
  ageMonths,
  explanation,
}: {
  ageMonths: number | null;
  explanation: string | null;
}) {
  const isOver24 = ageMonths !== null && ageMonths > 24;
  const heading =
    ageMonths !== null && ageMonths < 6
      ? "宝宝还小,满 6 个月再开始添加辅食哦"
      : ageMonths !== null && ageMonths > 24
        ? "宝宝已超过辅食推荐月龄(6-24 月)"
        : "今天暂时没有为宝宝生成合适搭配";
  return (
    <section className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card px-6 py-12 text-center ring-1 ring-foreground/5 sm:py-16">
      <div className="relative flex size-20 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-primary/10 blur-md"
        />
        <BowlMark className="relative size-14 drop-shadow-[0_4px_12px_rgba(249,115,22,0.18)]" />
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-base font-semibold text-foreground">{heading}</p>
        {explanation ? (
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            {explanation}
          </p>
        ) : (
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            可在宝宝档案确认月龄信息。
          </p>
        )}
        {/* >24mo actionable出路: point to /profile so a mis-entered birth date
            can be corrected (Task 1 makes the edit actually refresh the plan).
            The <6 branch has no edit出路 (age is real, just too young). */}
        {isOver24 && (
          <Link
            href="/profile"
            className="mt-1 text-sm font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
          >
            若月龄填写有误,可在档案中修改出生日期
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * No-baby state — `/today` returned 404. Distinct from a generic error so a
 * brand-new user gets a clear next step (去建档) instead of "加载失败". The
 * layout gate normally catches this first; this is the double-safety net.
 */
function NoBabyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <div className="relative flex size-20 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-primary/10 blur-md"
        />
        <BowlMark className="relative size-14 drop-shadow-[0_4px_12px_rgba(249,115,22,0.18)]" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">
          还没给宝宝建档
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          完成建档后,我们就能为宝宝搭配每日辅食推荐。
        </p>
      </div>
      <Link
        href="/profile"
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
      >
        去建档
      </Link>
    </div>
  );
}

/** Client-side date label, e.g. "7月7日 · 周二". Safe — only renders after load. */
function todayLabel(): string {
  const d = new Date();
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  return `${d.getMonth() + 1}月${d.getDate()}日 · 周${weekdays[d.getDay()]}`;
}

/** Map any thrown error to a user-facing Chinese message for the error state. */
function toUserMessage(err: unknown): string {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return "网络异常,请稍后重试";
}

/**
 * Compact bowl + sprouting-leaf mark — mirrors the login / nav / loading
 * vocabulary so every surface in the app reads as one system.
 */
function BowlMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="宝宝辅食"
      className={className}
    >
      <circle cx="60" cy="60" r="50" fill="var(--secondary)" opacity="0.14" />
      <g
        stroke="var(--primary)"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      >
        <path d="M50 36 C 46 32 54 28 50 24" />
        <path d="M70 36 C 74 32 66 28 70 24" />
      </g>
      <g fill="var(--secondary)">
        <path
          d="M60 60 C 52 54 44 54 40 58 C 44 66 54 68 60 62 Z"
          opacity="0.92"
        />
        <path
          d="M60 60 C 68 52 78 52 82 57 C 78 66 66 68 60 62 Z"
          opacity="0.78"
        />
      </g>
      <path
        d="M60 62 L 60 72"
        stroke="var(--secondary)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="60"
        cy="72"
        rx="30"
        ry="7"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="4"
      />
      <path
        d="M30 72 A 30 28 0 0 0 90 72 Z"
        fill="var(--primary)"
        opacity="0.18"
        stroke="var(--primary)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
