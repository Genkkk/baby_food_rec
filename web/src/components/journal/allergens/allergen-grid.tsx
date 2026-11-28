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

const STATUS_DOT: Record<GroupState["status"], string> = {
  untried: "bg-cocoa/20",
  observing: "bg-butter",
  cleared: "bg-mint-deep",
  reacted: "bg-berry",
  avoided: "bg-cocoa/40",
};

/**
 * The Big-9 grid (brief `4.4), v4: one paper surface split into a 3×3
 * table by hairlines; each cell is the group's stamp, its name and a status
 * dot. Each cell opens its group.
 */
export function AllergenGrid({ states, onSelect }: { states: GroupState[]; onSelect: (group: AllergenGroup) => void }) {
  return (
    <ul
      aria-label="The Big 9 allergens"
      className="grid grid-cols-3 overflow-hidden rounded-card bg-paper shadow-card"
      data-testid="allergen-grid"
    >
      {states.map((s, i) => {
        const words = statusWords(s);
        const name = shortAllergenLabel(s.group);
        return (
          <li
            key={s.group}
            className={(i % 3 !== 2 ? "border-r " : "") + (i < 6 ? "border-b " : "") + "border-line"}
          >
            <button
              type="button"
              onClick={() => onSelect(s.group)}
              aria-label={`${name}: ${words}`}
              className="flex w-full flex-col items-center gap-1.5 px-1 pb-3 pt-3.5 transition-colors duration-150 hover:bg-cream/70 active:bg-cream"
            >
              <AllergenSticker group={s.group} status={s.status} daysLeft={s.daysLeft} size={58} showLabel={false} />
              <span className="mt-0.5 text-[14px] font-bold leading-tight text-cocoa">{name}</span>
              <span className={"flex items-center gap-1.5 text-[12px] font-bold leading-none " + STATUS_TONE[s.status]}>
                <span aria-hidden className={"h-2 w-2 rounded-full " + STATUS_DOT[s.status]} />
                {words}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
