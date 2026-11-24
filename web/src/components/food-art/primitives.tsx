import { useId } from "react";
import type { ReactNode } from "react";

/**
 * TinyTable art kit — the shared atoms of every bespoke SVG illustration
 * (brief §7.3).
 *
 * Two layers live here:
 *  • The original soft kit (INK / P / ArtSvg / Eye / Blush / Highlight …) —
 *    still used by the UI icon art (Pip, LogFace, MealSlotIcon, MealArt).
 *  • The illustration kit used by the food gallery (`C` two-tone palette,
 *    `paint`, `Shade`, `ArtEye`, `ArtFace`): saturated fills outlined in a
 *    darker shade of their own colour, a deep crescent on the lower-right and
 *    one white highlight — no gradients, no text, no external assets.
 *
 * Everything draws inside viewBox 0 0 96 96.
 */

/** Cocoa ink — outline colour of the soft kit. */
export const INK = "#3F2E27";
export const WHITE = "#FFFFFF";
/** Pupil / mouth colour of the illustration kit. */
export const PUPIL = "#4A2F1B";

/** Soft palette — mirrors the globals.css tokens (brief §7.1). */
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

/* ------------------------------------------------------------------ */
/* Illustration kit (food gallery)                                     */
/* ------------------------------------------------------------------ */

/** A two-tone colour: `base` fills, `deep` outlines and shades. */
export interface Tone {
  readonly base: string;
  readonly deep: string;
}

/** Saturated illustration palette — art only; the UI keeps the soft tokens. */
export const C = {
  peach: { base: "#FF7A45", deep: "#D4531C" },
  butter: { base: "#FFC93C", deep: "#E09A0B" },
  mint: { base: "#4ED29A", deep: "#1E9C6A" },
  green: { base: "#2FC08A", deep: "#15825A" },
  lime: { base: "#CDEB8A", deep: "#8DB83E" },
  sky: { base: "#6FC3FF", deep: "#2A7CC7" },
  berry: { base: "#FF5C78", deep: "#C4234A" },
  lilac: { base: "#A895FF", deep: "#6B4FE0" },
  pink: { base: "#FF9DB0", deep: "#D6607C" },
  salmon: { base: "#FF8E7A", deep: "#D9554A" },
  cream: { base: "#FFF4DC", deep: "#E8C99A" },
  tan: { base: "#E9B872", deep: "#B57A3A" },
  brown: { base: "#C9854A", deep: "#8A5223" },
  chocolate: { base: "#7A4A2E", deep: "#4F2C18" },
  white: { base: "#FFFFFF", deep: "#E5E5E5" },
} as const satisfies Record<string, Tone>;

export type ToneName = keyof typeof C;
export type AnyTone = (typeof C)[ToneName];

/** Spread onto an SVG element: fill = base, stroke = deep (tone-on-tone outline). */
export function paint(tone: Tone) {
  return { fill: tone.base, stroke: tone.deep };
}

/** Spread onto a stroked-only element (stripes, ribs, stems). */
export function line(tone: Tone, width = 3) {
  return { stroke: tone.deep, strokeWidth: width, fill: "none" as const };
}

export function circlePath(cx: number, cy: number, r: number): string {
  return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
}

export function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  return (
    `M ${x + r} ${y} h ${w - r * 2} a ${r} ${r} 0 0 1 ${r} ${r} v ${h - r * 2} a ${r} ${r} 0 0 1 ${-r} ${r} ` +
    `h ${-(w - r * 2)} a ${r} ${r} 0 0 1 ${-r} ${-r} v ${-(h - r * 2)} a ${r} ${r} 0 0 1 ${r} ${-r} Z`
  );
}

/**
 * The two-tone shading: the part of shape `d` that falls inside a disc
 * sitting toward the lower-right gets the tone's deep shade. `k` grows
 * (positive) or shrinks (negative) the disc around the classic crescent.
 */
export function Shade({
  d,
  cx,
  cy,
  r,
  tone,
  opacity = 0.38,
  k = 0.35,
}: {
  d: string;
  cx: number;
  cy: number;
  r: number;
  tone: Tone;
  opacity?: number;
  k?: number;
}) {
  const id = "tt-shade-" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <circle cx={cx + r * 0.5} cy={cy + r * 0.5} r={r * (0.7071 + k)} fill={tone.deep} opacity={opacity} stroke="none" clipPath={`url(#${id})`} />
    </>
  );
}

/** Big cartoon eye: a white oval with a dark pupil and a glint. */
export function ArtEye({ cx, cy, tone, r = 4.4, look = 0 }: { cx: number; cy: number; tone: Tone; r?: number; look?: number }) {
  const k = r / 4.4;
  return (
    <>
      <ellipse cx={cx} cy={cy} rx={3.6 * k} ry={4.4 * k} fill={WHITE} stroke={tone.deep} strokeWidth={1.5} />
      <circle cx={cx + look * 1.2} cy={cy} r={2.1 * k} fill={PUPIL} stroke="none" />
      <circle cx={cx + look * 1.2 - 0.8 * k} cy={cy - 0.9 * k} r={0.8 * k} fill={WHITE} stroke="none" />
    </>
  );
}

export type ArtMouth = "smile" | "open" | "small" | "flat";

/** The one face every food character shares: two big eyes, blush, a tiny smile. */
export function ArtFace({
  cx,
  cy,
  tone,
  gap = 13,
  mouth = "smile",
  blush = C.pink.base,
  mouthY = 7,
}: {
  cx: number;
  cy: number;
  tone: Tone;
  gap?: number;
  mouth?: ArtMouth;
  blush?: string;
  mouthY?: number;
}) {
  const my = cy + mouthY;
  const lx = cx - gap / 2;
  const rx = cx + gap / 2;
  return (
    <>
      <ArtEye cx={lx} cy={cy} tone={tone} />
      <ArtEye cx={rx} cy={cy} tone={tone} />
      <ellipse cx={lx - 6.5} cy={cy + 5.5} rx={4.4} ry={2.6} fill={blush} opacity={0.8} stroke="none" />
      <ellipse cx={rx + 6.5} cy={cy + 5.5} rx={4.4} ry={2.6} fill={blush} opacity={0.8} stroke="none" />
      {mouth === "smile" ? <path d={`M ${cx - 3.5} ${my} Q ${cx} ${my + 4} ${cx + 3.5} ${my}`} fill="none" stroke={PUPIL} strokeWidth={2.4} /> : null}
      {mouth === "small" ? <path d={`M ${cx - 2.5} ${my} Q ${cx} ${my + 2.5} ${cx + 2.5} ${my}`} fill="none" stroke={PUPIL} strokeWidth={2.4} /> : null}
      {mouth === "open" ? <path d={`M ${cx - 5} ${my - 1} Q ${cx} ${my + 9} ${cx + 5} ${my - 1} Z`} fill={PUPIL} stroke="none" /> : null}
      {mouth === "flat" ? <path d={`M ${cx - 3.5} ${my} L ${cx + 3.5} ${my}`} fill="none" stroke={PUPIL} strokeWidth={2.4} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Soft kit (shared with the UI icon art)                              */
/* ------------------------------------------------------------------ */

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

/** The white highlight blob every shape carries (60%). */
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

/** Legacy soft face: two dot eyes, optional blush, one mouth. */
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

/** A bold two-tone leaf pointing along +x from (x, y), rotated by `rot` degrees. */
export function Leaf({
  x,
  y,
  len = 18,
  w = 10,
  rot = -40,
  tone = C.green,
  vein = true,
}: {
  x: number;
  y: number;
  len?: number;
  w?: number;
  rot?: number;
  tone?: Tone;
  vein?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path
        d={`M 0 0 C ${len * 0.3} ${-w * 0.95} ${len * 0.7} ${-w * 0.95} ${len} 0 C ${len * 0.7} ${w * 0.95} ${len * 0.3} ${w * 0.95} 0 0 Z`}
        {...paint(tone)}
      />
      {vein ? <path d={`M 3 0 L ${len - 4} 0`} {...line(tone, 2)} opacity={0.5} /> : null}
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
