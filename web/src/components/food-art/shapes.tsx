import type { ReactNode } from "react";
import { C, WHITE, Highlight, Leaf, Shade, ArtEye, Tone, paint, line, circlePath, ellipsePath, roundRectPath } from "./primitives";

/**
 * Bold two-tone building blocks shared by the food gallery: tableware,
 * proteins and produce helpers. Every shape fills ~78–84 of the 96 box,
 * is outlined in its own deep shade (3px) and carries a crescent shade
 * plus one white highlight.
 */

/* ------------------------------------------------------------------ */
/* Tableware                                                           */
/* ------------------------------------------------------------------ */

export interface BowlProps {
  cx?: number;
  /** y of the rim (the lip). */
  top?: number;
  w?: number;
  h?: number;
  /** Bowl body. */
  tone: Tone;
  /** The food heaped in it. */
  food: Tone;
  /** Pattern drawn on the mound. */
  children?: ReactNode;
  spoon?: boolean;
}

/** A bowl in three-quarter view: food fills the rim and rises in a mound; the body hangs below the front lip. */
export function Bowl({ cx = 48, top = 52, w = 78, h = 32, tone, food, children, spoon }: BowlProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const ry = w * 0.14;
  const bottom = top + h;
  const foodTop = top - h * 0.55;
  const mound = `M ${l + 2} ${top} C ${l + 14} ${foodTop + 4} ${cx - 18} ${foodTop - 6} ${cx} ${foodTop} C ${cx + 18} ${foodTop - 6} ${r - 14} ${foodTop + 4} ${r - 2} ${top}`;
  const body = `M ${l} ${top} A ${w / 2} ${ry} 0 0 0 ${r} ${top} C ${r} ${top + h * 0.8} ${cx + w * 0.3} ${bottom} ${cx} ${bottom} C ${cx - w * 0.3} ${bottom} ${l} ${top + h * 0.8} ${l} ${top} Z`;
  return (
    <g>
      <path d={ellipsePath(cx, top, w / 2, ry)} fill={food.base} stroke="none" />
      <path d={`${mound} Z`} fill={food.base} stroke="none" />
      <Shade d={`${mound} Z`} cx={cx} cy={top - 8} r={w / 2} tone={food} opacity={0.32} k={0.1} />
      {children}
      <path d={mound} fill="none" stroke={food.deep} />
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={cx} cy={top + 6} r={w / 2} tone={tone} opacity={0.42} k={-0.2} />
      <Highlight cx={l + 15} cy={top + 14} rx={6.5} ry={3.4} rot={-55} />
      {spoon ? <Spoon x={cx + 21} y={top - 10} angle={-64} len={27} tone={tone} /> : null}
    </g>
  );
}

/** A spoon resting in a bowl; (x, y) is the centre of its bowl, the handle runs along `angle`. */
export function Spoon({ x, y, angle = -60, len = 26, tone = C.white }: { x: number; y: number; angle?: number; len?: number; tone?: Tone }) {
  const rad = (angle * Math.PI) / 180;
  const hx = x + Math.cos(rad) * 10;
  const hy = y + Math.sin(rad) * 10;
  const ex = x + Math.cos(rad) * len;
  const ey = y + Math.sin(rad) * len;
  const rot = `rotate(${angle + 90} ${x} ${y})`;
  return (
    <g>
      <path d={`M ${hx} ${hy} L ${ex} ${ey}`} stroke={tone.deep} strokeWidth={7.5} fill="none" strokeLinecap="round" />
      <path d={`M ${hx} ${hy} L ${ex} ${ey}`} stroke={WHITE} strokeWidth={3} fill="none" strokeLinecap="round" />
      <ellipse cx={x} cy={y} rx={6.5} ry={8.5} transform={rot} fill={WHITE} stroke={tone.deep} strokeWidth={3} />
      <ellipse cx={x} cy={y} rx={3.4} ry={5} transform={rot} fill={tone.deep} opacity={0.18} stroke="none" />
    </g>
  );
}

export interface JarProps {
  cx?: number;
  top?: number;
  w?: number;
  h?: number;
  /** Lid + outline tone. */
  tone: Tone;
  /** Contents. */
  fill: Tone;
  /** Glyph drawn on the white label. */
  children?: ReactNode;
}

/** A pantry jar: two-tone lid, glass body, contents, white label band. */
export function Jar({ cx = 48, top = 34, w = 66, h = 54, tone, fill, children }: JarProps) {
  const l = cx - w / 2;
  const labelY = top + h * 0.34;
  const labelH = h * 0.36;
  const glass = roundRectPath(l, top, w, h, 12);
  const inner = roundRectPath(l + 5, top + 5, w - 10, h - 10, 9);
  return (
    <g>
      <rect x={l - 4} y={top - 16} width={w + 8} height={18} rx={7} {...paint(tone)} />
      <rect x={l - 4} y={top - 9} width={w + 8} height={6} fill={tone.deep} opacity={0.3} stroke="none" />
      <path d={glass} fill={WHITE} stroke={tone.deep} />
      <path d={inner} fill={fill.base} stroke="none" />
      <Shade d={inner} cx={cx} cy={top + h / 2} r={w / 2} tone={fill} opacity={0.3} k={-0.1} />
      <rect x={l + 8} y={labelY} width={w - 16} height={labelH} rx={6} fill={WHITE} stroke="none" />
      {children}
      <Highlight cx={l + 12} cy={top - 9} rx={6} ry={2.6} rot={-8} />
    </g>
  );
}

export interface BottleProps {
  cx?: number;
  base?: number;
  w?: number;
  h?: number;
  /** Cap + outline tone. */
  tone: Tone;
  fill: Tone;
  /** Label background. */
  label?: Tone;
  children?: ReactNode;
}

/** A milk/oil bottle with a two-tone cap and a label. */
export function Bottle({ cx = 48, base = 86, w = 38, h = 58, tone, fill, label = C.white, children }: BottleProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const top = base - h;
  const shoulder = top + 26;
  const d =
    `M ${cx - 8} ${top} L ${cx - 8} ${top + 12} C ${cx - 8} ${top + 17} ${l} ${shoulder - 7} ${l} ${shoulder} ` +
    `L ${l} ${base - 10} Q ${l} ${base} ${l + 10} ${base} L ${r - 10} ${base} Q ${r} ${base} ${r} ${base - 10} ` +
    `L ${r} ${shoulder} C ${r} ${shoulder - 7} ${cx + 8} ${top + 17} ${cx + 8} ${top + 12} L ${cx + 8} ${top} Z`;
  return (
    <g>
      <path d={d} {...paint(fill)} />
      <Shade d={d} cx={cx} cy={shoulder + 14} r={w / 2} tone={fill} opacity={0.32} k={-0.25} />
      <rect x={cx - 10} y={top - 12} width={20} height={14} rx={3} {...paint(tone)} />
      <rect x={cx - 10} y={top - 6} width={20} height={4} fill={tone.deep} opacity={0.3} stroke="none" />
      <rect x={l + 5} y={shoulder + 10} width={w - 10} height={18} rx={5} fill={label.base} stroke="none" />
      {children}
      <Highlight cx={l + 8} cy={shoulder + 2} rx={2.6} ry={7} rot={0} />
    </g>
  );
}

export interface CanProps {
  cx?: number;
  top?: number;
  w?: number;
  h?: number;
  tone: Tone;
  /** Glyph on the white label. */
  children?: ReactNode;
}

/** A tin can (tuna, coconut milk, stock). */
export function Can({ cx = 48, top = 26, w = 60, h = 52, tone, children }: CanProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const ry = w * 0.17;
  const body = `M ${l} ${top} L ${l} ${top + h} A ${w / 2} ${ry} 0 0 0 ${r} ${top + h} L ${r} ${top} A ${w / 2} ${ry} 0 0 0 ${l} ${top} Z`;
  return (
    <g>
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={cx} cy={top + h / 2} r={w / 2} tone={tone} opacity={0.3} k={-0.2} />
      <rect x={l + 2} y={top + ry + h * 0.16} width={w - 4} height={h * 0.46} fill={WHITE} stroke="none" />
      {children}
      <ellipse cx={cx} cy={top} rx={w / 2} ry={ry} {...paint(tone)} />
      <ellipse cx={cx} cy={top} rx={w / 2 - 8} ry={ry - 3.5} fill={tone.deep} opacity={0.22} stroke="none" />
      <Highlight cx={l + 12} cy={top + h * 0.62} rx={3} ry={8} rot={0} />
    </g>
  );
}

export interface TubProps {
  cx?: number;
  top?: number;
  w?: number;
  h?: number;
  tone: Tone;
  children?: ReactNode;
}

/** A soft-cheese tub (ricotta, cottage cheese, mascarpone…). */
export function Tub({ cx = 48, top = 32, w = 70, h = 44, tone, children }: TubProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const ry = w * 0.14;
  const lidY = top + 8;
  const body = `M ${l} ${lidY} L ${l + 7} ${top + h} Q ${cx} ${top + h + 8} ${r - 7} ${top + h} L ${r} ${lidY} Z`;
  return (
    <g>
      <path d={body} fill={WHITE} stroke={tone.deep} />
      <Shade d={body} cx={cx} cy={top + h / 2} r={w / 2} tone={tone} opacity={0.2} k={-0.25} />
      <rect x={cx - w * 0.3} y={top + h * 0.46} width={w * 0.6} height={h * 0.36} rx={6} fill={tone.base} stroke="none" />
      {children}
      <ellipse cx={cx} cy={lidY} rx={w / 2} ry={ry} {...paint(tone)} />
      <ellipse cx={cx} cy={lidY} rx={w / 2 - 8} ry={ry - 3.5} fill={WHITE} opacity={0.4} stroke="none" />
      <Highlight cx={cx - 20} cy={lidY - 2} rx={7} ry={3} rot={-10} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Protein shapes                                                      */
/* ------------------------------------------------------------------ */

export interface FishProps {
  cx?: number;
  cy?: number;
  tone: Tone;
  fin: Tone;
  children?: ReactNode;
}

/** A plump fish facing right. */
export function Fish({ cx = 50, cy = 54, tone, fin, children }: FishProps) {
  const body = `M ${cx - 32} ${cy} C ${cx - 32} ${cy - 24} ${cx - 10} ${cy - 34} ${cx + 6} ${cy - 34} C ${cx + 28} ${cy - 34} ${cx + 42} ${cy - 18} ${cx + 42} ${cy} C ${cx + 42} ${cy + 18} ${cx + 28} ${cy + 34} ${cx + 6} ${cy + 34} C ${cx - 10} ${cy + 34} ${cx - 32} ${cy + 24} ${cx - 32} ${cy} Z`;
  return (
    <g>
      <path d={`M ${cx - 30} ${cy} L ${cx - 47} ${cy - 18} Q ${cx - 41} ${cy} ${cx - 47} ${cy + 18} Z`} {...paint(fin)} />
      <path d={`M ${cx - 8} ${cy - 31} L ${cx + 2} ${cy - 46} L ${cx + 14} ${cy - 30} Z`} {...paint(fin)} />
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={cx + 4} cy={cy} r={36} tone={tone} opacity={0.34} />
      {children}
      <path d={`M ${cx + 16} ${cy - 14} Q ${cx + 10} ${cy} ${cx + 16} ${cy + 14}`} {...line(tone, 3)} />
      <ArtEye cx={cx + 26} cy={cy - 8} tone={tone} r={4.2} />
      <Highlight cx={cx - 10} cy={cy - 20} rx={10} ry={4.5} rot={-25} />
    </g>
  );
}

/** A drumstick: meat on the top-left, a white bone to the bottom-right. */
export function Drumstick({ meat, skin }: { meat: Tone; skin: Tone }) {
  const body = "M 16 60 C 2 40 16 12 46 14 C 70 16 82 40 68 56 C 56 72 32 80 16 60 Z";
  return (
    <g>
      <path d="M 62 56 Q 72 60 82 74" stroke={meat.deep} strokeWidth={18} fill="none" strokeLinecap="round" />
      <path d="M 62 56 Q 72 60 82 74" stroke={WHITE} strokeWidth={12} fill="none" strokeLinecap="round" />
      <path d={body} {...paint(meat)} />
      <Shade d={body} cx={44} cy={46} r={34} tone={meat} opacity={0.34} />
      <path d="M 22 56 C 14 42 22 26 42 24" stroke={skin.base} strokeWidth={5} fill="none" opacity={0.9} strokeLinecap="round" />
      <Highlight cx={30} cy={36} rx={8} ry={4} rot={-40} />
    </g>
  );
}

/** A steak with a fat edge and marbling. */
export function Steak({ tone }: { tone: Tone }) {
  const body = "M 8 54 C 6 32 28 16 50 18 C 72 20 90 34 86 54 C 82 72 58 82 38 78 C 20 74 10 70 8 54 Z";
  return (
    <g>
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={48} cy={50} r={40} tone={tone} opacity={0.34} />
      <path d="M 12 62 C 26 78 56 84 84 60" stroke={C.cream.base} strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d="M 34 42 q 8 -8 16 0 t 16 0" stroke={WHITE} strokeWidth={3} fill="none" opacity={0.75} strokeLinecap="round" />
      <Highlight cx={34} cy={34} rx={7} ry={3.5} rot={-30} />
    </g>
  );
}

/** A chop / fillet with a rind and a bone to the right. */
export function Chop({ tone, rind }: { tone: Tone; rind: Tone }) {
  return (
    <g>
      <path d="M 64 56 L 86 70" stroke={tone.deep} strokeWidth={16} fill="none" strokeLinecap="round" />
      <path d="M 64 56 L 86 70" stroke={WHITE} strokeWidth={10} fill="none" strokeLinecap="round" />
      <ellipse cx={40} cy={52} rx={32} ry={26} {...paint(tone)} />
      <Shade d={ellipsePath(40, 52, 32, 26)} cx={40} cy={52} r={30} tone={tone} opacity={0.34} />
      <path d="M 12 44 C 16 26 36 18 52 24" stroke={rind.base} strokeWidth={6} fill="none" opacity={0.95} strokeLinecap="round" />
      <Highlight cx={28} cy={42} rx={7} ry={3.5} rot={-30} />
    </g>
  );
}

/** A cheese wedge with three holes. */
export function CheeseWedge({ tone }: { tone: Tone }) {
  const body = "M 8 70 Q 8 82 20 82 L 74 82 Q 86 82 86 70 L 86 58 L 28 20 Q 18 14 16 26 Z";
  return (
    <g>
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={48} cy={56} r={38} tone={tone} opacity={0.3} />
      <circle cx={46} cy={68} r={6} fill={tone.deep} opacity={0.45} stroke="none" />
      <circle cx={68} cy={66} r={5} fill={tone.deep} opacity={0.45} stroke="none" />
      <circle cx={32} cy={50} r={4.5} fill={tone.deep} opacity={0.45} stroke="none" />
      <Highlight cx={28} cy={66} rx={6} ry={3} rot={-20} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Produce helpers                                                     */
/* ------------------------------------------------------------------ */

/** A kidney bean. */
export function Bean({ x, y, rot = 0, tone }: { x: number; y: number; rot?: number; tone: Tone }) {
  const body = "M 0 -14 C 12 -16 19 -3 12 10 C 5 19 -12 16 -15 4 C -16 -4 -10 -13 0 -14 Z";
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={0} cy={0} r={14} tone={tone} opacity={0.3} />
      <path d="M 3 -8 C 8 -7 10 -2 8 4" {...line(tone, 2.4)} opacity={0.5} />
      <Highlight cx={-6} cy={-6} rx={4} ry={2} rot={-35} />
    </g>
  );
}

/** A half-circle fruit slice with rind, pith and flesh. */
export function HalfSlice({
  rind,
  pith = C.cream,
  flesh,
  seeds = true,
  cx = 48,
  y = 32,
}: {
  rind: Tone;
  pith?: Tone;
  flesh: Tone;
  seeds?: boolean;
  cx?: number;
  y?: number;
}) {
  // sweep 0: from the left end of the cut edge the arc runs clockwise-down to the right end, so the slice hangs below y
  const outer = `M ${cx - 42} ${y} A 42 42 0 0 0 ${cx + 42} ${y} Z`;
  const inner = `M ${cx - 34} ${y} A 34 34 0 0 0 ${cx + 34} ${y} Z`;
  return (
    <g>
      <path d={outer} {...paint(rind)} />
      <path d={`M ${cx - 37} ${y} A 37 37 0 0 0 ${cx + 37} ${y} Z`} fill={pith.base} stroke="none" />
      <path d={inner} fill={flesh.base} stroke="none" />
      <Shade d={inner} cx={cx} cy={y + 10} r={36} tone={flesh} opacity={0.3} />
      <path d={inner} fill="none" stroke={flesh.deep} strokeWidth={2.4} />
      {seeds ? (
        <>
          <ellipse cx={cx - 14} cy={y + 18} rx={2.4} ry={3.6} fill="#4A2F1B" stroke="none" />
          <ellipse cx={cx + 4} cy={y + 26} rx={2.4} ry={3.6} fill="#4A2F1B" stroke="none" />
          <ellipse cx={cx + 19} cy={y + 14} rx={2.4} ry={3.6} fill="#4A2F1B" stroke="none" />
        </>
      ) : null}
      <Highlight cx={cx - 22} cy={y + 8} rx={7} ry={3.4} rot={-32} />
    </g>
  );
}

/** A herb sprig: a stem with leaves along it. */
export function Sprig({ leaves, needle = false }: { leaves: Array<[number, number, number, number]>; needle?: boolean }) {
  return (
    <g>
      <path d="M 48 90 Q 46 56 50 16" {...line(C.green, 3.5)} />
      {leaves.map(([x, y, rot, len], i) =>
        needle ? (
          <path
            key={i}
            d={`M ${x} ${y} l ${Math.cos((rot * Math.PI) / 180) * len} ${Math.sin((rot * Math.PI) / 180) * len}`}
            {...line(C.mint, 4.5)}
          />
        ) : (
          <Leaf key={i} x={x} y={y} rot={rot} len={len} w={len * 0.55} tone={C.mint} vein={false} />
        ),
      )}
    </g>
  );
}

export { circlePath };
