import { ALLERGEN_LABELS, type AllergenExposure, type AllergenGroup } from "@/lib/domain/types";
import { groupStates, type GroupState } from "@/lib/domain/allergens";
import { AllergenSticker } from "@/components/safety/allergen-sticker";
import { CaretRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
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
  untried: "text-fg-muted",
  observing: "text-warn",
  cleared: "text-ok-fg",
  reacted: "text-danger",
  avoided: "text-fg-muted",
};

/**
 * The Big 9 as a calm list: the group's sticker (owned by the safety
 * scope), its name and where it stands. Cleared groups get a sage check;
 * "Not yet" stays muted. Every row opens the group's sheet.
 */
export function AllergenGrid({ states, onSelect }: { states: GroupState[]; onSelect: (group: AllergenGroup) => void }) {
  return (
    <ul
      aria-label="The Big 9 allergens"
      className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised"
      data-testid="allergen-grid"
    >
      {states.map((s) => {
        const words = statusWords(s);
        const name = shortAllergenLabel(s.group);
        return (
          <li key={s.group}>
            <button
              type="button"
              onClick={() => onSelect(s.group)}
              aria-label={`${name}: ${words}`}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06]"
            >
              <span className="flex w-11 shrink-0 justify-center [&>div]:!w-auto">
                <AllergenSticker group={s.group} status={s.status} daysLeft={s.daysLeft} size={40} showLabel={false} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block text-fg">{name}</span>
                <span className={cn("t-footnote block", STATUS_TEXT[s.status])}>{words}</span>
              </span>
              {s.status === "cleared" ? <CheckCircleIcon aria-hidden size={22} weight="fill" className="shrink-0 text-ok" /> : null}
              <CaretRightIcon aria-hidden size={16} weight="bold" className="shrink-0 text-fg-muted" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
