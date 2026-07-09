"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CircleAlert,
  Clock,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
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
 *   - empty    (all four slots null) → friendly centered empty state
 *   - ready    → hero (date + AI rationale inset) + the 2×2 / 1-col meal grid
 *
 * A single null slot is handled inside `MealCard` (a gentle 「今日暂无推荐」
 * placeholder) so one missing meal never blocks the rest of the day.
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

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const data = await api.getToday();
      setState({ kind: "ready", data });
    } catch (err) {
      // 404 means the user has no baby yet — the layout gate normally redirects
      // to /profile before this can render, but we double-safety it here so a
      // stale gate (or a race) never leaves the user on a generic error state.
      if (err instanceof ApiError && err.status === 404) {
        setState({ kind: "no-baby" });
      } else if (err instanceof ApiError && err.status === 402) {
        // 402 = today's free quota spent. Distinct from a transient error:
        // retrying won't help (resets at 0:00), so no retry button.
        setState({ kind: "quota-exhausted", message: toUserMessage(err) });
      } else {
        setState({ kind: "error", message: toUserMessage(err) });
      }
    }
  }, []);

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

  const { meals, llm_explanation, remaining_free_calls } = state.data;

  // Whole day empty → friendly page-level empty state (distinct from a single
  // null slot, which is handled per-card).
  if (MEALS.every((m) => !meals[m.key])) {
    return <EmptyState />;
  }

  return (
    <TodayContent
      initialMeals={meals}
      initialExplanation={llm_explanation}
      initialRemaining={remaining_free_calls}
      dateLabel={todayLabel()}
    />
  );
}

function TodayContent({
  initialMeals,
  initialExplanation,
  initialRemaining,
  dateLabel,
}: {
  initialMeals: DailyMeals;
  initialExplanation: string | null;
  initialRemaining: number;
  dateLabel: string;
}) {
  const { toast } = useToast();

  // Meals + explanation seed from the initial fetch, then mutate locally on
  // each 换一个 (one slot's pick + the page-level explanation refresh).
  const [meals, setMeals] = useState<DailyMeals>(initialMeals);
  const [explanation, setExplanation] = useState<string | null>(
    initialExplanation,
  );
  // Remaining free calls today — seeds from the today fetch and refreshes on
  // each successful swap (the swap response carries the post-call count).
  const [remaining, setRemaining] = useState<number>(initialRemaining);

  // 「已记录」 session state — in-memory set of recipe_ids that received a
  // successful feedback POST this session. Resets on reload (spec §5.3). Keyed
  // by recipe_id (not meal) so a swapped-in recipe correctly reads as 未记录.
  const [recordedIds, setRecordedIds] = useState<Set<number>>(
    () => new Set(),
  );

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
        // Keep the indicator in sync with the post-call remaining count.
        if (typeof res.remaining_free_calls === "number") {
          setRemaining(res.remaining_free_calls);
        }
      } catch (err) {
        // 402 = quota spent — distinct copy from a transient swap failure so
        // the mom knows retrying won't help (and the card stays unchanged).
        if (err instanceof ApiError && err.status === 402) {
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
    [meals, swappingMeals, toast],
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
                <RemainingCallsChip remaining={remaining} />
              </div>
              <h1 className="text-xl leading-tight font-bold tracking-tight text-foreground sm:text-2xl">
                今天给宝宝吃点什么？
              </h1>
            </div>
          </div>

          {/* AI rationale — omitted gracefully when null. */}
          {explanation && (
            <div
              className="animate-login-rise rounded-2xl bg-card/85 p-4 ring-1 ring-primary/15 backdrop-blur-sm"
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
                  <p className="text-sm leading-relaxed text-foreground/85">
                    {explanation}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Meals grid — single column on mobile, 2×2 from sm up. */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide text-foreground">
            今日餐次
          </h2>
          <span className="text-xs text-muted-foreground">三餐一点</span>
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
 * Remaining-calls indicator — a small chip in the today header showing
 * 「今日剩余 N 次」. Echoes the date-label badge vocabulary (text-xs font-medium,
 * ring-based) so it reads as a sibling, not an alert. N=0 shifts to the warm
 * amber tone (the same warning vocabulary used by by-ingredients' 「还差」
 * callout) to signal the next recommend action will 402 — muted, not alarming.
 *
 * `tabular-nums` keeps the digit width stable so the chip doesn't jitter as the
 * count ticks down across interactions.
 */
function RemainingCallsChip({ remaining }: { remaining: number }) {
  const exhausted = remaining <= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1",
        exhausted
          ? "bg-amber-500/10 text-amber-700 ring-amber-500/25"
          : "bg-primary/10 text-primary ring-primary/15",
      )}
      title={exhausted ? "今日免费额度已用完,明日 0:00 重置" : "今日剩余免费推荐次数"}
    >
      <Sparkles
        className="size-3"
        strokeWidth={2.4}
        aria-hidden="true"
      />
      今日剩余&nbsp;<strong className="font-semibold tabular-nums">{remaining}</strong>&nbsp;次
    </span>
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

/** Friendly whole-day empty state — distinct from a single null slot. */
function EmptyState() {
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
          暂无推荐,稍后再试
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          今日的智能搭配还没准备好,晚点再来看看吧。
        </p>
      </div>
    </div>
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
