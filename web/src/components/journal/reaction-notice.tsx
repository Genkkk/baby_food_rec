import { ALLERGEN_GROUPS, ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { Card, TextInput } from "@/components/ui";
import { Select } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";

/** Verbatim from PRD `4.4 — safety copy is never reworded by Pip. */
export const EMERGENCY_COPY =
  "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";
export const DISCLAIMER_COPY =
  "Educational information — not medical advice. Always check with your pediatrician, especially for allergies and feeding concerns.";

const label = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/**
 * The reaction form every "there was a reaction" path shows (brief `8):
 * emergency copy first, then which allergen and what happened, with the
 * educational disclaimer repeated. Used by the verdict sheet, the allergen
 * sheet and the add-a-meal reaction toggle.
 */
export function ReactionNotice({
  group,
  suggested,
  onGroup,
  note,
  onNote,
  noteLabel = "What happened?",
}: {
  /** Currently chosen group ("" = none). */
  group: AllergenGroup | "";
  /** Groups to list first — the ones actually in the meal. */
  suggested: AllergenGroup[];
  onGroup: (g: AllergenGroup | "") => void;
  note: string;
  onNote: (n: string) => void;
  noteLabel?: string;
}) {
  const others = ALLERGEN_GROUPS.filter((g) => !suggested.includes(g));
  return (
    <div className="flex flex-col gap-3" data-testid="reaction-notice">
      <Card tone="berry" className="p-3">
        <p className="text-[15px] font-bold leading-snug text-cocoa">{EMERGENCY_COPY}</p>
        <div className="mt-2 flex items-center gap-1">
          <SourceBadge source="AAP" />
          <SourceBadge source="NHS" />
        </div>
      </Card>

      <Select
        label="Which allergen?"
        value={group}
        onChange={(e) => onGroup(e.target.value as AllergenGroup | "")}
      >
        <option value="">Not sure / none of these</option>
        {suggested.map((g) => (
          <option key={g} value={g}>
            {ALLERGEN_LABELS[g]}
          </option>
        ))}
        {others.map((g) => (
          <option key={g} value={g}>
            {ALLERGEN_LABELS[g]}
          </option>
        ))}
      </Select>
      <p className="-mt-1 text-[12px] text-cocoa-faint">
        {group ? `${label(group)} moves to the avoid list — every plan will skip it until you clear it.` : "Pick the food group that caused it."}
      </p>

      <TextInput
        label={noteLabel}
        placeholder="e.g. hives on cheeks 20 min after lunch"
        value={note}
        onChange={(e) => onNote(e.target.value)}
        maxLength={200}
      />
      <p className="text-[12px] leading-relaxed text-cocoa-faint">{DISCLAIMER_COPY}</p>
    </div>
  );
}
