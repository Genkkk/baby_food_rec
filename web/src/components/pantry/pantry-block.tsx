"use client";

/**
 * PantryBlock: "Cook from what you have", the pantry inside Foods
 * (/explore#pantry; the old /pantry page redirects here).
 *
 * Tick common foods inline (or open the full kitchen in a sheet), see what
 * you can make right now and what's one item away, plan today around what's
 * on hand, and see what today's plan still needs. No counters of what you
 * don't have; the plan button always works (with nothing ticked it opens
 * the kitchen first).
 */

import { CalendarCheckIcon, CheckIcon, MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  ButtonLink,
  Callout,
  Chip,
  Dish,
  EmptyState,
  List,
  ListItem,
  Panel,
  SearchField,
  Section,
  SectionHeader,
  Sheet,
  cn,
} from "@/components/ds";
import { CHIP_RAIL, splitName } from "@/components/explore/display";
import { FOOD_INDEX } from "@/components/explore/lookup-engine";
import { timeLabel } from "@/components/recipes/recipe-source";
import { FOODS } from "@/data/foods";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import { CATEGORY_LABELS, type Food, type FoodCategory } from "@/lib/domain/types";
import { track } from "@/lib/track";
import { usePlanner } from "@/lib/use-planner";
import { matchPantry } from "./pantry-match";
import { ShoppingGap } from "./shopping-gap";

/** Everyday kitchen staples offered as one-tap ticks (in this order, if in the food list). */
const QUICK = ["banana", "avocado", "sweet-potato", "oats-rolled", "egg", "yogurt-whole", "broccoli", "carrot", "chicken-thigh", "lentils-red", "olive-oil", "pasta-small"];
/** Matches shown before "Show all". */
const MATCHES = 4;

export function PantryBlock() {
  const app = useApp();
  const router = useRouter();
  const planner = usePlanner();
  const [open, setOpen] = useState(false);
  const [moreMatches, setMoreMatches] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState(false);

  const profile = app.state.profile;
  const onHandIds = app.state.pantryFoodIds;
  const onHand = onHandIds.length;

  const quick = useMemo(() => {
    const ids = [...onHandIds, ...QUICK.filter((id) => !onHandIds.includes(id))];
    return ids.map((id) => FOOD_INDEX.get(id)).filter((f): f is Food => Boolean(f)).slice(0, Math.max(10, onHandIds.length));
  }, [onHandIds]);

  const ctx = useMemo(
    () =>
      profile
        ? { ageMonths: ageInMonths(profile.birthDate), profile: { allergenAvoid: profile.allergenAvoid }, exposures: app.state.exposures }
        : null,
    [profile, app.state.exposures],
  );
  const matches = useMemo(() => matchPantry(onHandIds, profile, ctx), [onHandIds, profile, ctx]);
  const shownMatches = moreMatches ? matches : matches.slice(0, MATCHES);

  const planFromPantry = async () => {
    if (onHand === 0) {
      setOpen(true);
      return;
    }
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
    <Section id="pantry" aria-labelledby="pantry-title" className="scroll-mt-20">
      <SectionHeader
        id="pantry-title"
        title="Cook from what you have"
        description={onHand === 0 ? "Tick what's in your kitchen." : onHand === 1 ? "1 food ticked" : onHand + " foods ticked"}
        action={{ label: "All foods", onClick: () => setOpen(true) }}
      />
      <Panel className="flex flex-col gap-4">
        <div role="group" aria-label="Quick pick" data-scroll-x className={CHIP_RAIL}>
          {quick.map((f) => {
            const on = onHandIds.includes(f.id);
            return (
              <Chip
                key={f.id}
                selected={on}
                onClick={() => app.togglePantryFood(f.id)}
                ariaLabel={(on ? "Untick " : "Tick ") + f.name}
                icon={<Dish foodId={f.id} size={24} halo={false} />}
              >
                {splitName(f.name).main}
                {on ? <CheckIcon size={14} weight="bold" aria-hidden /> : null}
              </Chip>
            );
          })}
          <Chip onClick={() => setOpen(true)} icon={<PlusIcon size={14} weight="bold" aria-hidden />}>
            More
          </Chip>
        </div>

        {onHand > 0 ? (
          matches.length > 0 ? (
            <div>
              <List label="Recipes you can make" className="shadow-none ring-1 ring-inset ring-hairline">
                {shownMatches.map(({ recipe, missing }) => (
                  <ListItem
                    key={recipe.id}
                    href={"/recipes/" + recipe.id}
                    leading={<Dish recipeId={recipe.id} size={48} tone={recipe.mealSlots[0] ?? "neutral"} />}
                    title={<span className="line-clamp-2">{recipe.name}</span>}
                    subtitle={
                      missing.length === 0 ? (
                        <Badge tone="ok" className="mt-1" icon={<CheckIcon size={12} weight="bold" aria-hidden />}>
                          Ready now
                        </Badge>
                      ) : (
                        <span className="mt-0.5 block">Just add {missing.map((id) => FOOD_INDEX.get(id)?.name ?? id).join(", ")}</span>
                      )
                    }
                    trailing={<span className="t-footnote tabular">{timeLabel(recipe)}</span>}
                  />
                ))}
              </List>
              {matches.length > MATCHES ? (
                <button
                  type="button"
                  onClick={() => setMoreMatches((v) => !v)}
                  className="t-footnote mt-1 inline-flex min-h-11 items-center px-1 font-semibold text-brand-fg hover:underline"
                >
                  {moreMatches ? "Show fewer" : "Show all " + matches.length}
                </button>
              ) : null}
            </div>
          ) : (
            <p className="t-callout text-fg-muted">Tick a few more foods and recipes you can make show up here.</p>
          )
        ) : null}

        {profile ? (
          <Button block size="lg" loading={planning} icon={<CalendarCheckIcon size={20} aria-hidden />} onClick={() => void planFromPantry()}>
            Plan today from my pantry
          </Button>
        ) : (
          <ButtonLink href="/onboarding" block size="lg" icon={<CalendarCheckIcon size={20} aria-hidden />}>
            Add a birthday to plan a day
          </ButtonLink>
        )}
        {planError ? (
          <Callout tone="warn">Couldn&rsquo;t build a day from these foods right now. Try again, or tick a few more staples.</Callout>
        ) : null}
      </Panel>

      <ShoppingGap />

      <KitchenSheet open={open} onClose={() => setOpen(false)} empty={onHand === 0} />
    </Section>
  );
}

/** The whole kitchen: search, food groups, and every food as a checkbox tile. */
function KitchenSheet({ open, onClose, empty }: { open: boolean; onClose: () => void; empty: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const allGroups = useMemo(() => groupFoods(query), [query]);
  const groups = category === "all" ? allGroups : allGroups.filter(([c]) => c === category);
  const categories = useMemo(() => groupFoods("").map(([c]) => c), []);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="tall"
      title="What's in your kitchen?"
      description={empty ? "Tick a few foods, then plan a day around them." : "Tick what you have. Tap again to untick."}
      footer={
        <Button block size="lg" onClick={onClose}>
          Done
        </Button>
      }
    >
      <SearchField
        label="Search foods"
        icon={<MagnifyingGlassIcon size={20} aria-hidden />}
        placeholder="Search foods"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div role="group" aria-label="Food groups" data-scroll-x className={"mt-3 -mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] md:-mx-6 md:px-6 [&::-webkit-scrollbar]:hidden"}>
        <Chip selected={category === "all"} onClick={() => setCategory("all")}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c} selected={category === c} onClick={() => setCategory(category === c ? "all" : c)}>
            {CATEGORY_LABELS[c]}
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
        groups.map(([cat, foods]) => (
          <section key={cat} aria-labelledby={"kitchen-" + cat} className="mt-5">
            <h3 id={"kitchen-" + cat} className="t-body-strong mb-2 text-fg">
              {CATEGORY_LABELS[cat]}
            </h3>
            <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-5">
              {foods.map((food) => (
                <PantryTile key={food.id} food={food} />
              ))}
            </div>
          </section>
        ))
      )}
    </Sheet>
  );
}

function PantryTile({ food }: { food: Food }) {
  const app = useApp();
  const selected = app.state.pantryFoodIds.includes(food.id);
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
        <Dish foodId={food.id} size={60} tone={selected ? "brand" : "neutral"} />
        <span
          aria-hidden
          className={cn(
            "absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-surface transition-colors duration-150",
            selected ? "bg-brand text-white" : "bg-surface shadow-[inset_0_0_0_1.5px_var(--color-hairline-strong)]",
          )}
        >
          {selected ? <CheckIcon size={14} weight="bold" /> : null}
        </span>
      </span>
      <span className={cn("line-clamp-2 min-h-[2.5em] text-center text-[12px] font-semibold leading-tight", selected ? "text-brand-fg" : "text-fg-muted")}>
        {splitName(food.name).main}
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
