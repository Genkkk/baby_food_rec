import { ALLERGEN_GROUPS, ALLERGEN_LABELS, type AllergenExposure, type AllergenGroup } from "@/lib/domain/types";
import { spotlightRecipeIdFor, type GroupState } from "@/lib/domain/allergens";
import { RECIPES } from "@/data/recipes";
import { track } from "@/lib/track";
import { formatDateShort } from "@/lib/format";
import { Button, Chip, Plate, Ring, Select } from "@/components/ui";
import { SourceLine } from "@/components/source-badge";
import { MealArt } from "../art";
import { ButtonLink } from "../button-link";
import { shortAllergenLabel as label } from "./allergen-grid";

/**
 * The placemat at the top of the allergen map (v4: a plum field, or saffron
 * while watching): what needs a decision now, in priority order — a verdict that is due, a group being watched, or the
 * next group to introduce with its spotlight first-taste recipe.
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
      <section
        className="relative overflow-hidden rounded-[28px] bg-plum p-5 text-cream shadow-float"
        data-testid="next-up"
        data-case="verdict"
      >
        <PlacematRim />
        <p className="kicker relative text-butter">Verdict time</p>
        <h2 className="relative mt-2 font-display text-[30px] font-extrabold leading-[1.05] tracking-[-0.02em] text-cream">
          How did {name.toLowerCase()} go?
        </h2>
        <p className="relative mt-2 text-[15px] leading-relaxed text-cream/80">
          First taste {formatDateShort(due.firstTriedDate)} — the 2-day watch is over. If there were no signs of a
          reaction, clear it and keep {name.toLowerCase()} in rotation.
        </p>
        <div className="relative mt-5 flex flex-wrap gap-2">
          <Button variant="mint" size="lg" onClick={() => onClear(due.group)}>
            All good — clear it
          </Button>
          <Button variant="secondary" size="lg" className={REACTION_BUTTON} onClick={() => onVerdict(due.group, "reaction")}>
            There was a reaction
          </Button>
        </div>
      </section>
    );
  }

  if (watching) {
    const name = label(watching.group);
    const daysLeft = states.find((s) => s.group === watching.group)?.daysLeft ?? 0;
    return (
      <section className="relative overflow-hidden rounded-[28px] bg-butter-soft p-5" data-testid="next-up" data-case="observing">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="kicker text-butter-deep">Watching</p>
            <h2 className="mt-2 font-display text-[28px] font-extrabold leading-[1.05] tracking-[-0.02em] text-cocoa">
              {name} — {daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}
            </h2>
          </div>
          <Ring size={64} stroke={7} value={Math.max(0, Math.min(1, (2 - daysLeft) / 2))} color="var(--color-butter-deep)" track="rgba(138,90,0,0.15)">
            <span className="nums font-display text-[20px] font-extrabold leading-none text-butter-deep">{daysLeft}d</span>
          </Ring>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-cocoa">
          First taste {formatDateShort(watching.firstTriedDate)}. Watch for rash, hives, vomiting or swelling, and
          keep the rest of {babyName ? `${babyName}'s` : "today's"} food to things already tolerated. A new group can
          start once this window closes.
        </p>
        <div className="mt-4">
          <Button variant="secondary" className={REACTION_BUTTON} onClick={() => onVerdict(watching.group, "reaction")}>
            Log a reaction
          </Button>
        </div>
        <div className="mt-3">
          <SourceLine sources={["AAP", "NHS"]}>Watch closely after every new allergen; serve it early in the day.</SourceLine>
        </div>
      </section>
    );
  }

  if (next) {
    const name = label(next);
    const spotlight = spotlightRecipeIdFor(next, RECIPES);
    const recipe = spotlight ? RECIPES.find((r) => r.id === spotlight) : null;
    return (
      <div className="flex flex-col gap-4">
        <section
          className="relative overflow-hidden rounded-[28px] bg-plum text-cream shadow-float"
          data-testid="next-up"
          data-case="next"
        >
          <PlacematRim />
          <div className="relative p-5 pb-4">
            <p className="kicker text-butter">Next up</p>
            <h2 className="mt-2 font-display text-[32px] font-extrabold leading-[1.02] tracking-[-0.02em] text-cream">
              Next up: {name}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-cream/80">
              Pick a day with nothing else new. Start small — about ½ teaspoon — early in the day, then watch closely
              for 2 days. Keep serving it 2–3 times a week once it goes well.
            </p>
            <div className="mt-5">
              <Button variant="primary" size="lg" onClick={() => onStart(next)}>
                Mark first taste today
              </Button>
            </div>
          </div>

          {recipe ? (
            <div className="relative mx-2 mb-2 flex items-center gap-3 rounded-[22px] bg-paper p-2.5 pr-3 text-cocoa">
              <Plate size={60} tone="lilac">
                <MealArt recipeId={recipe.id} size={46} />
              </Plate>
              <div className="min-w-0 flex-1">
                <p className="kicker text-lilac-deep">First-taste recipe</p>
                <p className="mt-0.5 line-clamp-2 font-display text-[16px] font-bold leading-tight text-cocoa">{recipe.name}</p>
              </div>
              <ButtonLink href={`/recipes/${recipe.id}`} variant="secondary" size="md" className="px-4">
                See recipe
              </ButtonLink>
            </div>
          ) : null}

          <div className="relative px-5 pb-4 pt-2 [&>p]:text-cream/80">
            <SourceLine sources={["AAP", "LEAP"]}>Introduce allergens early and often — one new group at a time.</SourceLine>
          </div>
        </section>

        {onReorder ? (
          <div className="rounded-card bg-paper p-4 shadow-card" data-testid="order-override">
            <Select
              label="Pediatrician said a different group first?"
              value={order?.[0] ?? ""}
              onChange={(e) => {
                const g = e.target.value as AllergenGroup | "";
                if (g && g !== order?.[0]) {
                  track("allergen_order_set", { group: g });
                  onReorder(g);
                }
              }}
            >
              <option value="">Follow the evidence order (peanut, egg, milk…)</option>
              {ALLERGEN_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {ALLERGEN_LABELS[g]}
                </option>
              ))}
            </Select>
            {order && order.length > 0 && onResetOrder ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Chip tone="lilac">{label(order[0])} first, per your pediatrician</Chip>
                <Button variant="ghost" className="px-3" onClick={onResetOrder}>
                  Undo
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-cocoa-soft">Pip still keeps one new group at a time — only the order changes.</p>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="rounded-[28px] bg-mint-soft p-5" data-testid="next-up" data-case="done">
      <p className="kicker text-mint-deep">Complete</p>
      <h2 className="mt-2 font-display text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-cocoa">All 9 started</h2>
      <p className="mt-1 text-[15px] leading-relaxed text-cocoa">
        Every group that isn&apos;t on the avoid list has been tried. Keep the cleared ones in rotation 2–3 times a week.
      </p>
    </section>
  );
}

/** Reaction actions read as danger without shouting: paper pill, berry text and ring. */
const REACTION_BUTTON = "text-berry-deep ring-berry/40 hover:ring-berry";

/** Concentric plate rims bleeding off the placemat corner: the table, from above. */
function PlacematRim() {
  return (
    <span aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border-[22px] border-cream/[0.06]">
      <span className="absolute inset-8 rounded-full border-[10px] border-cream/[0.05]" />
    </span>
  );
}
