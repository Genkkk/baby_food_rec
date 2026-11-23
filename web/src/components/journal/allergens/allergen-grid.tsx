import { ALLERGEN_LABELS, type AllergenExposure, type AllergenGroup } from "@/lib/domain/types";
import { groupStates, type GroupState } from "@/lib/domain/allergens";
import { AllergenSticker } from "@/components/safety/allergen-sticker";

export const shortAllergenLabel = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/**
 * Sticker states for display. groupStates() lets the avoid list win over
 * everything, but a reaction we logged also lands on the avoid list (US-24) —
 * and the parent should see the berry cross and note for it (brief §4.4), not
 * a grey "avoid". So: reacted beats avoided; plain avoided stays for declared
 * allergies that were never tried.
 */
export function displayGroupStates(exposures: AllergenExposure[], avoid: AllergenGroup[]): GroupState[] {
  const reacted = new Set(exposures.filter((e) => e.status === "reacted").map((e) => e.group));
  return groupStates(exposures, avoid).map((s) =>
    s.status === "avoided" && reacted.has(s.group) ? { group: s.group, status: "reacted" } : s,
  );
}

/** The status line under each sticker, e.g. "1 day left". */
export function statusWords(s: GroupState): string {
  switch (s.status) {
    case "untried":
      return "Not yet";
    case "observing":
      return (s.daysLeft ?? 0) === 1 ? "1 day left" : `${(s.daysLeft ?? 0)} days left`;
    case "cleared":
      return "Cleared";
    case "reacted":
      return "Reacted";
    case "avoided":
      return "Avoid";
  }
}

const STATUS_TONE: Record<GroupState["status"], string> = {
  untried: "text-cocoa-faint",
  observing: "text-butter-deep",
  cleared: "text-mint-deep",
  reacted: "text-berry-deep",
  avoided: "text-cocoa-faint",
};

/** The 3×3 Big-9 sticker grid (brief `4.4). Each sticker opens its group. */
export function AllergenGrid({ states, onSelect }: { states: GroupState[]; onSelect: (group: AllergenGroup) => void }) {
  return (
    <ul aria-label="The Big 9 allergens" className="grid grid-cols-3 gap-2" data-testid="allergen-grid">
      {states.map((s) => {
        const words = statusWords(s);
        const name = shortAllergenLabel(s.group);
        return (
          <li key={s.group}>
            <button
              type="button"
              onClick={() => onSelect(s.group)}
              aria-label={`${name}: ${words}`}
              className="flex w-full flex-col items-center gap-1 rounded-card border-2 border-line bg-paper p-2 transition-colors hover:border-peach"
            >
              <AllergenSticker group={s.group} status={s.status} daysLeft={s.daysLeft} size={60} showLabel={false} />
              <span className="text-[13px] font-bold leading-tight text-cocoa">{name}</span>
              <span className={"text-[11px] font-extrabold leading-none " + STATUS_TONE[s.status]}>{words}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
