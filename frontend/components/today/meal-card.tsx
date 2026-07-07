import {
  Apple,
  Clock,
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

/**
 * Meal-card component for the today page.
 *
 * Each card renders one meal slot (早/午/晚/加餐). The card is intentionally
 * structured into three sections — header / body / actions — so that Task 5
 * can drop 「换一个」(swap) and 「反馈」(feedback) wiring straight into the
 * actions row without restructuring layout. For now that row renders as inert
 * disabled placeholders (per brief: "may be visually absent or disabled
 * placeholders"); the layout slot is already reserved.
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
}: {
  meal: MealKey;
  pick: MealPick | null;
  /** Stagger index for the entrance animation (0-based). */
  index?: number;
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

      {/* Body — recipe detail, or a gentle placeholder when no pick. */}
      {pick ? <MealCardBody pick={pick} /> : <NullMealBody />}

      {/* Actions row — reserved for Task 5 (swap + feedback).
          Inert placeholders for now; layout slot already reserved so Task 5
          wires handlers without restructuring. Only shown when there's a pick. */}
      {pick && <MealCardActions />}
    </article>
  );
}

function MealCardBody({ pick }: { pick: MealPick }) {
  const totalMin = pick.prep_min + pick.cook_min;

  return (
    <div className="mt-3 flex flex-1 flex-col gap-3">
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
            {pick.texture}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          <span className="tabular-nums">{totalMin}</span> 分钟
          <span className="text-muted-foreground/70">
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
              className="rounded-full bg-primary/8 px-2 py-0.5 text-[0.7rem] font-medium text-foreground/70 ring-1 ring-primary/10"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Gentle on-brand placeholder for a single empty slot — doesn't block others. */
function NullMealBody() {
  return (
    <div className="mt-3 flex flex-1 flex-col items-center justify-center gap-2 py-5 text-center">
      <Soup
        className="size-8 text-muted-foreground/35"
        strokeWidth={1.6}
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">今日暂无推荐</p>
    </div>
  );
}

/**
 * Reserved actions row for Task 5. Renders disabled 「换一个」「反馈」 buttons so
 * the layout slot is in place; Task 5 flips them to enabled + wires onClick.
 * Kept subtle so a 4-card grid stays calm, and inert (title + disabled) so a
 * tap today communicates "coming" rather than dead-ending.
 */
function MealCardActions() {
  return (
    <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-3">
      <ActionButton icon={RefreshCw} label="换一个" />
      <ActionButton icon={PencilLine} label="反馈" />
    </div>
  );
}

function ActionButton({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      title="即将上线"
      className={cn(
        "inline-flex h-9 flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg",
        "text-xs font-medium text-muted-foreground/55",
        // Subtle dashed outline reads as "reserved / coming" rather than broken.
        "ring-1 ring-dashed ring-border/70",
      )}
    >
      <Icon className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
      {label}
    </button>
  );
}
