import { Badge } from "@/components/ds/controls";
import type { SafetyVerdict } from "@/lib/domain/types";

/**
 * The personal verdict chip: Safe / Heads-up / Not yet, rendered from the
 * engine's verdict, never reworded. Hover shows the full messages.
 */
export function SafetyChip({ verdict, className = "" }: { verdict: SafetyVerdict; size?: "sm" | "md"; className?: string }) {
  if (verdict.blocked) {
    return (
      <span title={verdict.messages.join(" ")} className={className}>
        <Badge tone="danger">{verdict.codes.some((c) => c === "allergen_match") ? "On your avoid list" : "Not yet"}</Badge>
      </span>
    );
  }
  if (verdict.warnings.length > 0) {
    return (
      <span title={verdict.warnings.join(" ")} className={className}>
        <Badge tone="warn">Heads-up</Badge>
      </span>
    );
  }
  return (
    <span title="Screened for your baby's age, allergens and choking rules" className={className}>
      <Badge tone="brand">Safe for your baby</Badge>
    </span>
  );
}
