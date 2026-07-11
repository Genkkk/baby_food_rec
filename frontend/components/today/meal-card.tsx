import {
  Apple,
  Check,
  Clock,
  Loader2,
  Moon,
  PencilLine,
  RefreshCw,
  Soup,
  Sun,
  Sunrise,
  type LucideIcon,
} from "lucide-react";

import type { MealPick } from "@/lib/types";
import { cn } from "@/lib/utils";
import { textureLabel } from "@/lib/texture";

/**
 * Meal-card component for the today page.
 *
 * Each card renders one meal slot (早/午/晚/加餐), structured into three
 * sections — header / body / actions. The actions row is wired (P5b Task 5):
 * 「🔁换一个」triggers an in-place swap via `onSwap` (with a per-meal loading
 * state driven by `isSwapping`), and 「📝反馈」opens the feedback sheet via
 * `onFeedback`. Once feedback is recorded for a meal (`isRecorded`), the
 * 反馈 button becomes「✓ 已记录」(tapping it reopens the sheet to allow 修改).
 *
 * All action tap targets are ≥44px (h-11). The body re-animates on swap
 * (keyed by `recipe_id`) for a smooth content transition without a full-page
 * reload.
 *
 * Visual language carries forward the P5a brand vocabulary: warm-orange tints
 * for the three main meals, a green tint for the snack (the one "healthy"
 * accent that breaks up the orange), a tinted icon chip for meal identity,
 * and the recipe name as the focal text. Texture + total time are subtle meta,
 * tags are barely-there warm pills so the focal text stays the hero.
 */

export type MealKey = "breakfast" | "lunch" | "dinner" | "snack";

interface MealConfig {
  key: MealKey;
  /** Chinese short label shown in the badge (早餐 / 午餐 / 晚餐 / 加餐). */
  label: string;
  /** Food-context icon — meal identity, consistent with the brand vocabulary. */
  icon: LucideIcon;
  /** Approximate serving window — subtle meta in the header corner. */
  time: string;
  /** Tint classes for the meal badge chip (bg + text). */
  chip: string;
}

/** Ordered meal slots — drives both render order and the "all empty?" check. */
export const MEALS: MealConfig[] = [
  {
    key: "breakfast",
    label: "早餐",
    icon: Sunrise,
    time: "07:00 – 09:00",
    chip: "bg-primary/12 text-primary",
  },
  {
    key: "lunch",
    label: "午餐",
    icon: Sun,
    time: "11:00 – 13:00",
    chip: "bg-primary/12 text-primary",
  },
  {
    key: "dinner",
    label: "晚餐",
    icon: Moon,
    time: "17:00 – 19:00",
    chip: "bg-primary/12 text-primary",
  },
  {
    key: "snack",
    label: "加餐",
    icon: Apple,
    time: "灵活安排",
    // Green tint — the one healthy accent that distinguishes the snack slot.
    chip: "bg-secondary/15 text-secondary-foreground",
  },
];

const MEAL_BY_KEY = Object.fromEntries(
  MEALS.map((m) => [m.key, m]),
) as Record<MealKey, MealConfig>;

export function MealCard({
  meal,
  pick,
  index = 0,
  isRecorded = false,
  isSwapping = false,
  hideActions = false,
  onSwap,
  onFeedback,
}: {
  meal: MealKey;
  pick: MealPick | null;
  /** Stagger index for the entrance animation (0-based). */
  index?: number;
  /** True after a successful feedback POST for this meal's recipe (session state). */
  isRecorded?: boolean;
  /** True while `api.swap` for this meal is in flight (per-meal loading). */
  isSwapping?: boolean;
  /**
   * Skip the actions row entirely (no 换一个 / 反馈 buttons). Used by surfaces
   * that render a read-only match preview (e.g. the by-ingredients result)
   * where the swap/feedback interactions don't apply. Defaults to false so the
   * today page (and existing callers) keep their wired actions.
   */
  hideActions?: boolean;
  /** Tap 「换一个」 — parent runs the swap and replaces this card's pick. */
  onSwap?: () => void;
  /** Tap 「反馈」 / 「修改」 — parent opens the feedback sheet for this meal. */
  onFeedback?: () => void;
}) {
  const cfg = MEAL_BY_KEY[meal];
  const Icon = cfg.icon;

  return (
    <article
      className={cn(
        "animate-login-rise group relative flex flex-col overflow-hidden rounded-2xl bg-card p-5",
        "ring-1 ring-foreground/10 shadow-sm shadow-foreground/[0.03]",
        // Desktop hover lifts the card subtly; mobile keeps static.
        "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-foreground/[0.07] hover:ring-foreground/15",
      )}
      style={{ animationDelay: `${index * 80 + 120}ms` }}
    >
      {/* Header — meal badge + serving window */}
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
            cfg.chip,
          )}
        >
          <Icon className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          {cfg.label}
        </span>
        <span className="text-[0.7rem] tabular-nums text-muted-foreground">
          {cfg.time}
        </span>
      </div>

      {/* Body — recipe detail, or a gentle placeholder when no pick.
          Keyed by recipe_id so a swap remounts and replays the transition. */}
      {pick ? (
        <MealCardBody key={pick.recipe_id} pick={pick} />
      ) : (
        <NullMealBody />
      )}

      {/* Actions row — swap + feedback. Only shown when there's a pick AND the
          caller hasn't opted out (read-only contexts like by-ingredients). */}
      {pick && !hideActions && (
        <MealCardActions
          isRecorded={isRecorded}
          isSwapping={isSwapping}
          onSwap={onSwap}
          onFeedback={onFeedback}
        />
      )}
    </article>
  );
}

function MealCardBody({ pick }: { pick: MealPick }) {
  const totalMin = pick.prep_min + pick.cook_min;

  return (
    // `animate-card-swap` replays on every swap (the element is keyed by
    // recipe_id in MealCard) for a smooth fade+rise of the new content.
    <div className="animate-card-swap mt-3 flex flex-1 flex-col gap-3">
      {/* Recipe name — the focal text. */}
      <h3 className="text-lg leading-snug font-bold tracking-tight text-foreground">
        {pick.name}
      </h3>

      {/* Meta — texture dot + total time with a breakdown in parentheses. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {pick.texture && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-1.5 rounded-full bg-primary/55"
              aria-hidden="true"
            />
            {textureLabel(pick.texture)}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          <span className="tabular-nums">{totalMin}</span> 分钟
          <span className="text-muted-foreground/80">
            (备 {pick.prep_min} · 烹 {pick.cook_min})
          </span>
        </span>
      </div>

      {/* Tags — barely-there warm pills, kept calm so the name stays focal. */}
      {pick.tags.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          {pick.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-primary/8 px-2 py-0.5 text-xs font-medium text-foreground/80 ring-1 ring-primary/10"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Gentle on-brand placeholder for a single empty slot — doesn't block others.
    Honest copy: states there's no matchable recipe for this slot, without
    implying "come back later" (the old 「今日暂无推荐」 read as a temporary
    outage). */
function NullMealBody() {
  return (
    <div className="mt-3 flex flex-1 flex-col items-center justify-center gap-2 py-5 text-center">
      <Soup
        className="size-8 text-muted-foreground/35"
        strokeWidth={1.6}
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">该餐暂无可搭配食谱</p>
    </div>
  );
}

/**
 * Wired actions row: 「🔁换一个」(in-place swap) + 「📝反馈」(feedback sheet).
 * Buttons are ≥44px (h-11) tap targets. During a swap both actions are disabled
 * — you can't feedback a meal that's mid-swap. After feedback is recorded the
 * 反馈 button becomes「✓ 已记录」and tapping it reopens the sheet (to allow 修改).
 */
function MealCardActions({
  isRecorded,
  isSwapping,
  onSwap,
  onFeedback,
}: {
  isRecorded: boolean;
  isSwapping: boolean;
  onSwap?: () => void;
  onFeedback?: () => void;
}) {
  return (
    <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3">
      <ActionButton
        icon={RefreshCw}
        label={isSwapping ? "换一个中" : "换一个"}
        loading={isSwapping}
        disabled={isSwapping}
        onClick={onSwap}
      />
      {isRecorded ? (
        <ActionButton
          icon={Check}
          label="已记录"
          onClick={onFeedback}
          disabled={isSwapping}
          tone="recorded"
          ariaLabel="修改反馈"
        />
      ) : (
        <ActionButton
          icon={PencilLine}
          label="反馈"
          onClick={onFeedback}
          disabled={isSwapping}
        />
      )}
    </div>
  );
}

function ActionButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  loading,
  tone = "default",
  ariaLabel,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "default" | "recorded";
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel ?? label}
      className={cn(
        // ≥44px tap target (h-11). flex-1 so the two actions share the row.
        "inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all",
        "active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55",
        tone === "recorded"
          ? "bg-secondary/12 text-secondary-foreground ring-1 ring-secondary/30 hover:bg-secondary/20"
          : "bg-muted/50 text-foreground/80 ring-1 ring-transparent hover:bg-muted hover:text-foreground",
      )}
    >
      {loading ? (
        <Loader2 className="size-3.5 animate-spin" strokeWidth={2.4} aria-hidden="true" />
      ) : (
        <Icon className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
      )}
      {label}
    </button>
  );
}
