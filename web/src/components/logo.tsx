export function BowlMark({ className = "h-8 w-8" }: { className?: string }) {
  // A friendly bowl with a spoon, soft and hand-drawn in feel
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <ellipse cx="24" cy="40" rx="14" ry="3" fill="var(--color-sage-soft)" />
      <path
        d="M8 24c0-1.7 1.3-3 3-3h26c1.7 0 3 1.3 3 3 0 9.4-7.2 17-16 17S8 33.4 8 24Z"
        fill="var(--color-sage)"
      />
      <path
        d="M12 22.5c0-1 .8-1.8 1.8-1.8h20.4c1 0 1.8.8 1.8 1.8 0 7.6-5.4 13.5-12 13.5s-12-5.9-12-13.5Z"
        fill="var(--color-peach)"
      />
      <ellipse cx="24" cy="22" rx="10.5" ry="2.6" fill="var(--color-peach-deep)" opacity="0.5" />
      <path
        d="M29 20.5V9.5c0-1.8 1.2-3.3 3-3.6"
        stroke="var(--color-ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="32.5" cy="5.8" r="3.4" fill="var(--color-honey)" stroke="var(--color-ink)" strokeWidth="1.6" />
      <circle cx="19" cy="19" r="1.4" fill="var(--color-card)" />
      <circle cx="25" cy="18" r="1.1" fill="var(--color-card)" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <BowlMark className={compact ? "h-8 w-8" : "h-10 w-10"} />
      <span
        className="font-display font-bold tracking-tight text-ink"
        style={{ fontSize: compact ? "1.3rem" : "1.55rem" }}
      >
        tiny<span className="text-peach-deep">table</span>
      </span>
    </span>
  );
}
