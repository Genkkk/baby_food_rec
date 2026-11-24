import { useMemo } from "react";

/**
 * Confetti — a Duolingo-style radial burst: pieces fly out from the middle
 * of the container, spin, shrink and fade. Deterministic per index so SSR
 * and client markup match. Decorative only (aria-hidden).
 */

const COLORS = ["#FF7A45", "#FFC93C", "#4ED29A", "#6FC3FF", "#FF5C78", "#A895FF", "#FFFFFF"];

function rand(i: number, salt: number): number {
  // deterministic 0..1 from (index, salt) — FNV-ish hash
  let h = 2166136261 ^ (i * 374761393 + salt * 668265263);
  h = Math.imul(h, 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h >>> 0) % 10000) / 10000;
}

export interface ConfettiProps {
  count?: number;
  /** Burst radius in px. */
  radius?: number;
  className?: string;
  /** Origin of the burst inside the container (percent). */
  originX?: number;
  originY?: number;
}

export function Confetti({ count = 20, radius = 70, className = "", originX = 50, originY = 45 }: ConfettiProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (rand(i, 1) - 0.5) * 0.5;
        const dist = radius * (0.55 + rand(i, 2) * 0.6);
        const size = 6 + Math.round(rand(i, 3) * 5);
        return {
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 18,
          size,
          rect: rand(i, 4) > 0.55,
          color: COLORS[i % COLORS.length],
          delay: Math.round(rand(i, 5) * 120),
          spin: 200 + Math.round(rand(i, 6) * 220),
        };
      }),
    [count, radius],
  );

  return (
    <div aria-hidden className={"pointer-events-none absolute inset-0 z-10 " + className}>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute block animate-confetti-burst"
          style={
            {
              left: originX + "%",
              top: originY + "%",
              width: p.size,
              height: p.rect ? p.size * 1.6 : p.size,
              borderRadius: p.rect ? 3 : "50%",
              background: p.color,
              "--cx": p.dx + "px",
              "--cy": p.dy + "px",
              "--spin": p.spin + "deg",
              animationDelay: p.delay + "ms",
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
