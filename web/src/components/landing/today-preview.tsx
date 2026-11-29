import { CheckCircleIcon, ClockIcon, CookingPotIcon, SnowflakeIcon } from "@phosphor-icons/react/dist/ssr";
import type { CSSProperties } from "react";
import { Dish } from "@/components/ds/dish";
import { cn } from "@/components/ds/cn";
import { RECIPES } from "@/data/recipes";
import { MEAL_SLOT_LABELS, SLOT_ORDER, type MealSlot } from "@/lib/domain/types";

/**
 * The landing hero's product composition: the real Today screen, built from
 * the same ds primitives and recipe data (no screenshot). It is a picture of
 * the product, so it is one labelled image with nothing focusable inside.
 */

const DAY: Record<MealSlot, { recipeId: string; state: "logged" | "next" | "later" }> = {
  breakfast: { recipeId: "blueberry-yogurt-bowl", state: "logged" },
  lunch: { recipeId: "lentil-veggie-dahl", state: "next" },
  snack: { recipeId: "avocado-banana-smash", state: "later" },
  dinner: { recipeId: "salmon-sweet-potato-blw", state: "later" },
};

function recipe(id: string) {
  const r = RECIPES.find((x) => x.id === id);
  return { name: r?.name ?? "", minutes: (r?.prepMin ?? 0) + (r?.cookMin ?? 0) };
}

function enter(delayMs: number): { className: string; style: CSSProperties } {
  return { className: "motion-safe:animate-enter", style: { animationDelay: delayMs + "ms" } };
}

export function TodayPreview({ className }: { className?: string }) {
  const next = recipe(DAY.lunch.recipeId);
  const later = (["snack", "dinner"] as const).map((slot) => ({ slot, ...recipe(DAY[slot].recipeId) }));
  const a = enter(60);
  const b = enter(160);
  const c = enter(260);
  const t = enter(520);

  return (
    <div
      role="img"
      aria-label="A preview of the Today screen: breakfast is logged, lunch is up next with a recipe, and snack and dinner are planned."
      className={cn("relative mx-auto mb-5 w-full max-w-[440px] select-none", className)}
    >
      <div className={cn("rounded-modal bg-surface p-4 shadow-floating sm:p-5", a.className)} style={a.style}>
        <p className="t-footnote text-fg-subtle">Tuesday · Mia, 9 months</p>
        <p className="t-title mt-0.5 text-[1.5rem] text-fg">Good morning, Mia</p>

        {/* the day at a glance */}
        <ol className="mt-4 grid grid-cols-4 gap-1.5">
          {SLOT_ORDER.map((slot) => {
            const s = DAY[slot].state;
            return (
              <li
                key={slot}
                className={cn(
                  "flex flex-col gap-1 rounded-control px-2 py-2",
                  s === "next" ? "bg-brand text-fg-inverse" : "bg-sunken",
                )}
              >
                <span className={cn("t-caption", s === "next" ? "text-fg-inverse" : "text-fg-muted")}>{MEAL_SLOT_LABELS[slot]}</span>
                <span className={cn("flex items-center gap-1 text-[11px] font-semibold", s === "next" ? "text-fg-inverse/80" : "text-fg-subtle")}>
                  {s === "logged" ? <CheckCircleIcon size={13} weight="fill" className="text-brand" /> : null}
                  {s === "logged" ? "Logged" : s === "next" ? "Up next" : "Later"}
                </span>
              </li>
            );
          })}
        </ol>

        {/* up next: the one hero */}
        <div className={cn("mt-3 rounded-panel bg-lunch-soft p-4", b.className)} style={b.style}>
          <div className="flex items-start gap-4">
            <Dish recipeId={DAY.lunch.recipeId} size={96} halo={false} />
            <div className="min-w-0 flex-1 pt-1">
              <p className="t-caption text-lunch">Lunch · up next</p>
              <p className="t-headline mt-1 text-fg">{next.name}</p>
              <p className="t-footnote mt-1 text-fg-muted">Plant iron with vitamin C from squash, for better absorption.</p>
            </div>
          </div>
          <div className="t-footnote mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-muted">
            <span className="tabular inline-flex items-center gap-1">
              <ClockIcon size={15} />
              {next.minutes} min
            </span>
            <span className="inline-flex items-center gap-1">
              <SnowflakeIcon size={15} />
              Freezes well
            </span>
          </div>
          <span className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-surface text-[15px] font-semibold text-brand-fg">
            <CookingPotIcon size={18} weight="bold" />
            How to make it
          </span>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {["Loved it", "Ate some", "Not today"].map((label) => (
              <span
                key={label}
                className="flex h-10 items-center justify-center rounded-full bg-surface/70 text-[13px] font-semibold text-fg ring-1 ring-inset ring-hairline"
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* the rest of the day */}
        <ul className={cn("mt-3 divide-y divide-hairline", c.className)} style={c.style}>
          {later.map((m) => (
            <li key={m.slot} className="flex items-center gap-3 py-2.5">
              <Dish recipeId={DAY[m.slot].recipeId} size={44} tone={m.slot} />
              <span className="min-w-0 flex-1">
                <span className="t-callout line-clamp-2 font-semibold leading-snug text-fg">{m.name}</span>
                <span className="t-caption block text-fg-subtle">{MEAL_SLOT_LABELS[m.slot]}</span>
              </span>
              <span className="tabular t-caption text-fg-subtle">{m.minutes} min</span>
            </li>
          ))}
        </ul>
      </div>

      {/* undo over confirm: logging is instant */}
      <div
        className={cn(
          "absolute -bottom-5 left-4 hidden items-center gap-3 rounded-full bg-fg py-2 pl-3 pr-4 text-fg-inverse shadow-floating sm:flex lg:-left-8",
          t.className,
        )}
        style={t.style}
      >
        <CheckCircleIcon size={18} weight="fill" className="text-brand-soft" />
        <span className="text-[13px] font-semibold">Breakfast logged: loved it</span>
        <span className="text-[13px] font-semibold text-brand-soft">Undo</span>
      </div>
    </div>
  );
}
