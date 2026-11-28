import { ALLERGEN_GROUPS, ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { Callout, SelectField, TextField } from "@/components/ds";
import { SourceBadge } from "@/components/source-badge";

/** Verbatim from PRD §4.4. Safety copy is never reworded, shortened or restyled. */
export const EMERGENCY_COPY =
  "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";
export const DISCLAIMER_COPY =
  "Educational information — not medical advice. Always check with your pediatrician, especially for allergies and feeding concerns.";

const label = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/**
 * The reaction form every "there was a reaction" path shows: the emergency
 * copy first (danger Callout, role=alert), then which allergen and what
 * happened, with the educational disclaimer. Used by the verdict sheet, the
 * group sheet and the add-a-meal reaction switch.
 */
export function ReactionNotice({
  group,
  suggested,
  onGroup,
  note,
  onNote,
  noteLabel = "What happened?",
  lockGroup = false,
}: {
  /** Currently chosen group ("" = none). */
  group: AllergenGroup | "";
  /** Groups to list first: the ones actually in the meal. */
  suggested: AllergenGroup[];
  onGroup: (g: AllergenGroup | "") => void;
  note: string;
  onNote: (n: string) => void;
  noteLabel?: string;
  /** The group is fixed by context (a group's own sheet): no picker, just the consequence. */
  lockGroup?: boolean;
}) {
  const others = ALLERGEN_GROUPS.filter((g) => !suggested.includes(g));
  const fixed = lockGroup && group !== "";

  return (
    <div className="flex flex-col gap-4" data-testid="reaction-notice">
      <Callout
        tone="danger"
        title={EMERGENCY_COPY}
        action={
          <span className="-my-2 inline-flex items-center gap-0.5">
            <SourceBadge source="AAP" />
            <SourceBadge source="NHS" />
          </span>
        }
      />

      {fixed ? (
        <Callout tone="warn" title={`${label(group as AllergenGroup)} moves to the avoid list`}>
          Every plan, swap and recipe skips it until you clear the reaction.
        </Callout>
      ) : (
        <SelectField
          label="Which allergen?"
          hint={group ? `${label(group)} moves to the avoid list. Every plan skips it until you clear it.` : "Pick the food group that caused it."}
          value={group}
          onChange={(e) => onGroup(e.target.value as AllergenGroup | "")}
        >
          <option value="">Not sure, or none of these</option>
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
        </SelectField>
      )}

      <TextField
        label={noteLabel}
        placeholder="e.g. hives on cheeks 20 min after lunch"
        value={note}
        onChange={(e) => onNote(e.target.value)}
        maxLength={200}
      />
      <p className="t-footnote text-fg-muted">{DISCLAIMER_COPY}</p>
    </div>
  );
}
