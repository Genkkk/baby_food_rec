import { Chip } from "@/components/ui/chip";
import type { SafetyVerdict } from "@/lib/domain/types";

/**
 * The personal verdict chip: Safe / Warning / Not yet — rendered from the
 * engine's verdict, never reworded. Hover/tap shows the full messages.
 */

export function SafetyChip({ verdict, size = "md", className = "" }: { verdict: SafetyVerdict; size?: "sm" | "md"; className?: string }) {
  const pad = size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12px]";
  if (verdict.blocked) {
    return (
      <Chip tone="berry" className={pad + " " + className} title={verdict.messages.join(" ")}>
        {verdict.codes.some((c) => c === "allergen_match") ? "On your avoid list" : "Not yet"}
      </Chip>
    );
  }
  if (verdict.warnings.length > 0) {
    return (
      <Chip tone="butter" className={pad + " " + className} title={verdict.warnings.join(" ")}>
        Heads-up
      </Chip>
    );
  }
  return (
    <Chip tone="mint" className={pad + " " + className} title="Screened for your baby's age, allergens and choking rules">
      Safe for your baby
    </Chip>
  );
}
