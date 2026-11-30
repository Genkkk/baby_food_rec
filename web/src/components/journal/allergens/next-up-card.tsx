import { ALLERGEN_GROUPS, type AllergenExposure, type AllergenGroup } from "@/lib/domain/types";
import { resolveOrder, spotlightRecipeIdFor, type GroupState } from "@/lib/domain/allergens";
import { RECIPES } from "@/data/recipes";
import { track } from "@/lib/track";
import { formatDateShort } from "@/lib/format";
import Link from "next/link";
import { CaretDownIcon } from "@phosphor-icons/react";
import { Badge, Button, Callout, Dish, Panel, Ring, SelectField } from "@/components/ds";
import { FOODS } from "@/data/foods";
import { shortAllergenLabel as label } from "./allergen-grid";

const shortFoodName = (n: string) => n.replace(/\s*\([^)]*\)/g, "").toLowerCase();

/**
 * What needs a decision now, in priority order: a verdict that is due, a
 * group being watched, or the next group to introduce (in the
 * pediatrician's order when one is set) with its first-taste recipe.
 */
export function NextUpCard({
  awaiting,
  observing,
  next,
  states,
  babyName,
  onClear,
  onVerdict,
  onStart,
  order,
  onReorder,
  onResetOrder,
}: {
  awaiting: AllergenExposure[];
  observing: AllergenExposure[];
  next: AllergenGroup | null;
  states: GroupState[];
  babyName: string;
  onClear: (group: AllergenGroup) => void;
  onVerdict: (group: AllergenGroup, step: "choice" | "reaction") => void;
  onStart: (group: AllergenGroup) => void;
  /** The stored pediatrician order (TT-15), or null when following the evidence order. */
  order?: readonly AllergenGroup[] | null;
  /** Move a group to the front of the order. */
  onReorder?: (group: AllergenGroup) => void;
  /** Back to the evidence order. */
  onResetOrder?: () => void;
}) {
  const due = awaiting[0];
  const watching = observing[0];

  if (due) {
    const name = label(due.group);
    return (
      <Panel as="section" aria-labelledby="next-up-heading" className="p-5 md:p-6" data-testid="next-up" data-case="verdict">
        <Badge tone="warn">Verdict time</Badge>
        <h2 id="next-up-heading" className="t-title mt-3 text-fg">
          How did {name.toLowerCase()} go?
        </h2>
        <p className="t-body mt-2 text-fg-muted">
          First taste {formatDateShort(due.firstTriedDate)}. The 2-day watch is over. If there were no signs of a reaction, clear it and keep{" "}
          {name.toLowerCase()} in rotation.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button size="lg" onClick={() => onClear(due.group)}>
            All good, clear it
          </Button>
          <Button variant="secondary" size="lg" className="text-danger" onClick={() => onVerdict(due.group, "reaction")}>
            There was a reaction
          </Button>
        </div>
      </Panel>
    );
  }

  if (watching) {
    const name = label(watching.group);
    const daysLeft = states.find((s) => s.group === watching.group)?.daysLeft ?? 0;
    return (
      <Panel as="section" tone="warn" aria-labelledby="next-up-heading" className="p-5 md:p-6" data-testid="next-up" data-case="observing">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="t-footnote font-semibold text-warn">Watching</p>
            <h2 id="next-up-heading" className="t-title mt-1 text-fg">
              {name}: {daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}
            </h2>
          </div>
          <Ring
            value={Math.max(0, Math.min(1, (2 - daysLeft) / 2))}
            size={60}
            stroke={6}
            trackClass="text-warn/15"
            barClass="text-warn"
            label={`${daysLeft} ${daysLeft === 1 ? "day" : "days"} left to watch`}
          >
            <span className="tabular text-[17px] font-semibold text-warn">{daysLeft}d</span>
          </Ring>
        </div>
        <p className="t-body mt-2 text-fg">
          First taste {formatDateShort(watching.firstTriedDate)}. Watch for rash, hives, vomiting or swelling, and keep the rest of{" "}
          {babyName ? `${babyName}'s` : "today's"} food to things already tolerated. A new group can start once this window closes.
        </p>
        <div className="mt-4">
          <Button variant="secondary" className="text-danger" onClick={() => onVerdict(watching.group, "reaction")}>
            Log a reaction
          </Button>
        </div>
      </Panel>
    );
  }

  if (next) {
    const name = label(next);
    const spotlight = spotlightRecipeIdFor(next, RECIPES);
    const recipe = spotlight ? RECIPES.find((r) => r.id === spotlight) : null;
    const custom = order && order.length > 0;
    // How to serve it comes from the food data's safety rule, verbatim (never a made-up recipe).
    const food = FOODS.find((f) => f.allergenGroup === next && f.shapeRule) ?? FOODS.find((f) => f.allergenGroup === next) ?? null;
    return (
      <Panel as="section" aria-labelledby="next-up-heading" className="p-5 md:p-6" data-testid="next-up" data-case="next">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 id="next-up-heading" className="t-title text-fg">
              Next up: {name}
            </h2>
            <p className="t-body mt-2 text-fg-muted">About ½ teaspoon, early in the day, on a day with nothing else new. Then watch for 2 days.</p>
          </div>
          {food ? <Dish foodId={food.id} size={72} tone="snack" className="shrink-0" /> : null}
        </div>

        {food?.shapeRule ? (
          <Callout tone="warn" title={`How to serve ${shortFoodName(food.name)}`} className="mt-4">
            {food.shapeRule}
          </Callout>
        ) : null}

        <Button size="lg" block className="mt-5 sm:w-auto" onClick={() => onStart(next)}>
          Mark first taste today
        </Button>

        {recipe ? (
          <p className="t-callout mt-4 text-fg-muted">
            First-taste idea:{" "}
            <Link href={`/recipes/${recipe.id}`} className="font-semibold text-fg underline decoration-hairline-strong underline-offset-2 hover:decoration-fg">
              {recipe.name}
            </Link>
          </p>
        ) : null}

        {onReorder ? (
          <details className="group mt-4 border-t border-hairline pt-1" data-testid="order-override" open={custom || undefined}>
            <summary className="t-callout flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-fg [&::-webkit-details-marker]:hidden">
              Why this order?
              <CaretDownIcon aria-hidden size={16} weight="bold" className="text-fg-muted transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <div className="flex flex-col gap-3 pb-1 pt-1">
              <p className="t-callout text-fg-muted">
                {custom
                  ? `You set ${label(order![0])} first, per your pediatrician. Still one new group at a time.`
                  : "Peanut and egg come first: early, regular tastes are linked to fewer of those allergies. After that, one new group every few days, each watched for 2 days."}
              </p>
              <p className="t-footnote text-fg-muted" data-testid="order-line">
                Order: {resolveOrder(order).map(label).join(", ")}
              </p>
              <SelectField
                label="Pediatrician said a different group first?"
                value={order?.[0] ?? ""}
                onChange={(e) => {
                  const g = e.target.value as AllergenGroup | "";
                  if (g && g !== order?.[0]) {
                    track("allergen_order_set", { group: g });
                    onReorder(g);
                  } else if (!g && custom) {
                    onResetOrder?.();
                  }
                }}
              >
                <option value="">Evidence order</option>
                {ALLERGEN_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {label(g)} first
                  </option>
                ))}
              </SelectField>
              {custom && onResetOrder ? (
                <div>
                  <Button variant="secondary" size="sm" onClick={onResetOrder}>
                    Undo
                  </Button>
                </div>
              ) : null}
            </div>
          </details>
        ) : null}
      </Panel>
    );
  }

  return (
    <section aria-labelledby="next-up-heading" className="rounded-panel bg-ok-soft p-5 text-ok-fg md:p-6" data-testid="next-up" data-case="done">
      <h2 id="next-up-heading" className="t-title">
        All 9 started
      </h2>
      <p className="t-body mt-1">Every group that isn&apos;t on the avoid list has been tried. Keep the cleared ones in rotation 2 to 3 times a week.</p>
    </section>
  );
}
