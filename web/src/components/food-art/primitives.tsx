import type { ReactNode } from "react";

/**
 * TinyTable art kit — the shared atoms of every bespoke SVG illustration
 * (brief §7.3). Flat kawaii: 2.5px cocoa outline with round joins, palette
 * fills, one white 60% highlight per shape, dot eyes with a white glint,
 * blush at 70%. No gradients, no text, no external assets.
 *
 * Everything draws inside viewBox 0 0 96 96.
 */

/** Cocoa ink — the single outline colour. */
export const INK = "#3F2E27";
export const WHITE = "#FFFFFF";

/** Palette — mirrors the globals.css tokens (brief §7.1). */
export const P = {
  peach: "#FF8A5B",
  peachDeep: "#E8602F",
  peachSoft: "#FFE4D6",
  butter: "#FFD66B",
  butterDeep: "#A86B00",
  butterSoft: "#FFF1C9",
  mint: "#8FDDB9",
  mintDeep: "#1E7F5C",
  mintSoft: "#DDF6EA",
  sky: "#9ED5FF",
  skyDeep: "#2563A8",
  skySoft: "#E3F2FF",
  berry: "#FF7A90",
  berryDeep: "#C4304F",
  berrySoft: "#FFE3E8",
  lilac: "#C9B6FF",
  lilacDeep: "#5B3FC4",
  lilacSoft: "#EEE7FF",
  cream: "#FFF9F0",
  creamDeep: "#FBEEDC",
  paper: "#FFFFFF",
  cocoaSoft: "#6B564D",
  cocoaFaint: "#9C8A80",
  blush: "#FF9A8B",
} as const;

export type Palette = (typeof P)[keyof typeof P];

export interface ArtSvgProps {
  size: number;
  className?: string;
  title?: string;
  strokeWidth?: number;
  children: ReactNode;
}

/**
 * The <svg> wrapper every illustration renders into. Accessible name comes
 * from `title`; otherwise the art is decorative (aria-hidden).
 */
export function ArtSvg({ size, className = "", title, strokeWidth = 2.5, children }: ArtSvgProps) {
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true as const };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      stroke={INK}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      focusable="false"
      {...a11y}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export type Glint = "tl" | "tr" | "bl" | "br";
const GLINT_OFFSET: Record<Glint, [number, number]> = {
  tl: [-0.34, -0.34],
  tr: [0.34, -0.34],
  bl: [-0.34, 0.34],
  br: [0.34, 0.34],
};

/** Dot eye with a tiny white glint. The glint corner reads as the gaze. */
export function Eye({ cx, cy, r = 2.8, glint = "tl" }: { cx: number; cy: number; r?: number; glint?: Glint }) {
  const [dx, dy] = GLINT_OFFSET[glint];
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={INK} stroke="none" />
      <circle cx={cx + dx * r} cy={cy + dy * r} r={r * 0.36} fill={WHITE} stroke="none" />
    </>
  );
}

/** Closed happy eye — an upward arc ("^"). */
export function HappyEye({ cx, cy, w = 4.5, h = 5 }: { cx: number; cy: number; w?: number; h?: number }) {
  return <path d={`M ${cx - w} ${cy} Q ${cx} ${cy - h} ${cx + w} ${cy}`} fill="none" />;
}

/** Closed sleepy eye — a downward arc ("u"). */
export function SleepyEye({ cx, cy, w = 4.5, h = 4 }: { cx: number; cy: number; w?: number; h?: number }) {
  return <path d={`M ${cx - w} ${cy} Q ${cx} ${cy + h} ${cx + w} ${cy}`} fill="none" />;
}

/** Blush — 70% opacity, no outline. */
export function Blush({ cx, cy, rx = 4, ry = 2.4, opacity = 0.7 }: { cx: number; cy: number; rx?: number; ry?: number; opacity?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={P.blush} opacity={opacity} stroke="none" />;
}

/** The one white 60% highlight every shape carries. */
export function Highlight({ cx, cy, rx = 6, ry = 3, rot = -35 }: { cx: number; cy: number; rx?: number; ry?: number; rot?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={WHITE} opacity={0.6} stroke="none" transform={`rotate(${rot} ${cx} ${cy})`} />;
}

/** Four-point sparkle with concave sides. */
export function Sparkle({ cx, cy, s = 5, fill = P.butter }: { cx: number; cy: number; s?: number; fill?: string }) {
  const k = s * 0.2;
  const d =
    `M ${cx} ${cy - s} Q ${cx + k} ${cy - k} ${cx + s} ${cy} Q ${cx + k} ${cy + k} ${cx} ${cy + s} ` +
    `Q ${cx - k} ${cy + k} ${cx - s} ${cy} Q ${cx - k} ${cy - k} ${cx} ${cy - s} Z`;
  return <path d={d} fill={fill} strokeWidth={2} />;
}

export type Mouth = "smile" | "open" | "small" | "flat" | "wavy" | "o";

/** A tiny face: two dot eyes, optional blush, one mouth. */
export function Face({
  cx,
  cy,
  gap = 9,
  mouth = "smile",
  blush = true,
  mouthY = 6,
  blushY = 5,
  eyeR = 2.6,
}: {
  cx: number;
  cy: number;
  gap?: number;
  mouth?: Mouth;
  blush?: boolean;
  mouthY?: number;
  blushY?: number;
  eyeR?: number;
}) {
  const my = cy + mouthY;
  const lx = cx - gap / 2;
  const rx = cx + gap / 2;
  return (
    <>
      <Eye cx={lx} cy={cy} r={eyeR} />
      <Eye cx={rx} cy={cy} r={eyeR} />
      {blush ? (
        <>
          <Blush cx={lx - 4.5} cy={cy + blushY} rx={3.6} ry={2.2} />
          <Blush cx={rx + 4.5} cy={cy + blushY} rx={3.6} ry={2.2} />
        </>
      ) : null}
      {mouth === "smile" ? <path d={`M ${cx - 3} ${my} Q ${cx} ${my + 3} ${cx + 3} ${my}`} fill="none" /> : null}
      {mouth === "small" ? <path d={`M ${cx - 2} ${my} Q ${cx} ${my + 2} ${cx + 2} ${my}`} fill="none" /> : null}
      {mouth === "open" ? <path d={`M ${cx - 4.5} ${my - 1} Q ${cx} ${my + 8} ${cx + 4.5} ${my - 1} Z`} fill={INK} stroke="none" /> : null}
      {mouth === "flat" ? <path d={`M ${cx - 3} ${my} L ${cx + 3} ${my}`} fill="none" /> : null}
      {mouth === "wavy" ? (
        <path d={`M ${cx - 4} ${my} Q ${cx - 2} ${my - 2} ${cx} ${my} Q ${cx + 2} ${my + 2} ${cx + 4} ${my}`} fill="none" />
      ) : null}
      {mouth === "o" ? <circle cx={cx} cy={my} r={1.8} fill={INK} stroke="none" /> : null}
    </>
  );
}

/** A curl of steam. */
export function SteamCurl({ x, y, s = 1, color = P.cocoaFaint }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <path
      d="M 0 0 C -5 4 5 8 0 12 C -3 15 0 18 2 20"
      fill="none"
      stroke={color}
      strokeWidth={2.2}
      transform={`translate(${x} ${y}) scale(${s})`}
    />
  );
}

/** A leaf pointing along +x from (x, y), rotated by `rot` degrees. */
export function Leaf({
  x,
  y,
  len = 14,
  w = 8,
  rot = -40,
  fill = P.mint,
  vein = true,
}: {
  x: number;
  y: number;
  len?: number;
  w?: number;
  rot?: number;
  fill?: string;
  vein?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path
        d={`M 0 0 C ${len * 0.3} ${-w * 0.95} ${len * 0.7} ${-w * 0.95} ${len} 0 C ${len * 0.7} ${w * 0.95} ${len * 0.3} ${w * 0.95} 0 0 Z`}
        fill={fill}
      />
      {vein ? <path d={`M 2 0 L ${len - 3} 0`} fill="none" strokeWidth={1.3} opacity={0.45} /> : null}
    </g>
  );
}

/** A cluster of dots — seeds, kernels, texture. */
export function Dots({ pts, r = 1.6, fill = INK, opacity = 0.6 }: { pts: Array<[number, number]>; r?: number; fill?: string; opacity?: number }) {
  return (
    <>
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={fill} opacity={opacity} stroke="none" />
      ))}
    </>
  );
}

/** A small stem line. */
export function Stem({ x, y, h = 8, curve = -3 }: { x: number; y: number; h?: number; curve?: number }) {
  return <path d={`M ${x} ${y} Q ${x + curve} ${y - h / 2} ${x + curve * 0.4} ${y - h}`} fill="none" />;
}
