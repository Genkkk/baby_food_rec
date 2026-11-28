import { cn } from "@/components/ds/cn";

/**
 * TinyTable mark (v5): a plate seen from above with a single spoon-dot,
 * in brand basil. The wordmark is set in the heading face.
 */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={className}>
      <circle cx="16" cy="16" r="16" fill="var(--color-brand)" />
      <circle cx="16" cy="16" r="10" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="2.25" />
      <circle cx="16" cy="16" r="3.6" fill="#fff" />
    </svg>
  );
}

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      <span className="font-heading text-[19px] font-semibold tracking-[-0.02em] text-fg">TinyTable</span>
    </span>
  );
}
