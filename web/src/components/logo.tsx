export function BowlMark({ className = 'h-8 w-8' }: { className?: string }) {
  // Neon orbit bowl — spoon as a satellite
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx='24' cy='24' r='21' stroke='var(--color-lime)' stroke-opacity='0.35' stroke-width='1.5' stroke-dasharray='3 5' />
      <path
        d='M9 26c0-1.4 1.1-2.5 2.5-2.5h25c1.4 0 2.5 1.1 2.5 2.5 0 8.3-6.7 15-13.5 15S9 34.3 9 26Z'
        fill='var(--color-ink-2)'
        stroke='var(--color-lime)'
        stroke-width='2'
      />
      <path d='M14 26.5c2 3.5 5.5 5.5 10 5.5s8-2 10-5.5' stroke='var(--color-lime)' stroke-width='2' stroke-linecap='round' />
      <circle cx='33' cy='13' r='3.2' fill='var(--color-apricot)' />
      <path d='M35.5 10.5 39 7' stroke='var(--color-apricot)' stroke-width='2.4' stroke-linecap='round' />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className='inline-flex items-center gap-2.5 select-none'>
      <BowlMark className={compact ? 'h-7 w-7' : 'h-9 w-9'} />
      <span className='font-display text-text-hi tracking-tight' style={{ fontSize: compact ? '1.3rem' : '1.5rem' }}>
        tiny<span className='text-lime italic'>table</span>
      </span>
    </span>
  );
}