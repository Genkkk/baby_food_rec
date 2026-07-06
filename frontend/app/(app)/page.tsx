import { Sparkles } from "lucide-react";

/**
 * "今日推荐" placeholder.
 *
 * The recommendation engine ships in P5b — so this page can't show meals yet,
 * but it must NOT read as a blank or a TODO scrawl (brief: "warm, non-empty
 * placeholder"). It carries the brand mark, hints at the meal slots that are
 * coming (早/午/晚/加餐 as disabled cards), and sets expectations with a clear
 * "即将上线" note. Reads well at 375px (single column) and at 1280px (centered,
 * never stretched — `max-w-5xl` comes from the layout).
 */
export default function TodayPage() {
  return (
    <div className="flex flex-col gap-8">
      {/* Hero — warm bloom + bowl mark, echoing the login page vocabulary */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/15 via-primary/5 to-background px-6 py-10 ring-1 ring-primary/5 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 size-44 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -left-8 size-40 rounded-full bg-secondary/15 blur-3xl"
        />
        <div className="relative flex flex-col items-start gap-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1 text-xs font-medium text-primary backdrop-blur-sm ring-1 ring-primary/15">
            <Sparkles className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
            今日推荐
          </span>
          <div className="flex items-center gap-4">
            <BowlMark className="size-14 shrink-0 drop-shadow-[0_6px_16px_rgba(249,115,22,0.22)] sm:size-16" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                今天给宝宝吃点什么？
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
                个性化推荐正在路上，先让我准备好厨房。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Meal-slot preview — hints at the 4 slot grid coming in P5b.
          Disabled visuals + a "即将上线" pill make it clear these aren't
          interactive yet, while still filling the page with intent. */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide text-foreground">
            今日餐次
          </h2>
          <span className="text-xs text-muted-foreground">敬请期待</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MEAL_SLOTS.map((slot) => (
            <MealSlotCard key={slot.label} {...slot} />
          ))}
        </div>
      </section>

      {/* Signpost — explicit P5b commitment so users know this is intentional */}
      <section className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-6 text-center">
        <p className="text-sm font-medium text-foreground">
          智能推荐功能将在下一个版本上线
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          根据宝宝月龄、口味偏好与过敏源，每天为你搭配三餐一点。
        </p>
      </section>
    </div>
  );
}

const MEAL_SLOTS = [
  { label: "早餐", time: "07:00 – 09:00", accent: "bg-primary/12 text-primary" },
  { label: "午餐", time: "11:00 – 13:00", accent: "bg-primary/12 text-primary" },
  { label: "晚餐", time: "17:00 – 19:00", accent: "bg-primary/12 text-primary" },
  { label: "加餐", time: "灵活安排", accent: "bg-secondary/12 text-secondary-foreground" },
] as const;

function MealSlotCard({
  label,
  time,
  accent,
}: {
  label: string;
  time: string;
  accent: string;
}) {
  return (
    <div
      aria-disabled="true"
      className="group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-card px-4 py-4 shadow-sm shadow-foreground/[0.03] ring-1 ring-foreground/[0.02]"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${accent}`}
        >
          即将上线
        </span>
      </div>
      {/* Skeleton plate — visual placeholder for a real recipe card body */}
      <div className="flex flex-col gap-2">
        <div className="h-2.5 w-3/4 rounded-full bg-muted" />
        <div className="h-2.5 w-1/2 rounded-full bg-muted/70" />
      </div>
      <p className="mt-auto text-[0.7rem] text-muted-foreground">{time}</p>
    </div>
  );
}

/** Compact bowl + sprouting-leaf mark — consistent with the login hero. */
function BowlMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="宝宝辅食" className={className}>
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
        <path d="M60 60 C 52 54 44 54 40 58 C 44 66 54 68 60 62 Z" opacity="0.92" />
        <path d="M60 60 C 68 52 78 52 82 57 C 78 66 66 68 60 62 Z" opacity="0.78" />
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
