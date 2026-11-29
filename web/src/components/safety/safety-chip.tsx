import { Badge, type BadgeTone } from "@/components/ds/controls";
import type { SafetyVerdict } from "@/lib/domain/types";

/**
 * The personal verdict chip, derived from the engine's verdict (never
 * reworded: the full messages are on hover and in the Callouts beside it).
 *  - blocked by the avoid list  → danger "On your avoid list"
 *  - blocked otherwise          → info  "Not yet" (a normal "later", not a hazard)
 *  - a warning                  → warn, named specifically ("Has egg", "Rice-based")
 *  - clear                      → ok    "Safe for your baby"
 */
export function verdictChip(verdict: SafetyVerdict): { label: string; tone: BadgeTone; title: string } {
  if (verdict.blocked) {
    const avoided = verdict.codes.some((c) => c === "allergen_match");
    return { label: avoided ? "On your avoid list" : "Not yet", tone: avoided ? "danger" : "info", title: verdict.messages.join(" ") };
  }
  if (verdict.warnings.length > 0) {
    const w = verdict.warnings[0];
    const taste = w.match(/^First (.+?) taste/i);
    const label = taste
      ? "Has " + taste[1]
      : /^Rice-based/i.test(w)
        ? "Rice-based"
        : /reaction/i.test(w)
          ? "Logged reaction"
          : "Check the notes";
    return { label, tone: "warn", title: verdict.warnings.join(" ") };
  }
  return { label: "Safe for your baby", tone: "ok", title: "Screened for your baby's age, allergens and choking rules" };
}

export function SafetyChip({ verdict, className = "" }: { verdict: SafetyVerdict; size?: "sm" | "md"; className?: string }) {
  const chip = verdictChip(verdict);
  return (
    <span title={chip.title} className={className}>
      <Badge tone={chip.tone}>{chip.label}</Badge>
    </span>
  );
}
