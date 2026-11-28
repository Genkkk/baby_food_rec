import { ALLERGEN_LABELS, type AllergenExposure, type AllergenGroup } from "@/lib/domain/types";
import { groupStates, type GroupState } from "@/lib/domain/allergens";
import { AllergenSticker } from "@/components/safety/allergen-sticker";
import { cn } from "@/components/ds";

export const shortAllergenLabel = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/**
 * Sticker states for display. groupStates() lets the avoid list win over
 * everything, but a reaction we logged also lands on the avoid list (US-24),
 * and the parent should see the reaction and its note, not a grey "avoid".
 * So: reacted beats avoided; plain avoided stays for declared allergies that
 * were never tried.
 */
export function displayGroupStates(exposures: AllergenExposure[], avoid: AllergenGroup[]): GroupState[] {
  const reacted = new Set(exposures.filter((e) => e.status === "reacted").map((e) => e.group));
  return groupStates(exposures, avoid).map((s) => (s.status === "avoided" && reacted.has(s.group) ? { group: s.group, status: "reacted" } : s));
}

/** The status line under each sticker, e.g. "1 day left". */
export function statusWords(s: GroupState): string {
  switch (s.status) {
    case "untried":
      return "Not yet";
    case "observing":
      return (s.daysLeft ?? 0) === 1 ? "1 day left" : `${s.daysLeft ?? 0} days left`;
    case "cleared":
      return "Cleared";
    case "reacted":
      return "Reacted";
    case "avoided":
      return "Avoid";
  }
}

export const STATUS_TEXT: Record<GroupState["status"], string> = {
  untried: "text-fg-subtle",
  observing: "text-warn",
  cleared: "text-brand",
  reacted: "text-danger",
  avoided: "text-fg-subtle",
};

/**
 * The Big-9 grid: one surface split into a 3×3 table by hairlines; each
 * cell is the group's sticker (owned by the safety scope), its name and its
 * status. Every cell opens the group's sheet.
 */
export function AllergenGrid({ states, onSelect }: { states: GroupState[]; onSelect: (group: AllergenGroup) => void }) {
  return (
    <ul
      aria-label="The Big 9 allergens"
      className="grid grid-cols-3 gap-px overflow-hidden rounded-panel bg-hairline shadow-raised"
      data-testid="allergen-grid"
    >
      {states.map((s) => {
        const words = statusWords(s);
        const name = shortAllergenLabel(s.group);
        return (
          <li key={s.group} className="bg-surface">
            <button
              type="button"
              onClick={() => onSelect(s.group)}
              aria-label={`${name}: ${words}`}
              className="flex w-full flex-col items-center gap-1 px-1 pb-3 pt-3.5 transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06]"
            >
              <AllergenSticker group={s.group} status={s.status} daysLeft={s.daysLeft} size={56} showLabel={false} />
              <span className="t-callout mt-1 font-semibold leading-tight text-fg">{name}</span>
              <span className={cn("t-caption font-semibold", STATUS_TEXT[s.status])}>{words}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
