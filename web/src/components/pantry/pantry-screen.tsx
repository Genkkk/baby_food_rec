"use client";

/**
 * PantryScreen (/pantry) — what's in the house (brief §4.6).
 * A searchable, grouped food grid you tap to tick off; the Pro planner
 * button builds a plan around it; the shopping gap shows what today's
 * plan still needs. Free users can browse and select everything.
 */

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, ChevronDown, Search, Sparkles } from "lucide-react";
import { FOODS } from "@/data/foods";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { FoodArt } from "@/components/food-art/food-art";
import { Button, EmptyState, PageTitle, Plate } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { CATEGORY_LABELS, type Food, type FoodCategory } from "@/lib/domain/types";
import { ShoppingGap } from "./shopping-gap";

/** Foods shown per group before "Show all": one shelf row. */
const COLLAPSED = 4;

export function PantryScreen() {
  const app = useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const [paywall, setPaywall] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<FoodCategory>>(new Set());

  const allGroups = useMemo(() => groupFoods(query), [query]);
  const groups = category === "all" ? allGroups : allGroups.filter(([c]) => c === category);
  const categories = useMemo(() => groupFoods("").map(([c, foods]) => [c, foods.length] as const), []);
  const onHandIds = app.state.pantryFoodIds;
  const onHand = onHandIds.length;

  const planFromPantry = () => {
    if (app.isPro) {
      // The Today page reads ?pantry=1 and regenerates around what's on hand.
      router.push("/today?pantry=1");
    } else {
      setPaywall(true);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        kicker="What's in the house"
        sub={
          onHand === 0
            ? "Tap what you have and I'll plan around it."
            : onHand === 1
              ? "1 food on hand. Tap to add or remove."
              : onHand + " foods on hand. Tap to add or remove."
        }
      >
        Pantry
      </PageTitle>

      {/* The shelf: what's on hand, plus the planner */}
      <section aria-label="On hand" className="theme-ink relative isolate overflow-hidden rounded-[28px] px-5 pb-5 pt-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="kicker text-butter">On the shelf</p>
            <p className="nums mt-1 font-display text-[44px] font-extrabold leading-none text-cream">
              {onHand}
              <span className="ml-2 text-[16px] font-bold text-cream/70">{onHand === 1 ? "food" : "foods"}</span>
            </p>
          </div>
          {!app.isPro ? (
            <span className="mb-1 rounded-full bg-ink-2 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-butter">
              Pro planner
            </span>
          ) : null}
        </div>
        {onHand > 0 ? (
          <div
            data-scroll-x
            className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-hidden
          >
            {onHandIds.map((id) => (
              <Plate key={id} size={48} tone="paper">
                <FoodArt id={id} size={36} />
              </Plate>
            ))}
          </div>
        ) : null}
        <div className="mt-5">
          <Button icon={<Sparkles />} full onClick={planFromPantry}>
            Plan from my pantry
          </Button>
        </div>
      </section>
      <PaywallSheet
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="The pantry planner — plans built around what's already in the house — is part of Pro."
      />

      <ShoppingGap />

      <div>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-cocoa-faint"
            aria-hidden
          />
          <input
            type="search"
            aria-label="Search foods"
            placeholder="Search foods…"
            className="h-14 w-full rounded-full bg-paper pl-12 pr-5 text-[16px] font-medium text-cocoa shadow-card placeholder:text-cocoa-faint focus:outline-none focus:ring-2 focus:ring-peach"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div
          role="group"
          aria-label="Food groups"
          data-scroll-x
          className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <GroupChip active={category === "all"} onClick={() => setCategory("all")}>
            All
          </GroupChip>
          {categories.map(([c, n]) => (
            <GroupChip key={c} active={category === c} onClick={() => setCategory(category === c ? "all" : c)}>
              {CATEGORY_LABELS[c]}
              <span className="nums ml-1.5 opacity-60">{n}</span>
            </GroupChip>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          art={<Search className="h-10 w-10" aria-hidden />}
          title="No food by that name"
          body="Try a shorter word. The list covers grains, fruit, veg, proteins and pantry staples."
        />
      ) : (
        groups.map(([cat, foods]) => {
          // One row per group until opened: a shelf to scan, not a wall.
          const open = expanded.has(cat) || category !== "all" || query.trim() !== "";
          const visible = open ? foods : foods.slice(0, COLLAPSED);
          return (
          <section key={cat} aria-labelledby={"pantry-" + cat}>
            <div className="mb-3 flex items-end justify-between gap-3 border-b-2 border-cocoa pb-2">
              <h2 id={"pantry-" + cat} className="font-display text-[22px] font-extrabold leading-none text-cocoa">
                {CATEGORY_LABELS[cat]}
              </h2>
              <p className="nums kicker text-cocoa-faint">
                {foods.filter((f) => onHandIds.includes(f.id)).length}/{foods.length}
              </p>
            </div>
            <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-6">
              {visible.map((food) => (
                <PantryTile key={food.id} food={food} />
              ))}
            </div>
            {visible.length < foods.length ? (
              <button
                type="button"
                onClick={() => setExpanded((prev) => new Set(prev).add(cat))}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-full text-[14px] font-bold text-peach-deep transition-colors hover:bg-peach-soft/60"
              >
                Show all {foods.length} {CATEGORY_LABELS[cat].toLowerCase()}
                <ChevronDown className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </section>
          );
        })
      )}
    </div>
  );
}

function GroupChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={
        "min-h-11 shrink-0 snap-start whitespace-nowrap rounded-full px-4 text-[14px] font-bold leading-none transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] " +
        (active ? "bg-ink text-cream" : "bg-paper text-cocoa-soft ring-1 ring-line hover:text-cocoa")
      }
    >
      {children}
    </button>
  );
}

function PantryTile({ food }: { food: Food }) {
  const app = useApp();
  const selected = app.state.pantryFoodIds.includes(food.id);
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={food.name + (selected ? " — in pantry" : "")}
      onClick={() => app.togglePantryFood(food.id)}
      className="group flex flex-col items-center gap-1.5 rounded-2xl py-1 transition-transform duration-150 ease-out active:scale-95"
    >
      <span className="relative">
        <Plate size={64} tone={selected ? "peach" : "paper"} className={selected ? "" : "opacity-90 group-hover:opacity-100"}>
          <FoodArt id={food.id} size={46} />
        </Plate>
        {selected ? (
          <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-peach text-white ring-2 ring-cream">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
        ) : null}
      </span>
      <span
        className={
          "line-clamp-2 min-h-[2.4em] text-center text-[12px] font-bold leading-tight " +
          (selected ? "text-peach-deep" : "text-cocoa-soft")
        }
      >
        {food.name}
      </span>
    </button>
  );
}

/** FOODS grouped by category in data order, narrowed by the search query. */
function groupFoods(query: string): [FoodCategory, Food[]][] {
  const q = query.trim().toLowerCase();
  const out = new Map<FoodCategory, Food[]>();
  for (const food of FOODS) {
    if (q && !food.name.toLowerCase().includes(q)) continue;
    const list = out.get(food.category);
    if (list) list.push(food);
    else out.set(food.category, [food]);
  }
  return [...out.entries()];
}
