"use client";

/**
 * PantryScreen (/pantry): "cook from what you have" (brief §4.6, v5 §5).
 *
 * Answer first: what you can make right now from what's on hand (and what
 * is one item away), then the planner that builds today around the
 * pantry, the shopping gap for today's plan, and finally the kitchen
 * itself: a searchable, grouped food grid you tap to tick off.
 */

import { CalendarCheckIcon, CaretLeftIcon, CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Chip,
  Dish,
  EmptyState,
  List,
  ListItem,
  PageHeader,
  Panel,
  SearchField,
  Section,
  SectionHeader,
  cn,
} from "@/components/ds";
import { CHIP_RAIL, splitName } from "@/components/explore/display";
import { FOOD_INDEX } from "@/components/explore/lookup-engine";
import { FOODS } from "@/data/foods";
import { useApp } from "@/lib/app-state";
import { usePlanner } from "@/lib/use-planner";
import { track } from "@/lib/track";
import { ageInMonths } from "@/lib/domain/stages";
import { CATEGORY_LABELS, type Food, type FoodCategory } from "@/lib/domain/types";
import { matchPantry } from "./pantry-match";
import { ShoppingGap } from "./shopping-gap";

/** Foods shown per group before "Show all": one shelf row or two. */
const COLLAPSED = 8;
/** Matches shown before "Show more". */
const MATCHES = 5;

export function PantryScreen() {
  const app = useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const planner = usePlanner();
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<FoodCategory>>(new Set());
  const [moreMatches, setMoreMatches] = useState(false);

  const profile = app.state.profile;
  const onHandIds = app.state.pantryFoodIds;
  const onHand = onHandIds.length;

  const allGroups = useMemo(() => groupFoods(query), [query]);
  const groups = category === "all" ? allGroups : allGroups.filter(([c]) => c === category);
  const categories = useMemo(() => groupFoods("").map(([c, foods]) => [c, foods.length] as const), []);

  const ctx = useMemo(
    () =>
      profile
        ? {
            ageMonths: ageInMonths(profile.birthDate),
            profile: { allergenAvoid: profile.allergenAvoid },
            exposures: app.state.exposures,
          }
        : null,
    [profile, app.state.exposures],
  );
  const matches = useMemo(() => matchPantry(onHandIds, profile, ctx), [onHandIds, profile, ctx]);
  const readyCount = matches.filter((m) => m.missing.length === 0).length;
  const shownMatches = moreMatches ? matches : matches.slice(0, MATCHES);

  const planFromPantry = async () => {
    // The planner reads the pantry from app state and keeps recipes it fully covers.
    track("pantry_planned", { foods: onHand });
    setPlanning(true);
    setPlanError(false);
    try {
      const plan = await planner.generate();
      if (plan) router.push("/today?pantry=1");
      else setPlanError(true);
    } catch {
      setPlanError(true);
    } finally {
      setPlanning(false);
    }
  };

  return (
    <div className="pb-4">
      <Link
        href="/explore"
        className="t-callout -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1.5 pr-3 font-semibold text-fg-muted transition-colors hover:bg-fg/[0.05] hover:text-fg"
      >
        <CaretLeftIcon size={18} weight="bold" aria-hidden />
        Foods
      </Link>
      <PageHeader
        title="Pantry"
        subtitle={
          onHand === 0
            ? "Tick what's in your kitchen and see what you can cook."
            : onHand === 1
              ? "1 food on hand."
              : onHand + " foods on hand."
        }
      />

      {/* Cook from what you have */}
      <section aria-labelledby="cook-now-title">
        <SectionHeader
          id="cook-now-title"
          title="Cook from what you have"
          description={
            onHand === 0
              ? undefined
              : readyCount > 0
                ? readyCount === 1
                  ? "1 recipe ready now"
                  : readyCount + " recipes ready now"
                : matches.length > 0
                  ? "Nothing complete yet, but these are close"
                  : undefined
          }
        />
        {onHand === 0 ? (
          <Panel tone="sunken" className="t-callout text-fg-muted">
            Tick a few foods in your kitchen below. Recipes you can make from them show up here.
          </Panel>
        ) : matches.length === 0 ? (
          <Panel tone="sunken" className="t-callout text-fg-muted">
            No recipe fits what&rsquo;s on hand yet. Add a few more staples, or let the planner build a day around them.
          </Panel>
        ) : (
          <>
            <List label="Recipes you can make">
              {shownMatches.map(({ recipe, missing }) => (
                <ListItem
                  key={recipe.id}
                  href={"/recipes/" + recipe.id}
                  leading={<Dish recipeId={recipe.id} size={48} tone={recipe.mealSlots[0] ?? "neutral"} />}
                  title={recipe.name}
                  subtitle={
                    missing.length === 0 ? (
                      <Badge tone="brand" className="mt-1" icon={<CheckIcon size={12} weight="bold" aria-hidden />}>
                        Ready now
                      </Badge>
                    ) : (
                      <span className="mt-0.5 block">Missing {missing.map((id) => FOOD_INDEX.get(id)?.name ?? id).join(", ")}</span>
                    )
                  }
                  trailing={<span className="t-footnote tabular">{recipe.prepMin + recipe.cookMin} min</span>}
                />
              ))}
            </List>
            {matches.length > MATCHES ? (
              <button
                type="button"
                onClick={() => setMoreMatches((v) => !v)}
                className="t-footnote mt-1 inline-flex min-h-11 items-center px-1 font-semibold text-brand hover:underline"
              >
                {moreMatches ? "Show fewer" : "Show all " + matches.length}
              </button>
            ) : null}
          </>
        )}

        <div className="mt-4">
          <Button
            block
            size="lg"
            loading={planning}
            disabled={onHand === 0 || !profile}
            icon={<CalendarCheckIcon size={20} aria-hidden />}
            onClick={() => void planFromPantry()}
          >
            Plan today from my pantry
          </Button>
          {!profile ? (
            <p className="t-footnote mt-2 text-center text-fg-subtle">Add your baby&rsquo;s birthday to plan a day.</p>
          ) : onHand === 0 ? (
            <p className="t-footnote mt-2 text-center text-fg-subtle">Tick a few foods first.</p>
          ) : null}
          {planError ? (
            <Callout tone="warn" className="mt-3">
              Couldn&rsquo;t build a day from these foods right now. Try again, or tick a few more staples.
            </Callout>
          ) : null}
        </div>
      </section>

      <ShoppingGap />

      {/* The kitchen: tick what's on hand */}
      <Section aria-labelledby="kitchen-title">
        <SectionHeader id="kitchen-title" title="In your kitchen" description="Tick what you have. Tap again to untick." />
        <SearchField
          label="Search foods"
          icon={<MagnifyingGlassIcon size={20} aria-hidden />}
          placeholder="Search foods"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div role="group" aria-label="Food groups" data-scroll-x className={"mt-3 " + CHIP_RAIL}>
          <Chip selected={category === "all"} onClick={() => setCategory("all")}>
            All
          </Chip>
          {categories.map(([c, n]) => (
            <Chip key={c} ariaLabel={CATEGORY_LABELS[c] + ", " + n + " foods"} selected={category === c} onClick={() => setCategory(category === c ? "all" : c)}>
              {CATEGORY_LABELS[c]}
              <span aria-hidden className="tabular opacity-60">{n}</span>
            </Chip>
          ))}
        </div>

        {groups.length === 0 ? (
          <EmptyState
            art={
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sunken text-fg-subtle">
                <MagnifyingGlassIcon size={28} aria-hidden />
              </span>
            }
            title="No food by that name"
            body="Try a shorter word. The list covers grains, fruit, veg, proteins and pantry staples."
          />
        ) : (
          groups.map(([cat, foods]) => {
            // A shelf to scan, not a wall: one or two rows until opened.
            const open = expanded.has(cat) || category !== "all" || query.trim() !== "";
            const visible = open ? foods : foods.slice(0, COLLAPSED);
            const have = foods.filter((f) => onHandIds.includes(f.id)).length;
            return (
              <section key={cat} aria-labelledby={"pantry-" + cat} className="mt-6">
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <h3 id={"pantry-" + cat} className="t-body-strong text-fg">
                    {CATEGORY_LABELS[cat]}
                  </h3>
                  <p className="t-footnote tabular text-fg-subtle">
                    {have} of {foods.length}
                  </p>
                </div>
                <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-6 lg:grid-cols-8">
                  {visible.map((food) => (
                    <PantryTile key={food.id} food={food} />
                  ))}
                </div>
                {visible.length < foods.length ? (
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => new Set(prev).add(cat))}
                    className="t-footnote mt-1 inline-flex min-h-11 items-center font-semibold text-brand hover:underline"
                  >
                    Show all {foods.length} {CATEGORY_LABELS[cat].toLowerCase()}
                  </button>
                ) : null}
              </section>
            );
          })
        )}
      </Section>
    </div>
  );
}

function PantryTile({ food }: { food: Food }) {
  const app = useApp();
  const selected = app.state.pantryFoodIds.includes(food.id);
  const { main } = splitName(food.name);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      aria-label={food.name}
      onClick={() => app.togglePantryFood(food.id)}
      className="group flex flex-col items-center gap-1.5 rounded-control py-1 transition-transform duration-150 ease-[var(--ease-snappy)] active:scale-95"
    >
      <span className="relative">
        <Dish foodId={food.id} size={64} tone={selected ? "brand" : "neutral"} className={selected ? "" : "opacity-90 group-hover:opacity-100"} />
        <span
          aria-hidden
          className={cn(
            "absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-canvas transition-colors duration-150",
            selected ? "bg-brand text-white" : "bg-surface shadow-[inset_0_0_0_1.5px_var(--color-hairline-strong)]",
          )}
        >
          {selected ? <CheckIcon size={14} weight="bold" /> : null}
        </span>
      </span>
      <span className={cn("line-clamp-2 min-h-[2.5em] text-center text-[12px] font-semibold leading-tight", selected ? "text-brand-fg" : "text-fg-muted")}>
        {main}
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
