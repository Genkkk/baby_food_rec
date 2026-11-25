import { ALLERGEN_GROUPS, ALLERGEN_LABELS, type AllergenExposure, type AllergenGroup } from "@/lib/domain/types";
import { spotlightRecipeIdFor, type GroupState } from "@/lib/domain/allergens";
import { RECIPES } from "@/data/recipes";
import { track } from "@/lib/track";
import { formatDateShort } from "@/lib/format";
import { Button, Card, Chip, Select, Sticker } from "@/components/ui";
import { SourceLine } from "@/components/source-badge";
import { MealArt } from "../art";
import { ButtonLink } from "../button-link";
import { shortAllergenLabel as label } from "./allergen-grid";

/**
 * The card at the top of the allergen map: what needs a decision now, in
 * priority order — a verdict that is due, a group being watched, or the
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
      <Card tone="butter" className="p-4" data-testid="next-up" data-case="verdict">
        <Sticker tone="lilac" rotate={-3}>
          Verdict time
        </Sticker>
        <h2 className="mt-2 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
          How did {name.toLowerCase()} go?
        </h2>
        <p className="mt-1 text-[14px] leading-relaxed text-cocoa">
          First taste {formatDateShort(due.firstTriedDate)} — the 2-day watch is over. If there were no signs of a
          reaction, clear it and keep {name.toLowerCase()} in rotation.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="mint" onClick={() => onClear(due.group)}>
            All good — clear it
          </Button>
          <Button variant="secondary" className="border-berry text-berry-deep" onClick={() => onVerdict(due.group, "reaction")}>
            There was a reaction
          </Button>
        </div>
      </Card>
    );
  }

  if (watching) {
    const name = label(watching.group);
    const daysLeft = states.find((s) => s.group === watching.group)?.daysLeft ?? 0;
    return (
      <Card tone="butter" className="p-4" data-testid="next-up" data-case="observing">
        <Sticker tone="butter" rotate={2}>
          Watching
        </Sticker>
        <h2 className="mt-2 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">
          {name} — {daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}
        </h2>
        <p className="mt-1 text-[14px] leading-relaxed text-cocoa">
          First taste {formatDateShort(watching.firstTriedDate)}. Watch for rash, hives, vomiting or swelling, and
          keep the rest of {babyName ? `${babyName}'s` : "today's"} food to things already tolerated. A new group can
          start once this window closes.
        </p>
        <div className="mt-3">
          <Button variant="secondary" className="border-berry text-berry-deep" onClick={() => onVerdict(watching.group, "reaction")}>
            Log a reaction
          </Button>
        </div>
        <SourceLine sources={["AAP", "NHS"]}>Watch closely after every new allergen; serve it early in the day.</SourceLine>
      </Card>
    );
  }

  if (next) {
    const name = label(next);
    const spotlight = spotlightRecipeIdFor(next, RECIPES);
    const recipe = spotlight ? RECIPES.find((r) => r.id === spotlight) : null;
    return (
      <Card tone="lilac" className="p-4" data-testid="next-up" data-case="next">
        <Sticker tone="lilac" rotate={-3}>
          Next up
        </Sticker>
        <h2 className="mt-2 font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">Next up: {name}</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-cocoa">
          Pick a day with nothing else new. Start small — about ½ teaspoon — early in the day, then watch closely for
          2 days. Keep serving it 2–3 times a week once it goes well.
        </p>
        {recipe ? (
          <div className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-white bg-paper/70 p-2">
            <MealArt recipeId={recipe.id} size={48} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-lilac-deep">First-taste recipe</p>
              <p className="truncate font-display text-[16px] font-bold text-cocoa">{recipe.name}</p>
            </div>
            <ButtonLink href={`/recipes/${recipe.id}`} variant="secondary" className="px-3 text-[13px]">
              See recipe
            </ButtonLink>
          </div>
        ) : null}
        <div className="mt-3">
          <Button variant="lilac" onClick={() => onStart(next)}>
            Mark first taste today
          </Button>
        </div>
        {onReorder ? (
          <div className="mt-4 border-t-2 border-white/70 pt-3" data-testid="order-override">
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
                <Button variant="ghost" className="h-9 px-3 text-[13px]" onClick={onResetOrder}>
                  Undo
                </Button>
              </div>
            ) : (
              <p className="mt-1 text-[12px] text-cocoa-soft">Pip still keeps one new group at a time — only the order changes.</p>
            )}
          </div>
        ) : null}
        <SourceLine sources={["AAP", "LEAP"]}>Introduce allergens early and often — one new group at a time.</SourceLine>
      </Card>
    );
  }

  return (
    <Card tone="mint" className="p-4" data-testid="next-up" data-case="done">
      <h2 className="font-display text-[24px] font-extrabold leading-tight tracking-tight text-cocoa">All 9 started</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-cocoa">
        Every group that isn&apos;t on the avoid list has been tried. Keep the cleared ones in rotation 2–3 times a week.
      </p>
    </Card>
  );
}
