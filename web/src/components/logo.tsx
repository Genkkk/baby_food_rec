export function BowlMark({ className = "h-8 w-8" }: { className?: string }) {
  // Hand-drawn bowl + spoon mark
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 24c0-1.7 1.3-3 3-3h26c1.7 0 3 1.3 3 3 0 9.4-7.2 17-16 17S8 33.4 8 24Z"
        fill="var(--color-forest)"
      />
      <path
        d="M13 21.5c0-1 .8-1.8 1.8-1.8H33c1 0 1.8.8 1.8 1.8 0 7.6-5.8 13.8-11.4 14.7-4.9-1.3-10.4-7-10.4-14.7Z"
        fill="var(--color-apricot)"
      />
      <circle cx="24" cy="17.5" r="3.4" fill="var(--color-clay)" />
      <path
        d="M24 14.5V9c0-1.6 1-3 2.6-3"
        stroke="var(--color-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12 41.5c8 3 16 3 24 0"
        stroke="var(--color-sage)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <BowlMark className={compact ? "h-7 w-7" : "h-9 w-9"} />
      <span
        className="font-display font-semibold tracking-tight text-ink"
        style={{ fontSize: compact ? "1.25rem" : "1.45rem" }}
      >
        tiny<span className="text-clay">table</span>
      </span>
    </span>
  );
}
