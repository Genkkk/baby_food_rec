import { CheckIcon, HeartIcon, MinusIcon } from "@phosphor-icons/react";
import type { LogAmount } from "@/lib/domain/types";
import { cn } from "@/components/ds";

/**
 * How a meal went, as one round mark: the same visual language as the week
 * strip (heart = loved, check = ate some, minus = not today). Decorative;
 * the label next to it carries the meaning.
 */
const MARK: Record<LogAmount, { cls: string; Icon: typeof HeartIcon; weight: "fill" | "bold" }> = {
  loved: { cls: "bg-brand text-fg-inverse", Icon: HeartIcon, weight: "fill" },
  some: { cls: "bg-surface text-brand ring-1 ring-inset ring-brand/45", Icon: CheckIcon, weight: "bold" },
  none: { cls: "bg-sunken text-fg-muted", Icon: MinusIcon, weight: "bold" },
};

export function AmountMark({ amount, size = 28, className }: { amount: LogAmount; size?: number; className?: string }) {
  const m = MARK[amount];
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full", m.cls, className)} style={{ width: size, height: size }}>
      <m.Icon size={Math.round(size * 0.5)} weight={m.weight} />
    </span>
  );
}
