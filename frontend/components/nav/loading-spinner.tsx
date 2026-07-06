/**
 * Warm, on-brand loading state for the auth guard.
 *
 * The brief asked for "a warm, on-brand loading spinner (not a bare
 * 'Loading...')" — so this reuses the bowl-and-sprout mark from the login hero
 * (same SVG vocabulary, smaller) inside a soft primary bloom. A gentle
 * breathing animation on the sprout signals "alive, working" without the harsh
 * spin of a generic spinner. Falls back to a static state under
 * prefers-reduced-motion.
 *
 * Full-screen so the transition into the app or back to /login on refresh is
 * seamless — never a flash of unstyled content.
 */
export function LoadingSpinner({ label = "正在准备…" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-6"
    >
      <div className="relative flex size-20 items-center justify-center">
        {/* Soft orange bloom — pulsing, like warmth rising */}
        <span
          aria-hidden="true"
          className="animate-app-bloom absolute inset-0 rounded-full bg-primary/15 blur-md"
        />
        <BowlMark className="animate-app-breathe relative size-12 drop-shadow-[0_4px_12px_rgba(249,115,22,0.22)]" />
      </div>
      <p className="text-sm font-medium tracking-wide text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

/** Compact bowl + sprouting-leaf mark — mirrors the login hero vocabulary. */
function BowlMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="宝宝辅食" className={className}>
      {/* Steam */}
      <g
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      >
        <path d="M50 36 C 46 32 54 28 50 24" />
        <path d="M70 36 C 74 32 66 28 70 24" />
      </g>
      {/* Sprout */}
      <g fill="var(--secondary)">
        <path d="M60 60 C 52 54 44 54 40 58 C 44 66 54 68 60 62 Z" opacity="0.92" />
        <path d="M60 60 C 68 52 78 52 82 57 C 78 66 66 68 60 62 Z" opacity="0.78" />
      </g>
      <path
        d="M60 62 L 60 72"
        stroke="var(--secondary)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Bowl */}
      <ellipse
        cx="60"
        cy="72"
        rx="30"
        ry="7"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3.5"
      />
      <path
        d="M30 72 A 30 28 0 0 0 90 72 Z"
        fill="var(--primary)"
        opacity="0.18"
        stroke="var(--primary)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
