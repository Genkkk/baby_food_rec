import type { ReactNode } from "react";

/**
 * Ring — progress as a ring (Apple Activity idiom). Either a continuous
 * `value` (0..1) or discrete `segments` (e.g. the 9 allergen groups), each
 * with its own colour. Centre content is free (big number, Pip, art).
 */

export interface RingSegment {
  color: string;
  /** Accessible name, e.g. "Peanut: cleared". */
  label?: string;
}

export interface RingProps {
  size?: number;
  stroke?: number;
  /** Continuous progress 0..1 (ignored when segments are given). */
  value?: number;
  color?: string;
  track?: string;
  segments?: RingSegment[];
  /** Gap between segments in degrees. */
  gap?: number;
  label?: string;
  className?: string;
  children?: ReactNode;
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p = (a: number) => [cx + r * Math.cos(((a - 90) * Math.PI) / 180), cy + r * Math.sin(((a - 90) * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function Ring({
  size = 120,
  stroke = 12,
  value = 0,
  color = "var(--color-peach)",
  track = "rgba(42,29,23,0.08)",
  segments,
  gap = 6,
  label,
  className = "",
  children,
}: RingProps) {
  const c = size / 2;
  const r = c - stroke / 2 - 1;
  const circ = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div
      className={"relative inline-flex shrink-0 items-center justify-center " + className}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="absolute inset-0">
        {segments && segments.length > 0 ? (
          segments.map((s, i) => {
            const span = 360 / segments.length;
            const a0 = i * span + gap / 2;
            const a1 = (i + 1) * span - gap / 2;
            return <path key={i} d={arc(c, c, r, a0, a1)} stroke={s.color} strokeWidth={stroke} strokeLinecap="round" fill="none" />;
          })
        ) : (
          <>
            <circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
            <circle
              cx={c}
              cy={c}
              r={r}
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - v)}
              transform={`rotate(-90 ${c} ${c})`}
              style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.23, 1, 0.32, 1)" }}
            />
          </>
        )}
      </svg>
      <div className="relative flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
