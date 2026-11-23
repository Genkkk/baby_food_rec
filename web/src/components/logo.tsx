export function BowlMark({ className = "h-6 w-6" }: { className?: string }) {
  // Geometric mark: a bowl (half circle) with a level line and a spoon tick.
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M3 11h18a9 9 0 0 1-18 0Z" fill="currentColor" />
      <path d="M5 11h14" stroke="var(--color-bg)" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M15 9V4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="15" cy="3.5" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none text-clay">
      <BowlMark className={compact ? "h-6 w-6" : "h-7 w-7"} />
      <span className="font-display font-semibold tracking-tight text-ink" style={{ fontSize: compact ? "1.05rem" : "1.2rem" }}>
        TinyTable
      </span>
    </span>
  );
}
